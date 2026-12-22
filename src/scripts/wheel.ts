// On a computer one strong flick of the wheel can fly past a whole section. Here the page keeps the
// same feel at every speed: a notch moves a short, even distance, and a flick never outruns TOP_SPEED.
// Phones and tablets are left alone, and so is anyone who asked for less motion.
const NOTCH = .085;     // how far one notch goes, as a share of the screen's height
const TOP_SPEED = 1.7;  // screens per second

const computer = matchMedia('(hover: hover) and (pointer: fine)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

let at = 0;
let goal = 0;
let speed = 0;
let stiffness = 14;
let frame = 0;
let before = 0;
let last = 0;

const stop = () => {
  cancelAnimationFrame(frame);
  frame = 0;
  speed = 0;
};

function step(now: number) {
  // Something else moved the page: the scrollbar, a menu link, the keyboard.
  if (Math.abs(scrollY - at) > 2) return stop();
  let left = Math.min(.064, (now - before) / 1000 || .016);
  before = now;
  while (left > 0) {
    const slice = Math.min(left, .008);
    speed += (stiffness ** 2 * (goal - at) - 2 * stiffness * speed) * slice;
    at += speed * slice;
    left -= slice;
  }
  if (Math.abs(goal - at) < .4 && Math.abs(speed) < 12) at = goal;
  scrollTo({ top: at, behavior: 'instant' });
  if (at === goal) return stop();
  frame = requestAnimationFrame(step);
}

addEventListener('wheel', event => {
  if (event.defaultPrevented || event.ctrlKey || event.shiftKey || !computer.matches || reduced.matches) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
  if (root.classList.contains('is-locked') || (event.target as Element).closest?.('dialog, textarea')) return;
  event.preventDefault();

  const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1);
  // A touchpad sends many small amounts and should stay close under the fingers.
  if (event.timeStamp - last > 160 || !frame) stiffness = Math.abs(pixels) < 40 ? 26 : 14;
  last = event.timeStamp;
  if (!frame) at = goal = scrollY;
  if (Math.sign(pixels) !== Math.sign(goal - at)) goal = at;

  const wanted = stiffness > 20 ? pixels : Math.sign(pixels) * Math.min(1, Math.abs(pixels) / 100) * innerHeight * NOTCH;
  // The further ahead the goal already is, the less another turn adds.
  const ahead = innerHeight * TOP_SPEED * 2 / stiffness;
  const room = Math.max(0, 1 - Math.abs(goal - at) / ahead);
  goal = Math.max(0, Math.min(root.scrollHeight - innerHeight, goal + Math.max(-ahead, Math.min(ahead, wanted)) * room));
  if (!frame) {
    before = performance.now();
    frame = requestAnimationFrame(step);
  }
}, { passive: false });
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { if (frame) stop(); }, { capture: true });

export {};
