(() => {
  'use strict';
  const mark = document.querySelector('.signal-o2');
  const canvas = mark?.querySelector('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const width = canvas.width, height = canvas.height, cols = 8, frames = 43, ms = 40;
  if (!ctx || !('IntersectionObserver' in window)) return;
  let atlas, inView = false, ready = false, started = false, raf = 0;
  let entered = false, finished = false;
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio >= .55;
    if (inView && entered) play();
  }, {threshold:[0,.55]});
  observer.observe(mark);
  function finish() {
    finished = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    mark.dataset.writeState = 'done';
  }
  function load() {
    if (atlas || finished || reduced.matches || document.documentElement.hasAttribute('data-less-effects')) return;
    atlas = new Image();
    atlas.onload = () => {
      if (atlas.naturalWidth !== width * cols || atlas.naturalHeight < height * Math.ceil(frames / cols)) {
        finish();
        return;
      }
      ready = true;
      play();
    };
    atlas.onerror = finish;
    atlas.src = './identity/o2-strokes-atlas.webp?v=22';
  }
  function draw(index) {
    const x = (index % cols) * width, y = Math.floor(index / cols) * height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(atlas, x, y, width, height, 0, 0, width, height);
    mark.dataset.writeFrame = String(index);
  }
  function play() {
    if (!inView || finished || started || document.hidden || reduced.matches || document.documentElement.hasAttribute('data-less-effects')) return;
    if (!ready) { load(); return; }
    started = true;
    const start = performance.now();
    let last = 0;
    draw(0);
    mark.dataset.writeState = 'playing';
    const tick = now => {
      const index = Math.max(0,Math.floor((now - start) / ms));
      if (index >= frames || !inView || document.hidden || reduced.matches) {
        finish();
        return;
      }
      if (index !== last) { draw(index); last = index; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  entered = true;
  // Eager only in normal motion to have the sheet ready before the user reaches the mark.
  load();
  document.addEventListener('visibilitychange', play);
  document.addEventListener('kekey-effects-change',()=>{if(document.documentElement.hasAttribute('data-less-effects')&&started)finish();else play();});
  reduced.addEventListener('change', () => {
    if (reduced.matches && started) finish();
    if (!reduced.matches) play();
  });
})();
