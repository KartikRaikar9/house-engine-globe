'use client';

import { useEffect } from 'react';

export default function ScrollAtmosphere() {
  useEffect(() => {
    let ticking = false;

    const updateScrollVars = () => {
      const y = window.scrollY;
      const h = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const ratio = Math.min(Math.max(y / h, 0), 1);

      document.documentElement.style.setProperty('--scroll-y', String(y));
      document.documentElement.style.setProperty('--scroll-ratio', ratio.toFixed(4));
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(updateScrollVars);
        ticking = true;
      }
    };

    updateScrollVars();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return null;
}
