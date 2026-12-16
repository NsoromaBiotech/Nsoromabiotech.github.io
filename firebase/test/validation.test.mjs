import assert from 'node:assert/strict';
import test from 'node:test';
import { meetingTime, prepareSubmission } from '../validation.mjs';

const now = Date.UTC(2027, 0, 1);
const interest = { name: '  Visitor Name  ', email: ' VISITOR@EXAMPLE.ORG ', interests: ['genoflow', 'academy', 'academy'], consent: true };
const enquiry = { ...interest, kind: 'general', message: 'A project request with enough detail for review.' };
const rejectsField = (fn, field) => assert.throws(fn, error => Array.isArray(error.fields?.[field]));

test('normalizes contact details and selected interests, excluding unknown fields', () => {
  assert.deepEqual(prepareSubmission({ ...interest, status: 'confirmed', uid: 'spoof' }, 'interests', now), {
    name: 'Visitor Name', email: 'visitor@example.org', interests: ['academy', 'genoflow'], consent: true
  });
});

test('requires explicit consent, valid email, valid topics and bounded contact details', () => {
  for (const [field, value] of [['consent', 'true'], ['email', 'wrong@address'], ['name', 'a\nb'], ['name', 'x'.repeat(121)], ['interests', ['unknown']], ['interests', null]]) {
    rejectsField(() => prepareSubmission({ ...interest, [field]: value }, 'interests', now), field);
  }
});

test('validates enquiry fields and preserves multiline project descriptions', () => {
  assert.equal(prepareSubmission({ ...enquiry, message: enquiry.message + '\nNext step.' }, 'enquiries', now).preferredAt, null);
  for (const [field, value] of [['message', 'Too short'], ['message', 'x'.repeat(5001)], ['kind', 'invalid'], ['organisation', 'x'.repeat(181)], ['timezone', 'Invalid/Zone']]) {
    rejectsField(() => prepareSubmission({ ...enquiry, [field]: value }, 'enquiries', now), field);
  }
});

test('converts preferred times in Accra, New York and fractional-offset time zones', () => {
  assert.equal(meetingTime('2027-01-15', '14:30', 'Africa/Accra', now), Date.UTC(2027, 0, 15, 14, 30));
  assert.equal(meetingTime('2027-07-15', '14:30', 'America/New_York', now), Date.UTC(2027, 6, 15, 18, 30));
  assert.equal(meetingTime('2027-01-15', '14:30', 'Asia/Kathmandu', now), Date.UTC(2027, 0, 15, 8, 45));
});

test('rejects impossible dates, daylight-saving gaps, past times and dates over a year away', () => {
  for (const [date, time, zone] of [
    ['2027-02-30', '14:30', 'Africa/Accra'], ['2027-03-14', '02:30', 'America/New_York'],
    ['2026-12-31', '14:30', 'Africa/Accra'], ['2028-02-01', '14:30', 'Africa/Accra'],
    ['2027-01-15', '24:00', 'Africa/Accra']
  ]) rejectsField(() => meetingTime(date, time, zone, now), 'preferred_date');
});

test('meetings require a complete time, chats may omit it, and quotes cannot schedule', () => {
  rejectsField(() => prepareSubmission({ ...enquiry, kind: 'meeting' }, 'enquiries', now), 'preferred_date');
  assert.equal(prepareSubmission({ ...enquiry, kind: 'chat' }, 'enquiries', now).preferredAt, null);
  const timed = { ...enquiry, preferred_date: '2027-01-15', preferred_time: '14:30', timezone: 'Africa/Accra' };
  rejectsField(() => prepareSubmission({ ...timed, kind: 'quote' }, 'enquiries', now), 'kind');
  assert.equal(prepareSubmission({ ...timed, kind: 'meeting' }, 'enquiries', now).preferredAt, Date.UTC(2027, 0, 15, 14, 30));
});
