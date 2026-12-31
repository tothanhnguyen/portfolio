(() => {
  const opaque = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', 0);
  svg.setAttribute('height', 0);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  const defs = svg.appendChild(document.createElementNS(ns, 'defs'));
  document.body.prepend(svg);

  // Encode the inward normal of the capsule in red/green. The middle stays neutral.
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  function lens(width, height) {
    const id = `lens-${width}-${height}`;
    const existing = document.getElementById(id);
    if (existing) return existing;
    canvas.width = width;
    canvas.height = height;
    const radius = height / 2;
    const bevel = Math.min(11, radius * .42);
    ctx.fillStyle = 'rgb(128 128 0)';
    ctx.fillRect(0, 0, width, height);
    const map = ctx.getImageData(0, 0, width, height);
    const cap = Math.ceil(radius);
    for (let y = 0; y < height; y++) {
      const dy = radius - y - .5;
      for (let x = 0; x < width; x++) {
        if (x === cap && Math.abs(dy) < radius - bevel) x = Math.max(x, width - cap);
        const dx = Math.max(0, radius - x - .5) + Math.min(0, width - radius - x - .5);
        const distance = Math.sqrt(dx * dx + dy * dy);
        const depth = (radius - distance) / bevel;
        if (depth >= 1 || depth < 0) continue;
        const bend = 126 * (1 - depth) ** 2 / distance;
        const offset = (y * width + x) * 4;
        map.data[offset] += dx * bend;
        map.data[offset + 1] += dy * bend;
      }
    }
    ctx.putImageData(map, 0, 0);
    const filter = document.createElementNS(ns, 'filter');
    filter.id = id;
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    filter.setAttribute('x', '0');
    filter.setAttribute('y', '0');
    filter.setAttribute('width', '100%');
    filter.setAttribute('height', '100%');
    filter.innerHTML = `<feImage width="100%" height="100%" preserveAspectRatio="none" result="rim"/>
      <feDisplacementMap in="SourceGraphic" in2="rim" xChannelSelector="R" yChannelSelector="G" scale="${bevel * 3}"/>`;
    filter.firstElementChild.setAttribute('href', canvas.toDataURL());
    return defs.appendChild(filter);
  }

  const lenses = new Map();
  const observer = new ResizeObserver(entries => {
    for (const { target, borderBoxSize } of entries) {
      const { inlineSize, blockSize } = borderBoxSize[0];
      if (!blockSize || inlineSize < blockSize) {
        lenses.delete(target);
        target.style.removeProperty('--lens');
        continue;
      }
      const filter = lens(Math.round(inlineSize), Math.round(blockSize));
      lenses.set(target, filter);
      target.style.setProperty('--lens', `url(#${filter.id})`);
    }
    // Share a map across equal sizes; discard old sizes after a resize or font swap.
    const used = new Set(lenses.values());
    for (const filter of Array.from(defs.children)) if (!used.has(filter)) filter.remove();
  });

  const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const cursor = document.createElement('div');
  cursor.className = 'glass-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  function hideCursor() {
    cursor.style.visibility = 'hidden';
  }
  function adaptCursor(event) {
    const control = event.target.closest('a, button, video, .viewer-stage, .site-nav');
    cursor.classList.toggle('over-control', !!control && !event.target.closest('.work-frame'));
  }
  function moveCursor(event) {
    if (event.pointerType !== 'mouse') return hideCursor();
    cursor.style.translate = `${event.clientX}px ${event.clientY}px`;
    cursor.style.visibility = 'visible';
  }
  function syncCursor() {
    hideCursor();
    if (mouse.matches && !opaque.matches) {
      (document.querySelector('dialog[open]') || document.body).append(cursor);
      observer.observe(cursor, { box: 'border-box' });
      window.addEventListener('pointerover', adaptCursor);
      window.addEventListener('pointermove', moveCursor, { passive: true });
      document.documentElement.addEventListener('pointerleave', hideCursor);
      window.addEventListener('blur', hideCursor);
    } else {
      observer.unobserve(cursor);
      lenses.delete(cursor);
      cursor.remove();
      window.removeEventListener('pointerover', adaptCursor);
      window.removeEventListener('pointermove', moveCursor);
      document.documentElement.removeEventListener('pointerleave', hideCursor);
      window.removeEventListener('blur', hideCursor);
    }
  }
  mouse.addEventListener('change', syncCursor);
  document.querySelector('.viewer')?.addEventListener('toggle', syncCursor);

  const nav = document.querySelector('.site-nav');
  const links = [...nav.querySelectorAll('a')];
  // On narrow screens the brand occupies its own row above the navigation.
  const stacked = matchMedia('(max-width: 640px)');
  let navScroll;
  function dockNav() {
    const offset = Math.min(44, Math.max(0, scrollY));
    if (offset === navScroll) return;
    navScroll = offset;
    nav.style.setProperty('--nav-scroll', `${offset}px`);
  }
  function syncDock() {
    if (stacked.matches) {
      dockNav();
      window.addEventListener('scroll', dockNav, { passive: true });
    } else {
      window.removeEventListener('scroll', dockNav);
    }
  }
  stacked.addEventListener('change', syncDock);
  syncDock();

  const drop = document.createElement('span');
  drop.className = 'nav-drop';
  drop.setAttribute('aria-hidden', 'true');
  nav.append(drop);

  let selected = nav.querySelector('[aria-current]');
  let slide;
  function placeDrop() {
    drop.style.width = `${selected.offsetWidth}px`;
    drop.style.transform = `translateX(${selected.offsetLeft}px)`;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function select(link) {
    if (selected === link) return;
    const from = drop.getBoundingClientRect();
    slide?.cancel();
    selected.removeAttribute('aria-current');
    selected = link;
    selected.setAttribute('aria-current', 'location');
    placeDrop();
    if (reduced.matches) return;
    const start = from.left - nav.getBoundingClientRect().left;
    if (Math.abs(start - link.offsetLeft) >= 1) {
      slide = glide(start, from.width, link.offsetLeft, link.offsetWidth);
    }
  }
  placeDrop();
  const sizes = new ResizeObserver(placeDrop);
  for (const link of links) sizes.observe(link, { box: 'border-box' });
  window.addEventListener('pagehide', () => slide?.cancel());

  const anchors = links.filter(link => link.pathname === location.pathname && link.hash);
  if (anchors.length) {
    const sections = anchors.map(link => document.getElementById(link.hash.slice(1)));
    let settling;
    function followScroll() {
      const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const line = Math.min(innerHeight * .4, 320);
      let i = sections.length - 1;
      if (!bottom) {
        while (i > 0 && sections[i].getBoundingClientRect().top > line) i--;
      }
      select(anchors[i]);
    }
    // A smooth jump can cross several sections. Glide straight to the requested tab.
    function waitForScrollEnd() {
      clearTimeout(settling);
      settling = setTimeout(() => {
        settling = null;
        followScroll();
      }, 150);
    }
    function followAnchor() {
      const link = anchors.find(anchor => anchor.hash === location.hash);
      if (link) select(link);
      waitForScrollEnd();
    }
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!anchors.includes(link) || event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      select(link);
      waitForScrollEnd();
    });
    window.addEventListener('hashchange', followAnchor);
    window.addEventListener('scroll', () => {
      if (settling) waitForScrollEnd();
      else followScroll();
    }, { passive: true });
    window.addEventListener('resize', followScroll);
    window.addEventListener('pageshow', followAnchor);
    followAnchor();
  }

  // Move the leading edge first. Vary the lag with distance so long jumps
  // stretch the drop without turning it into a strip across the whole bar.
  function glide(start, startWidth, end, width) {
    const direction = Math.sign(end - start);
    const distance = Math.abs(end - start);
    const lag = Math.min(.21, 38 / distance);
    const ease = t => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
    const frames = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const head = ease(t / (.91 - lag));
      const tail = ease((t - lag) / (.91 - lag));
      const left = start + (end - start) * (direction > 0 ? tail : head);
      const right = start + startWidth + (end + width - start - startWidth) * (direction > 0 ? head : tail);
      const stretch = head - tail;
      const rebound = Math.sin(Math.PI * Math.max(0, (t - .72) / .28)) ** 2;
      const scaleX = (right - left - 5 * rebound) / width;
      const scaleY = 1 - .38 * stretch + .075 * rebound;
      const leading = 22 / scaleX;
      const trailing = (22 + 50 * stretch) / scaleX;
      const [l, r] = direction > 0 ? [trailing, leading] : [leading, trailing];
      frames.push({
        transform: `translateX(${left + 2.5 * rebound}px) scale(${scaleX}, ${scaleY})`,
        borderRadius: `${l}px ${r}px ${r}px ${l}px / 50%`
      });
    }
    return drop.animate(frames, { duration: 680 + Math.min(140, distance * .55) });
  }

  function illuminate(event) {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--light-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--light-y', `${event.clientY - rect.top}px`);
  }
  function sync() {
    observer.disconnect();
    syncCursor();
    if (opaque.matches) {
      nav.removeEventListener('pointerdown', illuminate);
      nav.style.removeProperty('--lens');
      lenses.delete(nav);
      defs.replaceChildren();
    } else {
      observer.observe(nav, { box: 'border-box' });
      nav.addEventListener('pointerdown', illuminate, { passive: true });
    }
  }
  opaque.addEventListener('change', sync);
  sync();
})();
