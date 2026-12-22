// Personal links look like /bac-hung-f4. Older ones, ?to=Bác Hùng&x=bac, keep working.
import { fullName, speak, voiceFor } from '../lib/address';
import { readGuestPath } from '../lib/guest-link';

const link = new URLSearchParams(location.search);
const guest = readGuestPath(location.pathname);
if (guest) {
  link.set('to', fullName(guest.title, guest.name, guest.family));
  link.set('x', guest.title);
  if (guest.family) link.set('nha', '1');
}
export const guestName = link.get('to')?.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 80) ?? '';
export const voice = voiceFor({
  name: guestName, title: link.get('x'), self: link.get('xung'), family: link.has('nha'), invite: link.get('moi'), thanks: link.get('on'),
});
export const say = (text: string) => speak(text, voice);
