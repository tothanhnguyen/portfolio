(() => {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const items = document.querySelectorAll('[data-reveal]');
  if (items.length && !reduced.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
    document.querySelectorAll('[data-reveal-group]').forEach(group => {
      Array.from(group.children).forEach((row, i) => row.style.setProperty('--i', i));
    });
    items.forEach(item => observer.observe(item));
    document.documentElement.classList.add('reveal-ready');
    reduced.addEventListener('change', () => {
      observer.disconnect();
      document.documentElement.classList.remove('reveal-ready');
    }, { once: true });
  }

  const index = document.querySelector('.work-index');
  if (index) {
    const links = Array.from(index.querySelectorAll('a'));
    const projects = links.map(link => document.getElementById(link.hash.slice(1)));
    const mobile = matchMedia('(max-width: 900px)');
    let current;
    function syncIndex() {
      if (mobile.matches) return;
      const line = Math.min(innerHeight * .4, 320);
      let i = 0;
      while (i + 1 < projects.length && projects[i + 1].getBoundingClientRect().top <= line) i++;
      if (links[i] === current) return;
      current?.removeAttribute('aria-current');
      current = links[i];
      current.setAttribute('aria-current', 'location');
    }
    syncIndex();
    window.addEventListener('scroll', syncIndex, { passive: true });
    window.addEventListener('resize', syncIndex);
  }

  const copy = document.querySelector('.copy-email');
  if (copy) {
    const address = document.querySelector('.contact-primary');
    const status = document.querySelector('.copy-status');
    let resetStatus;
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      clearTimeout(resetStatus);
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(address.textContent);
          status.textContent = 'Email copied';
          resetStatus = setTimeout(() => { status.textContent = ''; }, 2400);
          return;
        } catch (error) {
          if (error.name !== 'NotAllowedError' && error.name !== 'SecurityError') throw error;
        }
      }
      // Insecure context or clipboard permission denied: leave the address ready to copy.
      window.getSelection().selectAllChildren(address);
      status.textContent = 'Select Copy to finish';
    });
  }

  const stage = document.querySelector('.stage');
  if (!stage) return;
  const motion = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)');
  let frame;
  function reset() {
    cancelAnimationFrame(frame);
    frame = null;
    for (const name of ['--x', '--y', '--text-x', '--text-y']) stage.style.removeProperty(name);
  }
  function move(event) {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const x = event.clientX / innerWidth - .5;
      const y = event.clientY / innerHeight - .5;
      stage.style.setProperty('--x', `${x * 12}px`);
      stage.style.setProperty('--y', `${y * 6}px`);
      stage.style.setProperty('--text-x', `${-x * 24}px`);
      stage.style.setProperty('--text-y', `${-y * 12}px`);
    });
  }
  function syncMotion() {
    if (motion.matches) stage.addEventListener('pointermove', move);
    else {
      stage.removeEventListener('pointermove', move);
      reset();
    }
  }
  syncMotion();
  motion.addEventListener('change', syncMotion);
  stage.addEventListener('pointerleave', reset);
})();
