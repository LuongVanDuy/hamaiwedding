// The one way things move on this invitation. Every section takes its cue from the same line, a little
// below the middle of the screen, which trails the reader's scrolling; what it passes settles into place.
export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };

/** Where the line stands, as a share of the screen's height. */
export const LINE = .72;

/** The line follows `target` softly. After a jump it catches up from nearby instead of replaying everything. */
export function follow(at: number, target: number, elapsed: number, viewport: number) {
  const distance = target - at;
  if (!Number.isFinite(distance) || Math.abs(distance) > viewport * 1.4) at = target - Math.sign(distance || 1) * viewport * .5;
  at += (target - at) * (1 - Math.exp(-elapsed / 105));
  return Math.abs(target - at) < .4 ? target : at;
}

/** `passed` and `height` are shares of the screen's height. Returns a value that no longer changes once settled. */
export const settling = (kind: string, passed: number, height: number) => Math.max(-.02, Math.min(kind === 'text' ? .2 : height + .5, passed));

export function settleText(node: HTMLElement, passed: number) {
  const shown = smooth(passed / .17);
  node.style.opacity = shown === 1 ? '' : String(.1 + .9 * shown);
  node.style.transform = shown === 1 ? '' : `translate3d(0, ${(1 - shown) * 18}px, 0)`;
}

/** Photographs and cards rise further, straighten from `data-lean` to `data-rest`, and step back a little. */
export function settlePrint(node: HTMLElement, passed: number, height: number) {
  // A card is taller than a photograph and full of words, so its paper is there before they are.
  const shown = smooth(passed / Math.min(node.dataset.beat === 'card' ? .16 : .34, height));
  const turn = (1 - shown) * (Number(node.dataset.lean) || 0) + (Number(node.dataset.rest) || 0);
  node.style.opacity = shown === 1 ? '' : String(shown);
  node.style.transform = shown === 1 && !turn ? '' : `translate3d(0, ${(1 - shown) * 34}px, 0) rotate(${turn}deg)`;
  const image = node.querySelector<HTMLElement>('[data-image]');
  if (image) image.style.transform = `scale(${1.17 - .17 * smooth(passed / (height + .3))})`;
}
