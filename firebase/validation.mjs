export const topics = ['strategic-consulting', 'bioinformatics', 'cheminformatics', 'pipelines', 'software-ai', 'hpc-cloud', 'training-support', 'fluxlab', 'genoflow', 'academy', 'general'];
const invalid = (field, message) => { const error = new Error('Please check the highlighted details.'); error.fields = { [field]: [message] }; throw error; };

export function meetingTime(date, time, zone, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) invalid('preferred_date', 'Choose a valid meeting date and time.');
  let formatter;
  try { formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); }
  catch { invalid('timezone', 'Enter a valid time zone, such as Africa/Accra.'); }
  const [year, month, day, hour, minute] = `${date}-${time.replace(':', '-')}`.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const parts = millis => Object.fromEntries(formatter.formatToParts(millis).map(part => [part.type, part.value]));
  let value = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const p = parts(value);
    const adjustment = target - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    value += adjustment;
    if (!adjustment) break;
  }
  const p = parts(value);
  if (`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` !== `${date}T${time}` || value <= now || value >= now + 366 * 86400000) invalid('preferred_date', 'Choose a valid future meeting time within the next year.');
  return value;
}

export function prepareSubmission(data, form, now = Date.now()) {
  const text = (key, max, min = 0, multiline = false) => {
    const value = typeof data[key] === 'string' ? data[key].trim() : '';
    if (value.length < min || value.length > max || (!multiline && /[\r\n\x00-\x1f\x7f]/.test(value))) invalid(key, `Enter ${min ? 'a value with ' : ''}up to ${max} characters.`);
    return value;
  };
  if (data.consent !== true) invalid('consent', 'Please give your consent before submitting.');
  const cleaned = { name: text('name', 120, 1), email: text('email', 254, 3).toLowerCase(), interests: [], consent: true };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email)) invalid('email', 'Enter a valid email address.');
  if (!Array.isArray(data.interests) || data.interests.length > 11 || data.interests.some(topic => !topics.includes(topic))) invalid('interests', 'Choose valid interests.');
  cleaned.interests = [...new Set(data.interests)].sort();
  if (form === 'enquiries') {
    cleaned.kind = text('kind', 12, 1);
    if (!['quote', 'chat', 'meeting', 'general'].includes(cleaned.kind)) invalid('kind', 'Choose a request type.');
    for (const [key, max] of [['organisation', 180], ['timeline', 100], ['engagement', 100]]) cleaned[key] = text(key, max);
    cleaned.message = text('message', 5000, 20, true);
    cleaned.preferred_date = text('preferred_date', 10);
    cleaned.preferred_time = text('preferred_time', 5);
    cleaned.timezone = text('timezone', 80) || 'Africa/Accra';
    try { new Intl.DateTimeFormat('en-GB', { timeZone: cleaned.timezone }); } catch { invalid('timezone', 'Enter a valid time zone.'); }
    cleaned.preferredAt = cleaned.kind === 'meeting' || cleaned.preferred_date || cleaned.preferred_time ? meetingTime(cleaned.preferred_date, cleaned.preferred_time, cleaned.timezone, now) : null;
    if (cleaned.preferredAt !== null && !['chat', 'meeting'].includes(cleaned.kind)) invalid('kind', 'Choose a meeting or discovery chat for a preferred time.');
  } else if (form !== 'interests') throw new Error('Unknown form.');
  return cleaned;
}
