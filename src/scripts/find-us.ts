// The choir photograph hides Hà and Mai. Tapping it opens a close-up that guests can move around in;
// tapping a face there is a guess. Positions are in the photograph's own pixels (1100 × 734).
import { say } from './guest';

type Point = { x: number; y: number };
type Who = 'groom' | 'bride';
type Words = Record<'invite' | 'open' | 'hint' | 'miss' | 'near' | 'foundGroom' | 'foundBride' | 'foundBoth' | 'reveal' | 'again', string> & Record<Who, Point>;

const PHOTO = { width: 1100, height: 734 };
// How close guests start, and how close they may get: small enough that finding the two takes some looking.
const START = .9;
const CLOSEST = 1.7;
const figure = document.querySelector<HTMLElement>('[data-puzzle]');
if (figure) setupPuzzle(figure);

function setupPuzzle(figure: HTMLElement) {
  const words: Words = JSON.parse(figure.dataset.words!, (_, value) => typeof value === 'string' ? say(value) : value);
  const find = <T extends HTMLElement>(name: string) => figure.querySelector<T>(`[data-${name}]`)!;
  const stage = find('stage');
  const summary = find('says');
  const opener = find<HTMLButtonElement>('open-search');
  const dialog = find<HTMLDialogElement>('search');
  const view = find('view');
  const board = find('board');
  const says = find('search-says');
  const help = find<HTMLButtonElement>('search-help');
  const done = find<HTMLButtonElement>('search-done');
  const zooms = [...figure.querySelectorAll<HTMLButtonElement>('[data-zoom]')];
  const found = new Set<Who>();

  figure.classList.add('playing');
  find('answer').hidden = false;

  /* ——— Moving around the photograph ——— */
  let scale = 1;
  let left = 0;
  let top = 0;
  let coast = 0;
  const limits = () => ({ min: view.clientWidth / PHOTO.width, max: CLOSEST });

  const place = (glide = false) => {
    const { min, max } = limits();
    scale = Math.max(min, Math.min(max, scale));
    const settle = (offset: number, room: number, size: number) => size <= room ? (room - size) / 2 : Math.max(room - size, Math.min(0, offset));
    left = settle(left, view.clientWidth, PHOTO.width * scale);
    top = settle(top, view.clientHeight, PHOTO.height * scale);
    board.classList.toggle('gliding', glide);
    board.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    zooms.forEach(button => { button.disabled = Number(button.dataset.zoom) > 1 ? scale >= max - .001 : scale <= min + .001; });
  };
  const halt = () => { cancelAnimationFrame(coast); };
  // Zoom while keeping the spot under the finger or cursor where it is.
  const zoomAt = (next: number, x: number, y: number, glide = false) => {
    const { min, max } = limits();
    next = Math.max(min, Math.min(max, next));
    left = x - (x - left) * next / scale;
    top = y - (y - top) * next / scale;
    scale = next;
    place(glide);
  };
  const centre = (spot: Point, next: number, glide = true) => {
    halt();
    scale = next;
    left = view.clientWidth / 2 - spot.x * scale;
    top = view.clientHeight / 2 - spot.y * scale;
    place(glide);
  };
  const frameBoth = (glide = true) => centre(
    { x: (words.groom.x + words.bride.x) / 2, y: (words.groom.y + words.bride.y) / 2 },
    view.clientWidth / (Math.abs(words.bride.x - words.groom.x) + 150), glide,
  );

  /* ——— The game ——— */
  const show = (message: string) => {
    const both = found.size === 2;
    figure.classList.toggle('has-groom', found.has('groom'));
    figure.classList.toggle('has-bride', found.has('bride'));
    figure.classList.toggle('together', both);
    says.textContent = message;
    summary.textContent = found.size ? message : words.invite;
    opener.textContent = both ? words.again : words.open;
    help.textContent = both ? words.again : words.reveal;
    done.hidden = !both;
  };
  const restart = () => {
    found.clear();
    show(words.hint);
  };

  const guess = (x: number, y: number) => {
    const spot = { x: (x - left) / scale, y: (y - top) / scale };
    // Still looking from afar: go closer first instead of counting it as a guess.
    if (scale < .6) return centre(spot, START);
    if (found.size === 2 || spot.x < 0 || spot.y < 0 || spot.x > PHOTO.width || spot.y > PHOTO.height) return;
    const tap = document.createElement('span');
    tap.className = 'tap';
    tap.style.left = `${spot.x}px`;
    tap.style.top = `${spot.y}px`;
    tap.addEventListener('animationend', () => tap.remove());
    board.append(tap);

    const away = (who: Who) => Math.hypot(spot.x - words[who].x, spot.y - words[who].y - 5);
    const [closest] = (['groom', 'bride'] as const).filter(who => !found.has(who)).sort((a, b) => away(a) - away(b));
    if (away(closest) > Math.max(22, 18 / scale)) return show(away(closest) < 80 ? words.near : words.miss);
    found.add(closest);
    if (found.size === 2) {
      show(words.foundBoth);
      frameBoth();
    } else show(closest === 'groom' ? words.foundGroom : words.foundBride);
  };

  const open = (spot: Point) => {
    dialog.showModal();
    document.documentElement.classList.add('is-locked');
    if (found.size === 2) return frameBoth(false);
    // Start on the whole photograph, then move in, so guests see where they are.
    centre(spot, 0, false);
    board.getBoundingClientRect();
    centre(spot, START);
  };
  stage.addEventListener('click', event => {
    const box = stage.getBoundingClientRect();
    open({ x: (event.clientX - box.left) / box.width * PHOTO.width, y: (event.clientY - box.top) / box.height * PHOTO.height });
  });
  opener.addEventListener('click', () => {
    if (found.size === 2) restart();
    open({ x: PHOTO.width / 2, y: 380 });
  });
  help.addEventListener('click', () => {
    if (found.size === 2) {
      restart();
      return centre({ x: PHOTO.width / 2, y: 380 }, START);
    }
    found.add('groom').add('bride');
    show(words.foundBoth);
    frameBoth();
  });
  done.addEventListener('click', () => dialog.close());
  find('search-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    // On a computer the area beside the card belongs to the dialog's backdrop.
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right)) dialog.close();
  });
  dialog.addEventListener('close', () => {
    halt();
    pointers.clear();
    document.documentElement.classList.remove('is-locked');
  });

  /* ——— Fingers, mouse, wheel, keys ——— */
  const pointers = new Map<number, Point>();
  let travelled = 0;
  let pinched = false;
  let speed = { x: 0, y: 0 };
  let last = 0;
  const local = (event: MouseEvent) => {
    const box = view.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  view.addEventListener('pointerdown', event => {
    if ((event.target as Element).closest('button') || event.button) return;
    halt();
    // Catch the photograph where it is if it is still gliding.
    if (board.classList.contains('gliding')) {
      const now = new DOMMatrix(getComputedStyle(board).transform);
      scale = now.a; left = now.e; top = now.f;
      place();
    }
    if (!pointers.size) { travelled = 0; pinched = false; }
    pointers.set(event.pointerId, local(event));
    if (pointers.size > 1) pinched = true;
    speed = { x: 0, y: 0 };
    last = event.timeStamp;
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove', event => {
    const from = pointers.get(event.pointerId);
    if (!from) return;
    const to = local(event);
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, to);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    travelled += Math.hypot(dx, dy);
    if (other) {
      // The midpoint carries the photograph while the spread sets the zoom.
      left += dx / 2;
      top += dy / 2;
      const ratio = Math.hypot(to.x - other.x, to.y - other.y) / (Math.hypot(from.x - other.x, from.y - other.y) || 1);
      return zoomAt(scale * ratio, (to.x + other.x) / 2, (to.y + other.y) / 2);
    }
    if (travelled < 8 && !pinched) return;
    left += dx;
    top += dy;
    const elapsed = Math.max(1, event.timeStamp - last);
    speed = { x: speed.x * .6 + dx / elapsed * .4, y: speed.y * .6 + dy / elapsed * .4 };
    last = event.timeStamp;
    place();
  });
  const lift = (event: PointerEvent) => {
    const at = pointers.get(event.pointerId);
    if (!at) return;
    pointers.delete(event.pointerId);
    if (pointers.size || event.type === 'pointercancel') return;
    if (travelled < 8 && !pinched) return guess(at.x, at.y);
    if (pinched || event.timeStamp - last > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let before = performance.now();
    const drift = (now: number) => {
      const elapsed = Math.min(40, now - before);
      before = now;
      left += speed.x * elapsed;
      top += speed.y * elapsed;
      const drag = Math.exp(-elapsed / 260);
      speed = { x: speed.x * drag, y: speed.y * drag };
      place();
      if (Math.hypot(speed.x, speed.y) > .02) coast = requestAnimationFrame(drift);
    };
    coast = requestAnimationFrame(drift);
  };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);

  view.addEventListener('wheel', event => {
    event.preventDefault();
    halt();
    const { x, y } = local(event);
    zoomAt(scale * Math.exp(-Math.max(-120, Math.min(120, event.deltaY * (event.deltaMode ? 30 : 1))) / 420), x, y);
  }, { passive: false });
  zooms.forEach(button => button.addEventListener('click', () => {
    halt();
    zoomAt(scale * Number(button.dataset.zoom), view.clientWidth / 2, view.clientHeight / 2, true);
  }));
  view.addEventListener('keydown', event => {
    const move = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[event.key];
    if (!move || event.target !== view) return;
    event.preventDefault();
    halt();
    left += move[0];
    top += move[1];
    place(true);
  });
  new ResizeObserver(() => { if (dialog.open && !pointers.size) place(board.classList.contains('gliding')); }).observe(view);
}

export {};
