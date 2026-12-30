(() => {
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  document.body.append(progress);
  const links = Array.from(document.querySelectorAll('.case-toc a'));
  const targets = links.map(link => document.querySelector(link.hash));
  let active, scheduled = false;
  function update() {
    scheduled = false;
    const range = document.documentElement.scrollHeight - innerHeight;
    const fraction = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
    let index = targets.length - 1;
    if (fraction < .999) {
      while (index >= 0 && targets[index].getBoundingClientRect().top > innerHeight * .3) index--;
    }
    progress.style.transform = `scaleX(${fraction})`;
    if (active !== links[index]) {
      active?.removeAttribute('aria-current');
      active = links[index];
      active?.setAttribute('aria-current', 'location');
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  schedule();

  // Without dialog support, links still open the full-size file.
  const viewer = document.createElement('dialog');
  if (!viewer.showModal) return;
  viewer.className = 'viewer';
  viewer.innerHTML = `<header><button type="button" aria-pressed="false">Zoom in</button>
    <button type="button" autofocus>Close ×</button></header>
    <div class="viewer-stage" tabindex="0" role="region" aria-label="Media viewport"><img alt=""></div>`;
  document.body.append(viewer);
  const [zoom, close] = viewer.querySelectorAll('button');
  const stage = viewer.querySelector('.viewer-stage');
  const image = viewer.querySelector('img');
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.setAttribute('aria-label', 'Silent screen tour');
  video.setAttribute('aria-describedby', 'tour-description');
  viewer.addEventListener('close', () => {
    if (video.isConnected) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
    }
  });
  function setZoom(enlarged) {
    stage.classList.toggle('zoomed', enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Fit to screen' : 'Zoom in';
    stage.scrollTo(0, 0);
  }
  function toggleZoom() { setZoom(!stage.classList.contains('zoomed')); }
  zoom.addEventListener('click', toggleZoom);
  image.addEventListener('click', toggleZoom);
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  document.querySelectorAll('.case-fig a, .demo').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const tour = link.classList.contains('demo');
      viewer.setAttribute('aria-label', tour ? 'Product walkthrough' : 'Enlarged project image');
      zoom.hidden = image.hidden = tour;
      setZoom(false);
      if (tour) {
        video.src = link.href;
        stage.append(video);
      } else {
        image.src = link.href;
        image.alt = link.querySelector('img').alt;
      }
      viewer.showModal();
      if (tour) video.play().catch(error => {
        if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') throw error;
      });
    });
  });
})();
