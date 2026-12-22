import type { APIRoute } from 'astro';
import wedding from '../data/wedding.json';

const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escape = (text: string) => text.replace(/[\\;,]/g, (match) => `\\${match}`).replace(/\n/g, '\\n');

export const GET: APIRoute = () => {
  const { groom, bride } = wedding.couple;
  const location = escape(`${wedding.venue.name}, ${wedding.venue.address.join(', ')}`);
  const stamp = utc(new Date().toISOString());
  // Only what guests come to; fetching the bride is for the two families.
  const events = wedding.events.flatMap((event) => !event.startsAt || !event.endsAt ? [] : [[
    'BEGIN:VEVENT',
    `UID:${event.id}-${wedding.date.iso}@hamaiwedding`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utc(event.startsAt)}`,
    `DTEND:${utc(event.endsAt)}`,
    `SUMMARY:${escape(`${event.title} · ${groom.givenName} & ${bride.givenName}`)}`,
    `DESCRIPTION:${escape((event.lines ?? []).join(' — '))}`,
    `LOCATION:${location}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(`Ngày mai: ${event.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n')]);

  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hoang Ha & Ban Mai//Wedding//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
