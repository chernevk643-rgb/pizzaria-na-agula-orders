// Netlify serverless function - creates a Stripe Checkout Session.
// SECURITY: prices are NEVER trusted from the client. Every line item price
// is looked up server-side from products.json, keyed by product id only.
const Stripe = require('stripe');
const products = require('./products.json');
const addonGroups = require('./addons.json');
const { getOverridesSafe } = require('./_catalog-store.js');
const { isOpen, CLOSED_MESSAGE } = require('./_hours.js');
const { MIN_ORDER, deliveryFeeFor, minOrderMessage, CUT_LABELS } = require('./_rules.js');
const { parseFulfilment } = require('./_fulfilment.js');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

const MAX_QTY_PER_ITEM = 20;
const MAX_LINE_ITEMS = 60;

function isValidEmail(v) {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
}
function isValidPhone(v) {
  return typeof v === 'string' && /^[0-9+ ()-]{6,20}$/.test(v);
}
function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return v.replace(/[<>]/g, '').trim().slice(0, max);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }
  if (!isOpen()) {
    return { statusCode: 403, body: JSON.stringify({ error: CLOSED_MESSAGE, closed: true }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Невалидна заявка.' }) };
  }

  const { items, customer } = payload;

  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINE_ITEMS) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Количката е празна или невалидна.' }) };
  }

  if (!customer || typeof customer !== 'object') {
    return { statusCode: 400, body: JSON.stringify({ error: 'Липсват данни за клиента.' }) };
  }

  const name = cleanText(customer.name, 100);
  const phone = cleanText(customer.phone, 30);
  const email = cleanText(customer.email, 254);
  const fulfilment = parseFulfilment(payload.fulfilment);
  if (fulfilment.error) return { statusCode: 400, body: JSON.stringify({ error: fulfilment.error }) };
  const pickup = fulfilment.mode === 'pickup';
  const address = pickup ? '' : cleanText(customer.address, 250);
  const notes = cleanText(customer.notes, 400);

  if (!name || name.length < 2) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Моля, въведете вашето име.' }) };
  }
  if (!isValidPhone(phone)) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Моля, въведете валиден телефонен номер.' }) };
  }
  if (!isValidEmail(email)) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Моля, въведете валиден имейл адрес.' }) };
  }
  if (!pickup && address.length < 5) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Моля, въведете адрес за доставка.' }) };
  }

  const line_items = [];
  const overrides = await getOverridesSafe();
  let subtotal = 0;
  for (const it of items) {
    const id = typeof it.id === 'string' ? it.id : '';
    const qty = Number.isInteger(it.qty) ? it.qty : 0;
    const base = products[id];
    const ov = overrides[id] || {};
    if (base && ov.available === false) {
      return { statusCode: 400, body: JSON.stringify({ error: `„${base.name}“ в момента не е наличен. Моля, премахнете го от количката.` }) };
    }
    const product = base ? { ...base, name: ov.name || base.name, price: ov.price !== undefined ? ov.price : base.price } : undefined;
    if (!product || qty < 1 || qty > MAX_QTY_PER_ITEM) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Артикул от количката вече не е наличен. Презаредете страницата.' }) };
    }

    // Add-ons are only valid if the product declares a matching group, and
    // every requested add-on key must exist in that group - prices always
    // come from our own catalog, never from the client.
    const group = product.addonGroup ? addonGroups[product.addonGroup] : null;
    const requestedAddons = Array.isArray(it.addons) ? it.addons : [];
    const addons = [];
    for (const key of requestedAddons) {
      const addon = group && typeof key === 'string' ? group[key] : null;
      if (!addon) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Невалидна добавка. Презаредете страницата.' }) };
      }
      addons.push(addon);
    }

    // Combos: the customer picks which standard pizzas are inside. Each
    // chosen id must be a real 30см pizza in our own catalog.
    const requestedChoices = Array.isArray(it.choices) ? it.choices : [];
    const choices = [];
    if (product.pizzaChoices) {
      if (requestedChoices.length !== product.pizzaChoices) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Моля, направете избора си за артикула.' }) };
      }
      for (const cid of requestedChoices) {
        const pizza = typeof cid === 'string' && ({ family: addonGroups.comboPizzasFamily, halves: addonGroups.comboPizzasFamily, donuts: addonGroups.promoDonuts }[product.comboList] || addonGroups.comboPizzas).includes(cid) ? products[cid] : null;
        if (pizza && (overrides[cid] || {}).available === false) {
          return { statusCode: 400, body: JSON.stringify({ error: `„${pizza.name}“ в момента не е налична. Изберете друга.` }) };
        }
        if (!pizza) {
          return { statusCode: 400, body: JSON.stringify({ error: 'Невалидна пица в комбото. Презаредете страницата.' }) };
        }
        choices.push(pizza.name);
      }
    } else if (requestedChoices.length) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Невалидна заявка.' }) };
    }

    // Family pizzas: how the kitchen should cut it. Missing = triangles
    // (older carts), anything else is rejected.
    if (product.cut) {
      const cutKey = it.cut === undefined || it.cut === null ? 'triangles' : it.cut;
      if (!CUT_LABELS[cutKey]) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Невалиден избор за нарязване.' }) };
      }
      choices.push('Нарязване: ' + CUT_LABELS[cutKey]);
    }

    const unitPrice = product.price + addons.reduce((s, a) => s + a.price, 0);
    const extras = choices.concat(addons.map(a => '+ ' + a.name));
    const name = extras.length ? `${product.name} (${extras.join(', ')})` : product.name;
    subtotal += unitPrice * qty;
    line_items.push({
      price_data: {
        currency: 'eur',
        product_data: { name },
        unit_amount: Math.round(unitPrice * 100)
      },
      quantity: qty
    });
  }

  if (subtotal < MIN_ORDER - 0.001) {
    return { statusCode: 400, body: JSON.stringify({ error: minOrderMessage(subtotal), minOrder: MIN_ORDER }) };
  }

  const delivery = pickup ? 0 : deliveryFeeFor(subtotal);
  if (delivery > 0) {
    line_items.push({
      price_data: { currency: 'eur', product_data: { name: 'Доставка' }, unit_amount: Math.round(delivery * 100) },
      quantity: 1
    });
  }

  const host = event.headers && (event.headers.host || event.headers.Host);
  const siteUrl = process.env.URL || (host ? `https://${host}` : null);
  if (!siteUrl) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Конфигурационна грешка на сървъра.' }) };
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // Card only: Apple Pay and Google Pay are card wallets and still appear
      // on the checkout page; this keeps Stripe Link (and other methods) off.
      payment_method_types: ['card'],
      line_items,
      customer_email: email,
      success_url: `${siteUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/cancel.html`,
      metadata: {
        customer_name: name,
        customer_phone: phone,
        delivery_address: address,
        order_notes: notes,
        fulfilment_mode: fulfilment.mode,
        fulfilment_time: fulfilment.time,
        fulfilment_label: fulfilment.label
      }
    });

    return {
      statusCode: 200,
      body: JSON.stringify({ url: session.url })
    };
  } catch (err) {
    // Never leak internal error details (e.g. Stripe key issues) to the client.
    console.error('Stripe session error:', err.message);
    return { statusCode: 502, body: JSON.stringify({ error: 'Плащането не може да бъде стартирано в момента. Опитайте по-късно или изберете плащане в брой.' }) };
  }
};
