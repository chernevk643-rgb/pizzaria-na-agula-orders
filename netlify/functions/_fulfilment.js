// How and when the customer gets the order: delivery or pickup, as soon as
// possible or at a chosen time today. Validated here, in Sofia time - the
// checkout page only mirrors these numbers.
const { OPEN_HOUR, CLOSE_HOUR, minutesInSofia } = require('./_hours.js');

const PICKUP_LEAD = 20;
const DELIVERY_LEAD = 60;
const SLOT_MINUTES = 15;
// Time the customer may spend filling in the form after picking a slot.
const GRACE = 10;

const hhmm = (t) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');

function parseFulfilment(input, date = new Date()) {
  const mode = input && input.mode === 'pickup' ? 'pickup' : 'delivery';
  const time = (input && input.time) || 'asap';
  const now = minutesInSofia(date);
  const lead = mode === 'pickup' ? PICKUP_LEAD : DELIVERY_LEAD;

  if (time === 'asap') {
    const label = mode === 'pickup'
      ? `Вземане от място след ${PICKUP_LEAD} минути (около ${hhmm(now + PICKUP_LEAD)} ч.)`
      : `Доставка веднага (до ${DELIVERY_LEAD} минути)`;
    return { mode, time, label };
  }

  const match = typeof time === 'string' && /^(\d{2}):(\d{2})$/.exec(time);
  const t = match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
  if (!match || Number(match[2]) > 59 || t % SLOT_MINUTES !== 0 || t < OPEN_HOUR * 60 || t > CLOSE_HOUR * 60 || t < now + lead - GRACE) {
    return { error: 'Избраният час вече не е свободен. Моля, изберете друг.' };
  }
  const label = mode === 'pickup' ? `Вземане от място в ${time} ч.` : `Доставка в ${time} ч.`;
  return { mode, time, label };
}

module.exports = { parseFulfilment };
