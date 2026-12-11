function fmt(n) { return n.toFixed(2) + '€'; }

// Delivery / pickup and "as soon as possible / at a time". The server checks
// the same rules (netlify/functions/_fulfilment.js).
const LEAD_MINUTES = { delivery: 60, pickup: 20 };
const checkedValue = (name) => (document.querySelector(`input[name="${name}"]:checked`) || {}).value;
const isPickup = () => checkedValue('mode') === 'pickup';
const checkoutTotal = () => (isPickup() ? cartTotal() : orderTotal());

function sofiaMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Sofia', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const value = (type) => parseInt(parts.find(p => p.type === type).value, 10);
  return (value('hour') % 24) * 60 + value('minute');
}

function timeSlots(mode) {
  const slots = [];
  const first = Math.max(10 * 60, Math.ceil((sofiaMinutes() + LEAD_MINUTES[mode]) / 15) * 15);
  for (let t = first; t <= 22 * 60; t += 15) {
    slots.push(String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
  }
  return slots;
}

function updateFulfilment() {
  const pickup = isPickup();
  const mode = pickup ? 'pickup' : 'delivery';
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  set('asapTitle', pickup ? 'Вземи след 20 минути' : 'Поръчай веднага');
  set('asapHint', pickup ? 'Ще бъде готова след около 20 минути' : 'Доставка до 60 минути');
  set('atTitle', pickup ? 'Вземи в точен час' : 'Поръчай с точен час');
  set('cashTitle', pickup ? 'В брой при вземане' : 'В брой при доставка');
  set('cashHint', pickup ? 'Плащате на място, когато вземете поръчката' : 'Плащате на куриера в момента на получаване');
  document.getElementById('addressRow').hidden = pickup;

  const at = checkedValue('when') === 'at';
  const select = document.getElementById('timeSlot');
  document.getElementById('timeRow').hidden = !at;
  if (at) {
    const previous = select.value;
    const slots = timeSlots(mode);
    select.innerHTML = slots.length
      ? slots.map(s => `<option value="${s}">${s} ч.</option>`).join('')
      : '<option value="">Няма свободни часове за днес</option>';
    if (slots.includes(previous)) select.value = previous;
  }
  renderSummary();
}

function renderSummary() {
  const cart = getCart();
  const itemsEl = document.getElementById('summaryItems');
  const subtotalEl = document.getElementById('sumSubtotal');
  const totalEl = document.getElementById('sumTotal');

  if (cart.length === 0) {
    window.location.href = 'index.html';
    return;
  }

  itemsEl.innerHTML = cart.map(i => {
    const detail = (i.choices || []).length ? [fmtChoices(i.choices.map(c => c.name))] : [];
    if (i.cut) detail.push('Нарязване: ' + cutName(i.cut));
    detail.push(...(i.addons || []).map(a => '+ ' + a.name));
    const addonsLine = detail.length
      ? `<small>${detail.join(', ')} · × ${i.qty}</small>`
      : `<small>× ${i.qty}</small>`;
    return `
    <div class="summary-item">
      <span>${i.name}${addonsLine}</span>
      <span>${fmt(lineUnitPrice(i) * i.qty)}</span>
    </div>
  `;
  }).join('');

  subtotalEl.textContent = fmt(cartTotal());
  const delEl = document.getElementById('sumDelivery');
  if (delEl) delEl.textContent = isPickup() ? 'Вземане от място' : deliveryFee() === 0 ? 'Безплатна' : fmt(deliveryFee());
  totalEl.textContent = fmt(checkoutTotal());
}

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function isValidPhone(v) {
  return /^[0-9+ ()-]{6,20}$/.test(v);
}

function showError(msg) {
  const el = document.getElementById('checkoutError');
  el.textContent = msg;
  el.classList.add('show');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function hideError() {
  document.getElementById('checkoutError').classList.remove('show');
}

function encodeFormData(data) {
  return Object.keys(data)
    .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(data[k]))
    .join('&');
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('input[name="mode"], input[name="when"]').forEach(r => r.addEventListener('change', updateFulfilment));
  updateFulfilment(); // the browser may restore earlier choices on reload

  const form = document.getElementById('checkoutForm');
  const submitBtn = document.getElementById('submitBtn');
  const lockForMinimum = () => {
    if (belowMinOrder() && !submitBtn.dataset.closed) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Минимална поръчка ' + MIN_ORDER.toFixed(2) + '€';
      showError(minOrderText());
    }
  };
  lockForMinimum();
  setTimeout(lockForMinimum, 800); // MIN_ORDER may be refreshed from the server shortly after load

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();

    const cart = getCart();
    if (cart.length === 0) {
      showError('Количката е празна.');
      return;
    }

    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const email = document.getElementById('email').value.trim();
    const address = document.getElementById('address').value.trim();
    const notes = document.getElementById('notes').value.trim();
    const payment = form.querySelector('input[name="payment"]:checked').value;
    const consent = document.getElementById('consentTerms').checked;

    if (name.length < 2) return showError('Моля, въведете вашето име.');
    if (!isValidPhone(phone)) return showError('Моля, въведете валиден телефонен номер.');
    if (!isValidEmail(email)) return showError('Моля, въведете валиден имейл адрес.');
    const pickup = isPickup();
    const at = checkedValue('when') === 'at';
    const slot = document.getElementById('timeSlot').value;
    if (!pickup && address.length < 5) return showError('Моля, въведете адрес за доставка.');
    if (at && !slot) return showError('Моля, изберете час.');
    const fulfilment = { mode: pickup ? 'pickup' : 'delivery', time: at ? slot : 'asap' };
    const receive = (pickup ? 'Вземане от място' : 'Доставка') + (at ? ' в ' + slot + ' ч.' : pickup ? ' след 20 минути' : ' веднага (до 60 минути)');
    if (!consent) return showError('Моля, приемете Общите условия и Политиката за поверителност, за да продължите.');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Изпращане...';

    try {
      if (payment === 'card') {
        const res = await fetch('/.netlify/functions/create-checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.map(i => ({ id: i.id, qty: i.qty, addons: (i.addons || []).map(a => a.key), choices: (i.choices || []).map(c => c.key), cut: i.cut })),
            customer: { name, phone, email, address, notes },
            fulfilment
          })
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          showError(data.error || 'Възникна грешка при стартиране на плащането.');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Завърши поръчката';
          return;
        }
        // Cart is cleared on the success page once Stripe confirms redirect back.
        window.location.href = data.url;
      } else {
        const res = await fetch('/.netlify/functions/submit-cash-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.map(i => ({ id: i.id, qty: i.qty, addons: (i.addons || []).map(a => a.key), choices: (i.choices || []).map(c => c.key), cut: i.cut })),
            customer: { name, phone, email, address, notes },
            fulfilment
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showError(data.error || 'Възникна грешка при записване на поръчката.');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Завърши поръчката';
          return;
        }

        // Best-effort: also submit to Netlify Forms so an email notification
        // can be enabled later with zero extra code. Never blocks the order.
        const orderItems = cart.map(i => {
          const extraTxt = (i.choices || []).map(c => c.name).concat(i.cut ? ['Нарязване: ' + cutName(i.cut)] : [], (i.addons || []).map(a => a.name));
          const addonsTxt = extraTxt.length ? ` (${extraTxt.join(', ')})` : '';
          return `${i.name}${addonsTxt} × ${i.qty} - ${fmt(lineUnitPrice(i) * i.qty)}`;
        }).join('\n');
        fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: encodeFormData({
            'form-name': 'cash-order',
            name, phone, email, address: pickup ? '' : address, notes, receive,
            order_items: orderItems,
            total: fmt(checkoutTotal())
          })
        }).catch(() => {});

        clearCart();
        window.location.href = 'success.html?method=cash&id=' + encodeURIComponent(data.id) + (pickup ? '&pickup=1' : '');
      }
    } catch (err) {
      showError('Възникна мрежова грешка. Проверете връзката си и опитайте отново.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Завърши поръчката';
    }
  });
});
