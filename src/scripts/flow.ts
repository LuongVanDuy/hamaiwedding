// Settles everything marked [data-beat] and draws every staff marked [data-draw], in step with the reader's
// scrolling. The story keeps its own strands but moves by the same rules, from src/lib/motion.ts.
import { clamp, follow, LINE, settlePrint, settleText, settling, smooth } from '../lib/motion';

type Beat = { node: HTMLElement; top: number; height: number; kind: string; last: number };
type Drawing = {
  paths: SVGPathElement[]; falls: boolean; top: number; height: number; last: number;
  points: { x: number; y: number }[]; notes: { node: SVGElement; at: number }[];
};

const main = document.querySelector<HTMLElement>('main')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const nodes = [...main.querySelectorAll<HTMLElement>('[data-beat]')].filter(node => !node.closest('[data-story]'));
const staves = [...main.querySelectorAll<SVGSVGElement>('[data-draw]')];
let beats: Beat[] = [];
let drawings: Drawing[] = [];
let line = -Infinity;
let frame = 0;
let before = 0;

// offsetTop ignores our own transforms, so measuring mid-motion stays correct.
const topOf = (node: HTMLElement) => {
  let top = 0;
  for (let at: HTMLElement | null = node; at; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
  return top;
};

const SAMPLES = 90;
const drawingOf = (svg: SVGSVGElement): Omit<Drawing, 'top' | 'height'> => {
  const paths = [...svg.querySelectorAll<SVGPathElement>('path[pathLength]')];
  const middle = paths[paths.length >> 1];
  const length = middle.getTotalLength();
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => middle.getPointAtLength(length * i / SAMPLES));
  const notes = [...svg.querySelectorAll<SVGElement>('[data-note]')].map(node => {
    const [x, y] = node.dataset.note!.split(' ').map(Number);
    const away = points.map(point => Math.hypot(point.x - x, point.y - y));
    return { node, at: away.indexOf(Math.min(...away)) / SAMPLES };
  });
  return { paths, falls: svg.dataset.draw === 'fall', points, notes, last: -1 };
};
const shapes = staves.map(drawingOf);

function measure() {
  if (main.clientWidth < 100) return;
  beats = nodes.map(node => ({ node, top: topOf(node), height: node.offsetHeight, kind: node.dataset.beat || 'text', last: NaN }));
  drawings = staves.map((svg, i) => {
    const holder = svg.parentElement!;
    const inside = svg.getBoundingClientRect().top - holder.getBoundingClientRect().top;
    return { ...shapes[i], top: topOf(holder) + inside, height: svg.clientHeight, last: NaN };
  });
}

function draw(drawing: Drawing, viewport: number) {
  const { paths, falls, points, notes, top, height } = drawing;
  let reached: number;
  if (falls) {
    // Follow the line down the section: as far along as the lowest point it has passed.
    const viewBox = paths[0].ownerSVGElement!.viewBox.baseVal;
    const y = (line - top) / height * viewBox.height + viewBox.y;
    let i = 0;
    while (i < SAMPLES && points[i + 1].y <= Math.max(y, points[i].y)) i++;
    const step = i < SAMPLES ? clamp((y - points[i].y) / (points[i + 1].y - points[i].y || 1)) : 0;
    reached = y < points[0].y ? 0 : (i + step) / SAMPLES;
  } else reached = clamp((line - top) / (viewport * .42));
  if (reached === drawing.last) return;
  drawing.last = reached;
  // The five lines set off one after another and arrive together.
  paths.forEach((path, i) => {
    const part = clamp(reached - i * .012 * (1 - reached));
    path.style.visibility = part ? '' : 'hidden';
    path.style.strokeDasharray = part < 1 ? '1 1.1' : '';
    path.style.strokeDashoffset = part < 1 ? String(1 - part) : '';
  });
  for (const { node, at } of notes) {
    const sounded = smooth((reached - at * .94) / .06);
    node.style.opacity = sounded === 1 ? '' : String(sounded);
    node.style.transform = sounded === 1 ? '' : `translateY(${(1 - sounded) * 1.5}px)`;
  }
}

function paint(viewport: number) {
  for (const beat of beats) {
    const height = beat.height / viewport;
    const passed = settling(beat.kind, (line - beat.top) / viewport, height);
    if (passed === beat.last) continue;
    beat.last = passed;
    if (beat.kind === 'text') settleText(beat.node, passed);
    else settlePrint(beat.node, passed, height);
  }
  for (const drawing of drawings) draw(drawing, viewport);
}

function step(now: number) {
  frame = 0;
  const viewport = innerHeight;
  // The last screen cannot scroll any higher, so there the line runs down to meet it.
  const left = document.documentElement.scrollHeight - viewport - scrollY;
  const target = scrollY + viewport * (LINE + .5 * smooth(1 - left / (viewport * .6)));
  line = follow(line, target, Math.min(64, now - before || 16), viewport);
  before = now;
  paint(viewport);
  if (line !== target) frame = requestAnimationFrame(step);
}
const wake = () => {
  if (frame || reduced.matches) return;
  before = 0;
  frame = requestAnimationFrame(step);
};

const apply = () => {
  if (!reduced.matches) {
    measure();
    return wake();
  }
  cancelAnimationFrame(frame);
  frame = 0;
  for (const node of nodes) [node, ...node.querySelectorAll<HTMLElement>('[data-image]')].forEach(item => item.removeAttribute('style'));
  for (const { paths, notes } of shapes) [...paths, ...notes.map(note => note.node)].forEach(item => item.removeAttribute('style'));
};

new ResizeObserver(apply).observe(main);
reduced.addEventListener('change', apply);
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake);
// Someone moving by keyboard should never land on something still faint at the foot of the screen.
main.addEventListener('focusin', event => {
  const target = event.target as HTMLElement;
  if (target.matches(':focus-visible') && target.closest('[data-beat]') && target.getBoundingClientRect().top > innerHeight * (LINE - .2)) target.scrollIntoView({ block: 'center' });
});

export {};
