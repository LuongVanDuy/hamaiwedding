// Five parallel lines through a list of points. Units are 1% of the column width.
export function staff(knots: number[][], gap = 1.25) {
  const at = (t: number) => {
    const i = Math.min(Math.floor(t), knots.length - 2);
    const u = t - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => knots[Math.max(0, Math.min(knots.length - 1, i + k))]);
    const mix = (k: number) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
    return [mix(0), mix(1)];
  };
  // A point on the curve, moved sideways so the five lines stay evenly spaced around bends.
  const beside = (t: number, line: number) => {
    const [x, y] = at(t);
    const [x0, y0] = at(Math.max(0, t - .02));
    const [x1, y1] = at(Math.min(knots.length - 1, t + .02));
    const length = Math.hypot(x1 - x0, y1 - y0);
    return [x - (y1 - y0) / length * line * gap, y + (x1 - x0) / length * line * gap];
  };
  const lines = [-2, -1, 0, 1, 2].map(line => {
    const steps = (knots.length - 1) * 12;
    return 'M' + Array.from({ length: steps + 1 }, (_, i) => beside(i / 12, line).map(n => n.toFixed(2)).join(' ')).join('L');
  });
  return { at, beside, lines };
}
