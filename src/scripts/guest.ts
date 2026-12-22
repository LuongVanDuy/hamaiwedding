// Personal links look like ?to=Bác Hùng&x=bac, as made on the /tao-link/ page.
import { speak, voiceFor } from '../lib/address';

const link = new URLSearchParams(location.search);
export const guestName = link.get('to')?.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 80) ?? '';
export const voice = voiceFor({
  name: guestName, title: link.get('x'), self: link.get('xung'), family: link.has('nha'), invite: link.get('moi'), thanks: link.get('on'),
});
export const say = (text: string) => speak(text, voice);
