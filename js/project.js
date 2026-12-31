(() => {
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  document.body.append(progress);
  const toc = document.querySelector('.case-toc');
  const name = toc.querySelector('.case-name').textContent;
  const links = Array.from(toc.querySelectorAll('a:not(.case-name)'));
  const targets = links.map(link => document.querySelector(link.hash));
  for (const section of targets) {
    if (section.id === 'preview') continue;
    const back = document.createElement('a');
    back.className = 'contents-link';
    back.href = '#contents';
    back.textContent = `${name} · Contents`;
    section.prepend(back);
  }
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
  viewer.innerHTML = `<header>
      <button type="button" hidden>Zoom in</button>
      <span role="status"></span>
      <button type="button" autofocus>Close ×</button>
    </header>
    <div class="viewer-stage" tabindex="0" role="region" aria-label="Media viewport"></div>
    <p class="viewer-caption" hidden></p>
    <div class="viewer-error" hidden>
      <p role="alert"></p>
      <button type="button">Try again</button>
      <a href="#preview">View screenshots</a>
    </div>`;
  document.body.append(viewer);
  const [zoom, close, retry] = viewer.querySelectorAll('button');
  const stage = viewer.querySelector('.viewer-stage');
  const status = viewer.querySelector('[role="status"]');
  const caption = viewer.querySelector('.viewer-caption');
  const failure = viewer.querySelector('.viewer-error');

  function clearStage() {
    const video = stage.querySelector('video');
    stage.replaceChildren();
    caption.hidden = true;
    caption.textContent = '';
    if (video) {
      video.removeAttribute('src');
      video.load();
    }
    stage.classList.remove('zoomed');
    stage.scrollTo(0, 0);
    zoom.hidden = true;
    zoom.textContent = 'Zoom in';
  }
  function toggleZoom() {
    const enlarged = stage.classList.toggle('zoomed');
    zoom.textContent = enlarged ? 'Fit to screen' : 'Zoom in';
    stage.scrollTo(0, 0);
  }
  zoom.addEventListener('click', toggleZoom);
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => {
    if (!viewer.open) clearStage();
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  failure.querySelector('a').addEventListener('click', () => viewer.close());

  function loadMedia(link) {
    const preview = link.querySelector('img');
    const media = document.createElement(preview ? 'img' : 'video');
    clearStage();
    failure.hidden = true;
    stage.hidden = false;
    status.textContent = 'Loading…';
    stage.append(media);

    // A late event from a dismissed or retried load must not replace the new media.
    function unavailable() {
      if (!stage.contains(media)) return;
      clearStage();
      stage.hidden = true;
      status.textContent = '';
      failure.querySelector('p').textContent = preview ? 'Image unavailable.' : 'Video unavailable.';
      failure.hidden = false;
      retry.focus();
    }
    media.addEventListener('error', unavailable);
    if (preview) {
      media.alt = preview.alt;
      media.addEventListener('load', () => {
        if (!stage.contains(media)) return;
        status.textContent = '';
        zoom.hidden = false;
        if (link.classList.contains('unavailable')) preview.src = link.href;
      });
      media.addEventListener('click', toggleZoom);
      media.src = link.href;
    } else {
      media.controls = true;
      media.playsInline = true;
      media.setAttribute('aria-label', `${name} walkthrough`);
      media.setAttribute('aria-describedby', 'tour-description');
      const track = document.createElement('track');
      track.kind = 'captions';
      track.label = 'English';
      track.srclang = 'en';
      track.src = link.dataset.captions;
      media.append(track);
      // Leave the recording unobstructed inline. Native fullscreen needs its own cues.
      const subtitles = track.track;
      function syncCaption() {
        if (!stage.contains(media)) return;
        caption.hidden = subtitles.mode !== 'hidden';
        caption.textContent = subtitles.activeCues?.[0]?.text ?? '';
      }
      subtitles.addEventListener('cuechange', syncCaption);
      media.textTracks.addEventListener('change', syncCaption);
      media.addEventListener('fullscreenchange', () => {
        subtitles.mode = document.fullscreenElement === media ? 'showing' : 'hidden';
      });
      media.addEventListener('webkitbeginfullscreen', () => { subtitles.mode = 'showing'; });
      media.addEventListener('webkitendfullscreen', () => { subtitles.mode = 'hidden'; });
      subtitles.mode = 'hidden';
      media.addEventListener('loadedmetadata', () => {
        if (stage.contains(media)) status.textContent = '';
      });
      media.src = link.href;
      media.play().catch(error => {
        // Browsers that require another gesture still expose the native play control.
        if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') unavailable();
      });
    }
  }

  let source;
  retry.addEventListener('click', () => {
    close.focus();
    loadMedia(source);
  });
  document.querySelectorAll('.case-fig a, .demo').forEach(link => {
    const preview = link.querySelector('img');
    if (preview) {
      const syncPreview = () => link.classList.toggle('unavailable', !preview.naturalWidth);
      preview.addEventListener('error', syncPreview);
      preview.addEventListener('load', syncPreview);
      if (preview.complete) syncPreview();
    }
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      source = link;
      viewer.setAttribute('aria-label', preview ? 'Enlarged project image' : 'Product walkthrough');
      viewer.showModal();
      loadMedia(link);
    });
  });
})();
