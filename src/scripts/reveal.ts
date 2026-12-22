const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -24px 0px' });

  const start = () => {
    targets.forEach(target => observer.observe(target));
  };
  const cover = document.querySelector('[data-cover]');
  if (cover && !cover.classList.contains('opening')) {
    document.addEventListener('invitation:open', start, { once: true });
  } else {
    start();
  }
}

export {};
