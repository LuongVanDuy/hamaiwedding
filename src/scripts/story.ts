// Two strands, one for Hà and one for Mai, are drawn by the reader's own scrolling.
// Everything in the section takes its cue from the same moving point, so it reads as one motion.
import { clamp, follow, LINE, settlePrint, settleText, settling, smooth } from '../lib/motion';

const section = document.querySelector<HTMLElement>('[data-story]');
if (section) setupStory(section);

function setupStory(section: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = section.querySelector<SVGSVGElement>('[data-strands]')!;
  const paths = [...canvas.querySelectorAll<SVGPathElement>('[data-strand]')];
  const glow = canvas.querySelector<SVGPathElement>('[data-glow]')!;
  const warmth = [...canvas.querySelectorAll<SVGLinearGradientElement>('linearGradient')];
  const riders = [...section.querySelectorAll<HTMLElement>('[data-rider]')];
  const origin = section.querySelector<HTMLElement>('[data-origin]')!;
  const turns = [...section.querySelectorAll<HTMLElement>('[data-turn]')];
  const heart = section.querySelector<HTMLElement>('[data-heart]')!;
  const join = section.querySelector<HTMLElement>('[data-join]')!;

  // Each strand is a list of samples. `base` always grows with the page, even where the line itself
  // curls back up, so the reader's scroll position maps to exactly one place on it.
  type Strand = { base: number[]; xs: number[]; ys: number[]; lengths: number[]; total: number };
  type Anchor = [y: number, offset: number];
  let strands: Strand[] = [];
  let beats: { node: HTMLElement; top: number; height: number; kind: string; last: number }[] = [];
  let start = 0;
  let end = 0;
  let warmFrom = 0;
  let scan = -Infinity;
  let frame = 0;
  let before = 0;

  // offsetTop ignores our own transforms, so measuring mid-animation stays correct.
  const topOf = (node: HTMLElement) => {
    let top = 0;
    for (let at: HTMLElement | null = node; at && at !== section; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
    return top;
  };

  // A smooth curve through the anchors: offset from the centre line for any height.
  function flow(anchors: Anchor[]) {
    const slopes = anchors.map(([, offset], i) => {
      const [y0, o0] = anchors[Math.max(0, i - 1)];
      const [y1, o1] = anchors[Math.min(anchors.length - 1, i + 1)];
      // Level out at every crest so the line rounds it instead of overshooting.
      return (offset - o0) * (o1 - offset) <= 0 ? 0 : (o1 - o0) / (y1 - y0);
    });
    let i = 0;
    return (y: number) => {
      while (i < anchors.length - 2 && y > anchors[i + 1][0]) i++;
      const [y0, a] = anchors[i];
      const [y1, b] = anchors[i + 1];
      const h = y1 - y0;
      const t = clamp((y - y0) / h);
      return a + (b - a) * t * t * (3 - 2 * t) + h * (slopes[i] * t * (1 - t) ** 2 - slopes[i + 1] * t * t * (1 - t));
    };
  }

  // Half a heart hung from its dip, in hundredths of the column; the other strand draws the mirror image.
  const lobe = [[.3, -5], [.3, 0], [3, 3.6], [6.9, 1.2], [11.5, -5.4], [18.5, -9.4], [25.6, -6.2], [28.6, 2.5], [25.4, 13.5], [16.5, 25], [8.6, 33], [0, 40], [-8.6, 47]];
  const lobePoints = (() => {
    const points: number[][] = [];
    for (let i = 1; i < lobe.length - 2; i++) for (let k = 0; k < 24; k++) {
      const u = k / 24;
      const [a, b, c, d] = [lobe[i - 1], lobe[i], lobe[i + 1], lobe[i + 2]];
      points.push([0, 1].map(n => .5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u ** 2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3)));
    }
    points.push(lobe[lobe.length - 2]);
    return points;
  })();

  // Round every bend by averaging along the line itself; the two ends stay where they are.
  function soften(strand: Strand, reach: number) {
    const { lengths } = strand;
    const xs = [...strand.xs];
    const ys = [...strand.ys];
    const total = lengths[lengths.length - 1];
    let first = 0;
    for (let i = 1; i < xs.length - 1; i++) {
      const spread = reach * smooth(Math.min(lengths[i], total - lengths[i]) / (reach * 3)) + .01;
      while (lengths[first] < lengths[i] - reach * 3) first++;
      let x = 0, y = 0, sum = 0;
      for (let j = Math.max(1, first); j < xs.length - 1 && lengths[j] < lengths[i] + reach * 3; j++) {
        const weight = Math.exp(-(((lengths[j] - lengths[i]) / spread) ** 2) / 2) * (lengths[j + 1] - lengths[j - 1]);
        x += xs[j] * weight; y += ys[j] * weight; sum += weight;
      }
      strand.xs[i] = x / sum; strand.ys[i] = y / sum;
    }
    for (let i = 1; i < xs.length; i++) lengths[i] = lengths[i - 1] + Math.hypot(strand.xs[i] - strand.xs[i - 1], strand.ys[i] - strand.ys[i - 1]);
  }

  function measure() {
    // A page loaded in the background can have no width yet; the observer calls again once it does.
    const width = section.clientWidth;
    if (width < 100) return false;
    const height = section.offsetHeight;
    start = topOf(origin) + origin.offsetHeight;
    end = topOf(join) + join.offsetHeight / 2;
    const dip = end - width * .4;
    canvas.setAttribute('viewBox', `0 0 ${width} ${height}`);
    // Both colours warm into the same rose as the story closes in on the wedding day.
    warmFrom = start + (end - start) * .55;
    warmth.forEach(gradient => {
      gradient.setAttribute('y1', String(warmFrom));
      gradient.setAttribute('y2', String(end - width * .3));
    });

    strands = paths.map((path, index) => {
      const side = index ? 1 : -1;
      const anchors: Anchor[] = [[start, .36]];
      const loops: { from: number; to: number; radius: number }[] = [];

      // Beside words and photographs the line keeps swaying in the margin; the two sides sway out of step.
      const sway = (from: number, to: number) => {
        const count = Math.max(2, Math.min(40, Math.round((to - from) / (width * .3))));
        for (let i = 0; i <= count; i++) anchors.push([from + (to - from) * i / count, (i + index) % 2 ? .413 : index ? .445 : .47]);
      };

      let from = start + width * .24;
      turns.forEach((turn, i) => {
        const top = topOf(turn);
        const h = turn.offsetHeight;
        sway(from, top - width * .11);
        if (i === 1) {
          // One leans in, then the other.
          anchors.push(...(index ? [[top + h * .3, .33], [top + h * .74, .11]] : [[top + h * .26, .11], [top + h * .74, .31]]) as Anchor[]);
        } else if (i === 3) {
          // They dance around each other.
          anchors.push([top + h * .16, .11], [top + h * .5, -.13], [top + h * .84, .11]);
        } else {
          // Each traces a loop towards the other, wider the second time.
          const radius = i ? .092 : .08;
          anchors.push([top + h * .5, i ? .29 : .345]);
          loops.push({ from: top + h * .5 - width * .21, to: top + h * .5 + width * .21, radius: radius * width });
        }
        from = top + h + width * (i === 3 ? .05 : .14);
      });
      sway(from, topOf(heart) - width * .06);
      anchors.push([dip - width * .2, .09], [dip - width * .05, .008], [dip, .003]);

      // Average the route over a short stretch so each swing opens and closes gradually.
      const route = flow(anchors);
      const reach = width * .06;
      const steps = Array.from({ length: Math.ceil((dip - start) / 2.5) + 1 }, (_, i) => route(Math.min(dip, start + i * 2.5)));
      const span = Math.ceil(reach);
      const offset = (y: number) => {
        const at = Math.round((y - start) / 2.5);
        const room = Math.min(span, at, steps.length - 1 - at);
        let share = 0, sum = 0;
        for (let j = -room; j <= room; j++) {
          const weight = Math.exp(-((j / (room / 2.5 || 1)) ** 2) / 2);
          share += steps[at + j] * weight; sum += weight;
        }
        return share / sum;
      };
      const strand: Strand = { base: [], xs: [], ys: [], lengths: [], total: 0 };
      const add = (base: number, x: number, y: number) => {
        const last = strand.xs.length - 1;
        strand.lengths.push(last < 0 ? 0 : strand.lengths[last] + Math.hypot(x - strand.xs[last], y - strand.ys[last]));
        strand.base.push(base); strand.xs.push(x); strand.ys.push(y);
      };
      for (let y = start; y < dip; y += 2.5) {
        let share = offset(y) * width;
        let rise = 0;
        for (const loop of loops) {
          const turned = 2 * Math.PI * smooth((y - loop.from) / (loop.to - loop.from));
          share -= loop.radius * (1 - Math.cos(turned));
          rise += loop.radius * 1.2 * Math.sin(turned);
        }
        add(y, width / 2 + side * share, y + rise);
      }
      soften(strand, width * .042);
      const lengths = [0];
      for (let i = 1; i < lobePoints.length; i++) lengths.push(lengths[i - 1] + Math.hypot(lobePoints[i][0] - lobePoints[i - 1][0], lobePoints[i][1] - lobePoints[i - 1][1]));
      lobePoints.forEach(([x, y], i) => add(dip + (end - dip) * lengths[i] / lengths[lengths.length - 1], width / 2 + side * x / 100 * width, dip + y / 100 * width));

      // Draw through the midpoints so the samples read as one unbroken curve.
      let d = `M${strand.xs[0].toFixed(1)} ${strand.ys[0].toFixed(1)}`;
      const last = strand.xs.length - 1;
      for (let i = 1; i < last; i++) d += `Q${strand.xs[i].toFixed(1)} ${strand.ys[i].toFixed(1)} ${((strand.xs[i] + strand.xs[i + 1]) / 2).toFixed(1)} ${((strand.ys[i] + strand.ys[i + 1]) / 2).toFixed(1)}`;
      path.setAttribute('d', d + `L${strand.xs[last].toFixed(1)} ${strand.ys[last].toFixed(1)}`);
      strand.total = path.getTotalLength();
      const scale = strand.total / strand.lengths[last];
      strand.lengths = strand.lengths.map(length => length * scale);
      path.style.strokeDasharray = `${strand.total} ${strand.total}`;
      return strand;
    });

    const half = (side: number) => lobePoints.map(([x, y]) => `${(width / 2 + side * x / 100 * width).toFixed(1)} ${(dip + y / 100 * width).toFixed(1)}`);
    glow.setAttribute('d', `M${[...half(-1), ...half(1).reverse()].join('L')}Z`);

    beats = [...section.querySelectorAll<HTMLElement>('[data-beat]')].map(node => ({
      node, top: topOf(node), height: node.offsetHeight, kind: node.dataset.beat || 'text', last: -1,
    }));
    return true;
  }

  // Where a strand's tip is for a given point in the story: position, distance drawn, and sideways lean.
  function locate(strand: Strand, base: number) {
    let low = 0;
    let high = strand.base.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (strand.base[middle] <= base) low = middle; else high = middle;
    }
    const t = clamp((base - strand.base[low]) / (strand.base[high] - strand.base[low] || 1));
    const between = (list: number[]) => list[low] + (list[high] - list[low]) * t;
    const a = Math.max(0, low - 3);
    const b = Math.min(strand.base.length - 1, high + 3);
    const dx = strand.xs[b] - strand.xs[a];
    return { x: between(strand.xs), y: between(strand.ys), length: between(strand.lengths), lean: dx / (Math.hypot(dx, strand.ys[b] - strand.ys[a]) || 1) };
  }

  const tones = [[74, 109, 130], [184, 146, 79]];
  const rose = [194, 71, 93];
  const tone = (index: number, base: number) => {
    const t = smooth((base - warmFrom) / (end - warmFrom || 1));
    return `rgb(${tones[index].map((value, i) => Math.round(value + (rose[i] - value) * t)).join(' ')})`;
  };

  function paint(viewport: number) {
    const tip = Math.max(start, Math.min(end, scan));
    const joined = scan >= end - 1;
    strands.forEach((strand, i) => {
      const { x, y, length, lean } = locate(strand, tip);
      paths[i].style.strokeDashoffset = String(strand.total - (joined ? strand.total : length));
      // Sway with the curve, then stand upright to become one note.
      const tilt = lean * 17 * (1 - smooth((tip - end) / (section.clientWidth * .12) + 1));
      riders[i].style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`;
      riders[i].style.color = tone(i, tip);
      riders[i].style.opacity = String(clamp((scan - start + 30) / 60));
    });
    section.classList.toggle('joined', joined);

    for (const beat of beats) {
      const { node, top, height, kind } = beat;
      const passed = (scan - top) / viewport;
      // Skip anything already settled or still well below the moving point.
      const key = settling(kind, passed, height / viewport);
      if (key === beat.last) continue;
      beat.last = key;
      if (kind === 'text') {
        settleText(node, passed);
        continue;
      }
      settlePrint(node, passed, height / viewport);
      const images = node.querySelectorAll<HTMLElement>('[data-image]');
      if (images[1]) {
        const melt = smooth((passed - height / viewport - .02) / .2);
        images[1].style.opacity = String(melt);
        images[1].style.transform = `scale(${1.1 - .1 * melt})`;
      }
    }
  }

  function step(now: number) {
    frame = 0;
    if (!strands.length) return;
    const viewport = window.innerHeight;
    const target = viewport * LINE - section.getBoundingClientRect().top;
    const elapsed = Math.min(64, now - before || 16);
    before = now;
    scan = follow(scan, target, elapsed, viewport);
    paint(viewport);
    if (scan !== target) frame = requestAnimationFrame(step);
  }
  const wake = () => {
    if (frame) return;
    before = 0;
    frame = requestAnimationFrame(step);
  };

  const still = () => {
    section.classList.remove('live');
    if (!measure()) return;
    paths.forEach(path => { path.style.strokeDashoffset = '0'; });
    riders.forEach((rider, i) => {
      rider.style.transform = `translate3d(${strands[i].xs.at(-1)}px, ${end}px, 0)`;
      rider.style.color = tone(i, end);
      rider.style.opacity = '1';
    });
    section.classList.add('joined');
    for (const { node } of beats) {
      node.removeAttribute('style');
      node.querySelectorAll('[data-image]').forEach(image => image.removeAttribute('style'));
    }
  };

  let near = false;
  const apply = () => {
    if (reduced.matches) return still();
    section.classList.add('live');
    if (!measure()) return;
    if (near) wake();
    else paint(window.innerHeight);
  };

  new ResizeObserver(apply).observe(section);
  reduced.addEventListener('change', apply);
  addEventListener('scroll', () => { if (near && !reduced.matches) wake(); }, { passive: true });
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    if (near && !reduced.matches) wake();
  }, { rootMargin: '30% 0px' }).observe(section);
}

export {};
