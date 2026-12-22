import { say } from './guest';

const section = document.querySelector<HTMLElement>('[data-album]');
if (section) setupAlbum(section);

function setupAlbum(section: HTMLElement) {
  const deck = section.querySelector<HTMLElement>('[data-deck]')!;
  const prints = [...deck.querySelectorAll<HTMLElement>('[data-print]')];
  const turn = deck.querySelector<HTMLButtonElement>('[data-turn]')!;
  const expand = deck.querySelector<HTMLButtonElement>('[data-expand]')!;
  const magnify = section.querySelector<HTMLButtonElement>('[data-magnify]')!;
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lightbox = section.querySelector<HTMLDialogElement>('[data-lightbox]')!;
  const lightboxImg = section.querySelector<HTMLImageElement>('[data-lightbox-img]')!;
  const lightboxCaption = section.querySelector<HTMLElement>('[data-lightbox-caption]')!;
  const total = prints.length;
  let current = 0;

  const render = () => {
    prints.forEach((print, index) => {
      const depth = (index - current + total) % total;
      print.style.setProperty('--i', String(depth));
      print.style.setProperty('--o', depth > 3 ? '0' : '1');
      print.setAttribute('aria-hidden', depth === 0 ? 'false' : 'true');

    });
    turn.setAttribute('aria-label', say(prints[current].dataset.caption ?? 'Ảnh cưới') + '. Lật sang ảnh tiếp theo');
  };

  const go = (index: number) => {
    current = (index + total) % total;
    render();
  };

  let outgoing: Animation | undefined;
  function flip(direction = -1) {
    outgoing?.cancel();
    const print = prints[current];
    const start = getComputedStyle(print).transform;
    print.style.removeProperty('--dx');
    print.style.removeProperty('--dr');
    go(current + 1);
    if (!reduced.matches) {
      outgoing = print.animate([
        { transform: start, opacity: 1, zIndex: 24 },
        { transform: `perspective(800px) translateX(${direction * 76}%) rotate(${direction * 11}deg) rotateY(${direction * 12}deg)`, opacity: 0, zIndex: 24 },
      ], { duration: 380, easing: 'cubic-bezier(.32,.05,.4,1)' });
    }
  }

  let startX: number | null = null;
  let suppressClick = false;
  turn.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    startX = event.clientX;
    turn.setPointerCapture(event.pointerId);
  });
  turn.addEventListener('pointermove', event => {
    if (startX === null || !event.isPrimary) return;
    const delta = event.clientX - startX;
    prints[current].style.setProperty('--dx', `${delta}px`);
    prints[current].style.setProperty('--dr', `${delta / 22}deg`);
  });
  const endDrag = (event: PointerEvent) => {
    if (startX === null || !event.isPrimary) return;
    const delta = event.clientX - startX;
    startX = null;
    suppressClick = event.type === 'pointercancel' || Math.abs(delta) > 8;
    if (event.type === 'pointerup' && Math.abs(delta) > 50) flip(Math.sign(delta));
    else {
      prints[current].style.removeProperty('--dx');
      prints[current].style.removeProperty('--dr');
    }
  };
  turn.addEventListener('pointerup', endDrag);
  turn.addEventListener('pointercancel', endDrag);
  turn.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) flip();
    suppressClick = false;
  });
  turn.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') flip();
    if (event.key === 'ArrowLeft') { outgoing?.cancel(); go(current - 1); }
  });

  function setZoom(zoom: boolean) {
    magnify.setAttribute('aria-pressed', String(zoom));
    magnify.setAttribute('aria-label', zoom ? 'Thu nhỏ ảnh' : 'Phóng to ảnh');
    // Start at the centre of the photograph, then allow native scrolling to pan.
    stage.scrollTo(zoom ? (stage.scrollWidth - stage.clientWidth) / 2 : 0,
      zoom ? (stage.scrollHeight - stage.clientHeight) / 2 : 0);
  }
  magnify.addEventListener('click', () => setZoom(magnify.getAttribute('aria-pressed') !== 'true'));
  // ——— Lightbox ———
  const show = () => {
    setZoom(false);
    const print = prints[current];
    lightboxImg.src = print.dataset.full ?? '';
    lightboxImg.alt = print.querySelector('img')?.alt ?? '';
    lightboxCaption.textContent = say(print.dataset.caption ?? '');
  };
  expand.addEventListener('click', () => {
    show();
    document.documentElement.classList.add('is-locked');
    lightbox.showModal();
  });
  lightbox.addEventListener('close', () => {
    document.documentElement.classList.remove('is-locked');
    expand.focus({ preventScroll: true });
  });
  section.querySelector('[data-lightbox-close]')!.addEventListener('click', () => lightbox.close());
  section.querySelector('[data-lightbox-next]')!.addEventListener('click', () => { go(current + 1); show(); });
  section.querySelector('[data-lightbox-prev]')!.addEventListener('click', () => { go(current - 1); show(); });
  lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { go(current + 1); show(); }
    if (event.key === 'ArrowLeft') { go(current - 1); show(); }
  });
  let swipeX: number | null = null;
  lightbox.addEventListener('touchstart', (event) => { swipeX = event.touches.length === 1 && magnify.getAttribute('aria-pressed') === 'false' ? event.touches[0].clientX : null; }, { passive: true });
  lightbox.addEventListener('touchend', (event) => {
    if (swipeX === null) return;
    const delta = event.changedTouches[0].clientX - swipeX;
    if (Math.abs(delta) > 50) { go(current + (delta < 0 ? 1 : -1)); show(); }
    swipeX = null;
  });

  render();
}

export {};
