import data from '../data/address.json';
import { fullName, speak, titles, voiceFor } from '../lib/address';
import { guestPath } from '../lib/guest-link';

type Guest = { title: string; name: string; family: boolean; self: string };

const maker = document.querySelector<HTMLElement>('[data-maker]');
if (maker) setup(maker);

function setup(maker: HTMLElement) {
  const STORE = 'hamai-guest-links';
  const form = maker.querySelector<HTMLFormElement>('[data-form]')!;
  const status = maker.querySelector<HTMLElement>('[data-status]')!;
  const opener = maker.querySelector<HTMLAnchorElement>('[data-open-link]')!;
  const field = <T extends HTMLElement>(name: string) => form.querySelector<T>(`[name="${name}"]`)!;
  const title = field<HTMLSelectElement>('title');
  const name = field<HTMLInputElement>('name');
  const family = field<HTMLInputElement>('family');
  const self = field<HTMLSelectElement>('self');

  // Links made on this computer should still point at the real site once it has an address.
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const site = maker.dataset.site!;
  const ready = !site.endsWith('.example');
  const base = local && ready ? site : location.origin;
  maker.querySelector<HTMLElement>('[data-local]')!.hidden = !local || ready;

  const current = (): Guest => ({
    title: title.value, name: name.value.trim(), family: family.checked && title.value !== 'gia-dinh',
    self: self.value,
  });
  const calledBy = (guest: Guest) => fullName(guest.title, guest.name, guest.family);
  const voiceOf = (guest: Guest) => voiceFor({ ...guest, name: calledBy(guest) });

  // Only what differs from the usual goes into the link, which keeps it short.
  const linkFor = (guest: Guest, origin = base) => {
    const path = guestPath(guest.title, guest.name, guest.family);
    const link = new URL('/' + path, origin);
    if (!path) {
      link.searchParams.set('to', calledBy(guest));
      link.searchParams.set('x', guest.title);
      if (guest.family) link.searchParams.set('nha', '1');
    }
    if (guest.self !== titles.find(item => item.id === guest.title)!.self) link.searchParams.set('xung', guest.self);
    return link.href;
  };

  const show = () => {
    maker.querySelector<HTMLElement>('[data-family]')!.hidden = title.value === 'gia-dinh';
    const guest = current();
    const voice = voiceOf(guest);
    maker.querySelectorAll<HTMLElement>('[data-show]').forEach(node => { node.textContent = speak(node.dataset.show!, voice); });
    maker.querySelector('[data-full]')!.textContent = calledBy(guest);
    opener.href = linkFor(guest, location.origin);
  };

  /* ——— Links made so far ——— */
  let saved: Guest[] = [];
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    if (Array.isArray(stored)) saved = stored.filter(item => typeof item?.name === 'string' && titles.some(entry => entry.id === item.title));
  } catch { /* Storage is optional. */ }
  const list = maker.querySelector<HTMLElement>('[data-list]')!;
  const keep = () => {
    try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* Storage is optional. */ }
    maker.querySelector<HTMLElement>('[data-saved]')!.hidden = !saved.length;
    maker.querySelector('[data-count]')!.textContent = `(${saved.length})`;
    list.replaceChildren(...saved.map(guest => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = calledBy(guest);
      const button = (text: string, action: () => void) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.textContent = text;
        node.setAttribute('aria-label', `${text}: ${calledBy(guest)}`);
        node.addEventListener('click', action);
        return node;
      };
      row.append(label,
        button('Chép', () => void copy(linkFor(guest), `Đã chép link của ${calledBy(guest)}.`)),
        button('Sửa', () => {
          title.value = guest.title;
          name.value = guest.name;
          family.checked = guest.family;
          self.value = guest.self;
          show();
          form.scrollIntoView({ block: 'start' });
        }),
        button('Xóa', () => {
          if (!confirm(`Xóa ${calledBy(guest)} khỏi danh sách? Link đã gửi vẫn dùng được.`)) return;
          saved = saved.filter(item => item !== guest);
          keep();
        }));
      return row;
    }));
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = done;
    } catch {
      status.textContent = `Trình duyệt không cho chép tự động, bạn chép tay nhé: ${text}`;
    }
  };

  title.addEventListener('change', () => {
    self.value = titles.find(item => item.id === title.value)!.self;
  });
  form.addEventListener('input', () => { status.textContent = ''; show(); });
  form.addEventListener('change', () => show());
  form.addEventListener('submit', event => event.preventDefault());
  maker.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(button => button.addEventListener('click', () => {
    const guest = current();
    const link = linkFor(guest);
    saved = [guest, ...saved.filter(item => calledBy(item) !== calledBy(guest))];
    keep();
    void copy(button.dataset.copy === 'link' ? link : speak(data.message, voiceOf(guest)) + link, `Đã chép ${button.dataset.copy === 'link' ? 'link' : 'lời mời'} cho ${calledBy(guest)}.`);
  }));

  self.value = titles.find(item => item.id === title.value)!.self;
  show();
  keep();
}
