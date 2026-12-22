import { guestName as name, say } from './guest';
import { stringPath, type Side } from '../lib/strings';

const cover = document.querySelector<HTMLElement>('[data-cover]');
if (name) document.querySelectorAll<HTMLElement>('[data-guest-name]').forEach(node => {
  node.textContent = name;
  node.classList.toggle('long', name.length > 21);
});

document.querySelectorAll<HTMLElement>('[data-say]').forEach(node => { node.textContent = say(node.dataset.say!); });

const root = document.documentElement;
if (cover) {
  root.classList.add('is-locked');
  const main = document.querySelector('main')!;
  const dock = document.querySelector<HTMLElement>('[data-dock]')!;
  main.inert = dock.inert = true;
  const audio = document.querySelector<HTMLAudioElement>('[data-music]')!;
  const toggle = document.querySelector<HTMLButtonElement>('[data-toggle]')!;
  // The recording opens with two near-silent seconds; begin where the first notes are heard.
  const FIRST_NOTE = 2;
  const cue = () => { if (audio.currentTime < FIRST_NOTE) audio.currentTime = FIRST_NOTE; };
  if (audio.readyState) cue(); else audio.addEventListener('loadedmetadata', cue, { once: true });
  let frame = 0;
  function updateMusic() {
    toggle.setAttribute('aria-label', audio.paused ? 'Bật nhạc' : 'Tắt nhạc');
    toggle.setAttribute('aria-pressed', String(!audio.paused));
  }
  async function startMusic() {
    audio.volume = .24;
    try {
      await audio.play();
      const start = performance.now();
      function fade(now: number) {
        if (audio.paused) return;
        const t = Math.max(0, Math.min(1, (now-start)/1200));
        audio.volume = .24 + .125*t*t*(3-2*t);
        if (t < 1) frame = requestAnimationFrame(fade);
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fade);
    } catch { updateMusic(); }
  }
  audio.addEventListener('play',updateMusic);
  audio.addEventListener('pause',updateMusic);
  toggle.addEventListener('click', () => audio.paused ? void startMusic() : audio.pause());
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const strings = Array.from(cover.querySelectorAll<SVGPathElement>('[data-string]'));
  /** The strings ring from the lowest to the highest, each fading on its own. */
  function pluck() {
    const start = performance.now();
    const ring = (now: number) => {
      for (const string of strings) {
        const line = Number(string.dataset.string);
        const t = Math.max(0, now - start - (2 - line) * 55);
        const bend = 11 * Math.exp(-t / 300) * Math.sin(t / 1000 * 2 * Math.PI * (9 - line));
        string.setAttribute('d', stringPath(string.dataset.side as Side, line, now - start > 1700 ? 0 : bend));
      }
      if (now - start <= 1700 && cover!.isConnected) requestAnimationFrame(ring);
    };
    requestAnimationFrame(ring);
  }
  const open = () => {
    if (cover.classList.contains('plucked')) return;
    cover.classList.add('plucked');
    const music = startMusic();
    if (still.matches) return part();
    // The strings wait for the sound itself, but never long enough to feel slow.
    void Promise.race([music, new Promise(done => setTimeout(done, 350))]).then(() => {
      pluck();
      setTimeout(part, 520);
    });
  };
  const part = () => {
    root.classList.add('invitation-open');
    // The phone's own bar is blue with the cover, then the colour of the paper inside.
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#faf7ee');
    cover.classList.add('opening');
    document.dispatchEvent(new CustomEvent('invitation:open'));

    // The page is the reader's from here on: the wings go on opening above it, out of the way of any touch.
    toggle.hidden = false;
    main.inert = dock.inert = false;
    root.classList.remove('is-locked');
    main.focus({preventScroll:true});
    cover.inert = true;
    const finish = () => cover.remove();
    if (still.matches) {
      finish();
      return;
    }

    const doors = Array.from(cover.querySelectorAll('.wing'));
    const transitions = doors.flatMap(door => door.getAnimations());
    void Promise.allSettled(transitions.map(transition => transition.finished)).then(finish);
  };
  cover.querySelector('button')!.addEventListener('click',open);
  cover.addEventListener('keydown', e => { if(e.key === 'Escape') open(); });
}
export {};
