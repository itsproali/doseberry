/**
 * Site-wide motion: scroll reveals, the cursor spotlight on cards, the header's scrolled state
 * and the current page in the nav. Everything degrades to a static page without JavaScript.
 */
export function initSite(): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal elements marked data-reveal as they scroll in. Children of [data-stagger] get a
  // growing delay.
  for (const group of document.querySelectorAll<HTMLElement>('[data-stagger]')) {
    [...group.children].forEach((child, i) => {
      if (child instanceof HTMLElement) {
        child.dataset.reveal = '';
        child.style.setProperty('--i', String(i));
      }
    });
  }
  const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (reduced || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    targets.forEach((el) => io.observe(el));
  }

  // Spotlight that follows the pointer across cards.
  document.addEventListener(
    'pointermove',
    (event) => {
      const card = (event.target as Element | null)?.closest<HTMLElement>('.card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    },
    { passive: true },
  );

  // Gentle 3D tilt on elements marked data-tilt (desktop pointers only).
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-tilt]')) {
      el.addEventListener('pointermove', (event) => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `perspective(1200px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    }
  }

  // Header gets more solid once the page scrolls.
  const header = document.querySelector<HTMLElement>('.site-header');
  const onScroll = () => header?.toggleAttribute('data-scrolled', window.scrollY > 12);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mark the current section in the nav.
  const path = location.pathname.replace(/\.html$/, '');
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.site-header nav a:not(.btn)')) {
    const href = link.getAttribute('href') ?? '';
    if (href !== '/' && !href.startsWith('/#') && path.startsWith(href)) {
      link.setAttribute('aria-current', 'page');
    }
  }
}
