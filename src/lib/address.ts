// How the invitation speaks to each guest. The words themselves live in src/data/address.json.
//
// Sentences may hold {you} (bác), {guest} (gia đình bác), {name} (bác Hùng), {we} (chúng cháu), {two} (hai cháu),
// {pair} (Hà với Mai, or chú Hà với cô Mai for a child), {invite} and {thanks}; a capital first letter gives a capital. "[Đố {you}|Mời {you} ạ]" reads the first
// half for friends and siblings, and the second for elders.
import data from '../data/address.json';

type Level = 'elder' | 'peer' | 'dear';
export type Wording = { id: string; text: string };
export type Title = { id: string; title: string; you: string; level: Level; self: string };
export type Choice = { name?: string; title?: string | null; self?: string | null; family?: boolean; invite?: string | null; thanks?: string | null };
export type Voice = Record<'you' | 'guest' | 'name' | 'we' | 'two' | 'pair' | 'hello' | 'invite' | 'thanks', string> & { level: Level; self: string };

const lower = (text: string) => text.charAt(0).toLocaleLowerCase('vi') + text.slice(1);
const upper = (text: string) => text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);

export const titles: Title[] = data.titles.flatMap(group => group.items.map((item: { id: string; title: string; you?: string; self?: string }) => ({
  id: item.id, title: item.title, you: item.you ?? lower(item.title), level: group.level as Level, self: item.self ?? group.self,
})));

const pick = <T extends { id: string }>(list: T[], id?: string | null) => list.find(item => item.id === id) ?? list[0];
export const wordings = (kind: 'invite' | 'thanks', level: Level): Wording[] => data[kind][level];

export function voiceFor(choice: Choice = {}): Voice {
  const title = titles.find(item => item.id === choice.title);
  // Without a title in the link nothing is assumed: "Anh Thư" may well be a given name.
  const self = data.selves.find(item => item.id === choice.self) ?? data.selves.find(item => item.id === (title?.self ?? 'minh'))!;
  const level: Level = self.id === 'con' || self.id === 'chau' ? 'elder' : title?.level ?? 'peer';
  const you = title?.you ?? 'bạn';
  const guest = choice.family && title && title.id !== 'gia-dinh' ? `gia đình ${you}` : you;
  const name = choice.name ? (title ? lower(choice.name) : choice.name) : guest;
  const voice: Voice = {
    level, self: self.id, you, guest, name: Array.from(name).length > 19 ? guest : name,
    we: self.we, two: self.two, pair: self.pair ?? 'Hà với Mai', hello: title ? self.hello : 'Anh Hà, chị Mai ơi…', invite: '', thanks: '',
  };
  voice.invite = speak(pick(wordings('invite', level), choice.invite).text, voice);
  voice.thanks = speak(pick(wordings('thanks', level), choice.thanks).text, voice);
  return voice;
}

export function speak(text: string, voice: Voice): string {
  return text
    .replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, plain: string, respectful: string) => voice.level === 'elder' ? respectful : plain)
    .replace(/\{(you|guest|name|we|two|pair|hello|invite|thanks)\}/gi, (_, key: string) => {
      const word = voice[lower(key) as 'you'];
      return key === lower(key) ? word : upper(word);
    });
}

// What is written on the envelope: "Bác Hùng", "Gia đình bác Hùng".
export function fullName(titleId: string, name: string, family: boolean): string {
  const title = titles.find(item => item.id === titleId);
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!title) return clean;
  const called = `${title.title} ${clean}`.trim();
  return family && title.id !== 'gia-dinh' ? `Gia đình ${lower(called)}` : called;
}
