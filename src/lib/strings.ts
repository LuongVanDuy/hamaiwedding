// The five gold strings on the cover. They come up from the left edge, gather under the seal
// and leave towards the upper right, so both halves are one curve. Units: 200 is half the cover.
export type Side = 'left' | 'right';
export const STRINGS = [-2, -1, 0, 1, 2];

/** `bend` pushes the middle of a string aside while it is ringing. */
const points = (string: number, bend = 0) => [
  [0, 141 + string * 14], [52, 158 + string * 13 + bend], [74, 98 + string * 8 + bend], [200, 100 + string * 5],
];
const place = (side: Side, [x, y]: number[]) => side === 'left' ? [x, y] : [200 - x, 200 - y];

export function stringPath(side: Side, string: number, bend = 0) {
  const [a, b, c, d] = points(string, bend).map(point => place(side, point).map(n => n.toFixed(2)).join(' '));
  return `M${a}C${b} ${c} ${d}`;
}

/** A place on the staff: `string` may fall between two strings. */
export function onString(side: Side, string: number, t: number) {
  const [a, b, c, d] = points(string);
  const mix = (k: number) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k];
  return place(side, [mix(0), mix(1)]);
}
