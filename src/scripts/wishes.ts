// Guestbook backed by the Google Apps Script in integrations/google-sheets/Code.gs.
import { guestName, say } from './guest';

type Wish = { id: string; name: string; message: string };
type Reply = { ok: boolean; wishes?: Wish[]; id?: string; error?: string };

const section = document.querySelector<HTMLElement>('[data-wishes]');
if (section) setupWishes(section);

function setupWishes(section: HTMLElement) {
  const form = section.querySelector<HTMLFormElement>('#wish-form')!;
  const fields = section.querySelector<HTMLFieldSetElement>('#wish-fields')!;
  const name = section.querySelector<HTMLInputElement>('#wish-name')!;
  const message = section.querySelector<HTMLTextAreaElement>('#wish-message')!;
  const honey = section.querySelector<HTMLInputElement>('#wish-website')!;
  const status = section.querySelector<HTMLElement>('#wish-status')!;
  const counter = section.querySelector<HTMLElement>('[data-counter]')!;
  const submit = section.querySelector<HTMLButtonElement>('[data-submit]')!;
  const board = section.querySelector<HTMLElement>('[data-board]')!;
  const boardState = section.querySelector<HTMLElement>('[data-board-state]')!;
  const viewport = section.querySelector<HTMLElement>('[data-window]')!;
  const copies = section.querySelector<HTMLElement>('[data-copies]')!;
  const track = section.querySelector<HTMLElement>('[data-track]')!;
  const readDialog = section.querySelector<HTMLDialogElement>('#read-wish')!;
  const dialog = section.querySelector<HTMLDialogElement>('#wish-dialog')!;
  const open = section.querySelector<HTMLButtonElement>('[data-open-wish]')!;
  const confirmation = section.querySelector<HTMLElement>('[data-confirmation]')!;
  const template = section.querySelector<HTMLTemplateElement>('#wish-template')!;
  const endpoint = section.dataset.endpoint ?? '';
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint);
  const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let client = makeId();
  try {
    const saved = localStorage.getItem('hamai-wish-client');
    if (saved && /^[\w-]{1,100}$/.test(saved)) client = saved;
    else localStorage.setItem('hamai-wish-client', client);
  } catch { /* Storage is optional. */ }

  // Someone opening a personal link has already been greeted by name; they can still change it.
  name.defaultValue = guestName;
  name.placeholder = say('Tên {you} muốn ký');
  message.placeholder = say('{hello}');

  let wishes: Wish[] = [];
  let inView = false;
  let held = false;
  let keyboardReading = false;
  let pending: { id: string; name: string; message: string } | null = null;
  let loading = false;
  let readVersion = 0;
  let sending = false;
  let lastRead = 0;

  const updateMotion = () => {
    const moving = wishes.length > 1 && !reduced.matches && !keyboardReading;
    if (moving && !viewport.classList.contains('moving')) viewport.scrollLeft = 0;
    viewport.classList.toggle('moving', moving);
    running = moving && inView && !held && !document.hidden && !dialog.open && !readDialog.open;
    place();
    wake();
  };

  /* ——— The letters drift by themselves, and follow a finger or the mouse when asked to ——— */
  const DRIFT = .023; // pixels per millisecond
  let running = false;
  let offset = 0;
  let coast = 0;
  let pace = 0;
  let resumeAt = 0;
  let frame = 0;
  let before = 0;
  const place = () => {
    if (!viewport.classList.contains('moving')) {
      track.style.transform = '';
      return;
    }
    // The second row of letters repeats the first, so wrapping by one row is invisible.
    const row = board.offsetWidth || 1;
    offset = ((offset % row) + row) % row;
    track.style.transform = `translate3d(${-offset}px, 0, 0)`;
  };
  const step = (now: number) => {
    frame = 0;
    const elapsed = Math.min(50, now - before || 16);
    before = now;
    if (Math.abs(coast) > .02) {
      offset -= coast * elapsed;
      coast *= Math.exp(-elapsed / 320);
      pace = 0;
    } else {
      coast = 0;
      // Set off gently after every pause.
      pace = running && now >= resumeAt ? pace + (1 - pace) * (1 - Math.exp(-elapsed / 500)) : 0;
      offset += DRIFT * pace * elapsed;
    }
    place();
    if (running || coast) frame = requestAnimationFrame(step);
  };
  function wake() {
    if (frame || (!running && !coast)) return;
    before = 0;
    frame = requestAnimationFrame(step);
  }
  const pause = (duration: number) => { resumeAt = performance.now() + duration; };

  const fitExcerpts = () => {
    Array.from(board.children).forEach((letter, i) => {
      const text = letter.querySelector<HTMLElement>('.slip__message')!;
      const author = letter.querySelector<HTMLElement>('.slip__author')!;
      const fits = text.scrollHeight <= text.clientHeight + 1 && author.scrollWidth <= author.clientWidth + 1;
      letter.querySelector<HTMLButtonElement>('.read-more')!.hidden = fits;
      const copy = copies.children[i]?.querySelector<HTMLButtonElement>('.read-more');
      if (copy) copy.hidden = fits;
    });
  };
  new ResizeObserver(fitExcerpts).observe(viewport);
  void document.fonts.ready.then(fitExcerpts);
  document.fonts.addEventListener('loadingdone', fitExcerpts);

  const render = (next: Wish[]) => {
    wishes = next;
    const nodes = wishes.map(wish => {
      const letter = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
      letter.dataset.wishId = wish.id;
      letter.querySelector('.slip__message')!.textContent = wish.message;
      letter.querySelector('.slip__author')!.textContent = wish.name;
      return letter;
    });
    board.replaceChildren(...nodes);
    copies.replaceChildren(...nodes.map(letter => {
      const copy = letter.cloneNode(true) as HTMLElement;
      copy.querySelector<HTMLButtonElement>('.read-more')!.tabIndex = -1;
      return copy;
    }));
    viewport.hidden = !nodes.length;
    updateMotion();
    fitExcerpts();
  };

  const request = async (init?: RequestInit): Promise<Reply> => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(endpoint, { ...init, redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error(say('Không kết nối được sổ lời chúc. {You} thử lại nhé.'));
      const data = (await response.json()) as Reply;
      if (typeof data.ok !== 'boolean') throw new Error(say('Phản hồi chưa hợp lệ. {You} thử lại nhé.'));
      if (!data.ok) throw new Error(data.error?.replaceAll('Bạn ', say('{You} ')) || say('Chưa lưu được lời chúc. {You} thử lại nhé.'));
      return data;
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const refresh = async () => {
    if (!configured || loading) return;
    const version = ++readVersion;
    loading = true;
    try {
      const data = await request();
      if (version !== readVersion) return;
      if (!Array.isArray(data.wishes)) throw new Error('bad');
      const next = data.wishes.filter((wish): wish is Wish => !!wish && typeof wish.id === 'string'
        && typeof wish.name === 'string' && wish.name.trim().length > 0 && wish.name.length <= 80
        && typeof wish.message === 'string' && wish.message.trim().length > 0 && wish.message.length <= 600).slice(0, 100);
      if (JSON.stringify(next) !== JSON.stringify(wishes)) {
        render(next);
      }
      boardState.textContent = next.length ? '' : say('Chưa có lời chúc nào — [{you} hãy là người đầu tiên nhé!|mời {you} viết lời đầu tiên ạ!]');
      lastRead = Date.now();
    } catch {
      if (version === readVersion) boardState.textContent = wishes.length ? '' : say('Chưa tải được lời chúc. {You} quay lại sau ít phút nhé.');
    } finally {
      if (version === readVersion) loading = false;
    }
  };

  if (!configured) {
    fields.disabled = true;
    boardState.textContent = say('Sổ lời chúc đang được chuẩn bị. {You} quay lại sau nhé!');
    status.textContent = 'Chưa thể gửi lời chúc lúc này.';
  }

  const validate = () => {
    name.setCustomValidity(name.value.trim() ? '' : say('{You} điền tên của mình nhé.'));
    message.setCustomValidity(message.value.trim() ? '' : say('{You} viết một lời chúc nhé.'));
  };
  name.addEventListener('input', validate);
  message.addEventListener('input', () => {
    validate();
    counter.textContent = `${message.value.length} / 600`;
  });

  let drag: { id: number; x: number; y: number; from: number; at: number; moved: boolean } | null = null;
  viewport.addEventListener('pointerdown', event => {
    held = true;
    coast = 0;
    if (event.isPrimary && !event.button && viewport.classList.contains('moving')) {
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: event.clientX, at: event.timeStamp, moved: false };
    }
    updateMotion();
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(event.clientX - drag.from) < 6) return;
      drag.moved = true;
      drag.x = event.clientX;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('dragging');
    }
    const delta = event.clientX - drag.x;
    const elapsed = Math.max(1, event.timeStamp - drag.at);
    coast = coast * .6 + delta / elapsed * .4;
    offset -= delta;
    drag.x = event.clientX;
    drag.at = event.timeStamp;
    place();
  });
  const release = (event: Event) => {
    if (drag) {
      // Only a flick carries on; a finger that stopped first leaves the letters where they are.
      if (!drag.moved || event.type !== 'pointerup' || event.timeStamp - drag.at > 80) coast = 0;
      coast = Math.max(-2.2, Math.min(2.2, coast));
      if (drag.moved) pause(3200);
      drag = null;
      viewport.classList.remove('dragging');
    }
    if (held) { held = false; updateMotion(); }
  };
  viewport.addEventListener('wheel', event => {
    if (!viewport.classList.contains('moving') || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    offset += event.deltaX;
    pause(3200);
    place();
  }, { passive: false });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  viewport.addEventListener('focusin', event => {
    const target = event.target;
    if (target instanceof HTMLElement && target.matches(':focus-visible') && !copies.contains(target)) {
      keyboardReading = true;
      updateMotion();
      target.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
    }
  });
  viewport.addEventListener('focusout', event => {
    if (!viewport.contains(event.relatedTarget as Node | null)) {
      keyboardReading = false;
      updateMotion();
    }
  });
  reduced.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);

  viewport.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest('.read-more');
    if (!button) return;
    const id = button.closest<HTMLElement>('[data-wish-id]')?.dataset.wishId;
    const wish = wishes.find(item => item.id === id);
    if (!wish) return;
    readDialog.querySelector('.full-message')!.textContent = wish.message;
    readDialog.querySelector('.slip__author')!.textContent = wish.name;
    readDialog.showModal();
    updateMotion();
  });
  readDialog.querySelector('[data-close-read]')!.addEventListener('click', () => readDialog.close());
  readDialog.addEventListener('close', updateMotion);

  open.disabled = !configured;
  open.addEventListener('click', () => {
    if (!sending) status.textContent = '';
    dialog.showModal();
    updateMotion();
  });
  section.querySelector('[data-close-wish]')!.addEventListener('click', () => dialog.close());
  for (const modal of [dialog, readDialog]) {
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const box = modal.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
    });
  }
  dialog.addEventListener('close', () => {
    open.focus({preventScroll: true});
    updateMotion();
  });

  /* ——— A sent letter folds, flies into the book and is postmarked ——— */
  // Bring one letter to the middle of the row and return the copy of it that is on screen.
  const centre = (id: string) => {
    const index = wishes.findIndex(wish => wish.id === id);
    const letter = board.children[index] as HTMLElement | undefined;
    if (!letter) return null;
    const left = letter.offsetLeft - board.offsetLeft - (viewport.clientWidth - letter.offsetWidth) / 2;
    if (!viewport.classList.contains('moving')) {
      viewport.scrollLeft = left;
      return letter;
    }
    coast = 0;
    offset = left;
    place();
    return left < 0 ? copies.children[index] as HTMLElement : letter;
  };

  const deliver = async (wish: Wish) => {
    const sheet = dialog.open ? dialog.getBoundingClientRect() : null;
    // Show it straight away; the book itself is read again once the letter has landed.
    readVersion++;
    loading = false;
    lastRead = Date.now();
    boardState.textContent = '';
    render([wish, ...wishes.filter(item => item.id !== wish.id)]);
    if (dialog.open) dialog.close();
    pause(9000);
    const letter = centre(wish.id);
    if (letter && sheet && !reduced.matches) {
      const home = section.getBoundingClientRect();
      const spot = letter.getBoundingClientRect();
      const x = spot.left + spot.width / 2;
      const y = spot.top + spot.height / 2;
      const flying = letter.cloneNode(true) as HTMLElement;
      flying.setAttribute('aria-hidden', 'true');
      flying.classList.add('flying');
      flying.style.left = `${x - home.left - letter.offsetWidth / 2}px`;
      flying.style.top = `${y - home.top - letter.offsetHeight / 2}px`;
      flying.style.rotate = getComputedStyle(letter).rotate;
      flying.style.backgroundColor = getComputedStyle(letter).backgroundColor;
      section.classList.add('receiving');
      section.append(flying);
      letter.style.visibility = 'hidden';
      viewport.scrollIntoView({ block: 'center', behavior: 'smooth' });

      const dx = sheet.left + sheet.width / 2 - x;
      const dy = sheet.top + sheet.height / 2 - y;
      const size = sheet.width / letter.offsetWidth;
      const pose = (left: number, top: number, fold: number, turn: number, scale: number) =>
        `translate(${left}px, ${top}px) perspective(900px) rotateX(${fold}deg) rotate(${turn}deg) scale(${scale})`;
      await flying.animate([
        { transform: pose(dx, dy, 0, 0, size), easing: 'cubic-bezier(.5, 0, .4, 1)' },
        { transform: pose(dx, dy - 14, 62, -2, size * .74), offset: .32, easing: 'cubic-bezier(.45, 0, .55, 1)' },
        { transform: pose(dx * .3 + 34, dy * .3 - 64, 22, 8, .84), offset: .7, easing: 'cubic-bezier(.3, 0, .2, 1)' },
        { transform: pose(0, 0, 0, 0, 1) },
      ], { duration: 1700 }).finished.catch(() => {});
      flying.remove();
      section.classList.remove('receiving');
      letter.style.visibility = '';
      letter.classList.add('stamped');
    }
    const stamped = wishes;
    window.setTimeout(async () => {
      await refresh();
      // Others may have written meanwhile; keep this guest's own letter in the middle.
      if (wishes !== stamped && performance.now() < resumeAt) centre(wish.id);
    }, 1200);
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending || !configured) return;
    validate();
    if (!form.reportValidity()) return;
    const guest = name.value.trim();
    const text = message.value.trim();
    // Reuse the id on retry so a lost response never creates a duplicate row.
    if (!pending || pending.name !== guest || pending.message !== text) pending = { id: makeId(), name: guest, message: text };
    const payload = { ...pending, client, website: honey.value };
    sending = true;
    fields.disabled = true;
    submit.textContent = 'Đang gửi…';
    status.textContent = '';
    confirmation.textContent = '';
    try {
      const result = await request({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
      if (result.id !== payload.id) throw new Error(say('Chưa xác nhận được việc lưu. {You} thử gửi lại nhé.'));
      pending = null;
      form.reset();
      counter.textContent = '0 / 600';
      confirmation.textContent = say('Đã nhận lời chúc của {guest}. Hoàng Hà & Ban Mai cảm ơn {guest}[!| ạ!]');
      void deliver({ id: payload.id, name: guest, message: text });
    } catch (error) {
      status.textContent = error instanceof Error && error.name !== 'AbortError' && error.message !== 'Failed to fetch'
        ? error.message
        : say('Chưa xác nhận được việc lưu. Nội dung vẫn còn, {you} thử gửi lại nhé.');
      if (!dialog.open) confirmation.textContent = status.textContent;
    } finally {
      sending = false;
      fields.disabled = false;
      submit.textContent = 'Gửi lời chúc';
    }
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateMotion();
      if (inView && Date.now() - lastRead > 60000) void refresh();
    }).observe(viewport.parentElement!);
  } else { inView = true; }
  void refresh();
}

export {};
