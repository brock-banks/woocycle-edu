// ============================================================
// Resources pages: motion. Loads after app.js.
//
// One idea: watercolour. The sandy path is brushed on just ahead of
// the reader, and colour soaks into each card, arch and panel as it
// comes into view. The painting itself is in resources.css.
//
// This script adds the "not painted yet" state, so without it (or
// with reduced motion) the pages are simply finished.
// ============================================================
(() => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Life-stage menu: marks the stage in view ----------
  const row = document.querySelector('.rs-jump-row');
  if (row) {
    const links = [...row.querySelectorAll('a')];
    const pill = document.createElement('span');
    pill.className = 'rs-jump-pill';
    pill.setAttribute('aria-hidden', 'true');
    row.prepend(pill);
    row.classList.add('has-pill');

    const placePill = () => {
      const a = row.querySelector('a[aria-current]');
      if (!a) return;
      const first = !pill.classList.contains('on');
      if (first) pill.style.transition = 'none';      // appear in place, slide afterwards
      pill.style.width = '0';                          // measure the row without the strip itself
      const wide = row.scrollWidth;
      pill.style.width = wide + 'px';
      pill.style.clipPath = `inset(0 ${wide - a.offsetLeft - a.offsetWidth}px 0 ${a.offsetLeft}px round 22px)`;
      if (first) { void pill.offsetWidth; pill.style.transition = ''; pill.classList.add('on'); }
    };
    const spy = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => {
        const on = a.hash === '#' + e.target.id;
        on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
        if (on) row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2 });
      });
      placePill();
    }), { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('.rs-stage').forEach(s => spy.observe(s));
    new ResizeObserver(placePill).observe(row);
  }

  if (calm) return;

  let wake = () => {};                                // set below, once there is a path

  // ---------- Colour soaks in as things come into view ----------
  const soak = new IntersectionObserver(entries => {
    let turn = 0;
    entries.filter(e => e.isIntersecting).forEach(e => {
      const el = e.target;
      el.style.setProperty('--turn', turn++);         // neighbours follow one another
      el.classList.add('rs-wet');
      soak.unobserve(el);
      setTimeout(() => { el.classList.add('rs-set'); wake(); }, 900);
      setTimeout(() => el.classList.remove('rs-dry', 'rs-wet'), 2400 + turn * 140);
    });
  }, { threshold: 0.2 });
  document.querySelectorAll('.rs-card, .rs-stages .rs-arch, .rs-stage .rs-arch, .rs-story, .rs-bubbles li').forEach(el => {
    el.classList.add('rs-dry');
    soak.observe(el);
  });

  // ---------- The path is brushed on just ahead of the reader ----------
  const trails = [...document.querySelectorAll('.rs-trail-path path, .rs-stage-path path')]
    .map(el => ({ el, steps: null, length: 0, shown: 0, from: el.closest('.rs-stage')?.querySelector('.rs-arch') }));
  if (!trails.length) return;

  // The stroke keeps its width while the drawing stretches, so its dashes are
  // measured in screen pixels. Walk the path to get its real length, and note
  // how far down the page each step is.
  const measure = t => {
    const box = t.el.ownerSVGElement.getBoundingClientRect();
    const view = t.el.ownerSVGElement.viewBox.baseVal;
    t.steps = null;
    if (!box.width || !box.height) return;            // hidden on small screens
    const sx = box.width / view.width, sy = box.height / view.height;
    const total = t.el.getTotalLength(), n = 120;
    const steps = [];
    let length = 0, px, py;
    for (let i = 0; i <= n; i++) {
      const p = t.el.getPointAtLength(total * i / n);
      const x = p.x * sx, y = p.y * sy;
      if (i) length += Math.hypot(x - px, y - py);
      steps.push([box.top + window.scrollY + y, length]);
      px = x; py = y;
    }
    t.steps = steps;
    t.length = length;
    t.el.style.strokeDasharray = `${length} ${length + 200}`;
    paint(t);
  };
  // the extra pixel keeps the round end from showing before the path starts
  const paint = t => { t.el.style.strokeDashoffset = t.length * (1 - t.shown) + (t.shown ? 0 : 1); };

  let running = false, last = 0;
  const frame = now => {
    const ease = 1 - Math.exp(-(Math.min(now - last, 50)) / 190);
    last = now;
    const line = window.scrollY + window.innerHeight * 0.8;
    let moving = false;
    trails.forEach(t => {
      if (!t.steps) return;
      // a path sets off from behind its arch, so the arch has to be there first
      if (t.from && !t.from.classList.contains('rs-set')) return;
      let reach = 0;
      for (const [y, len] of t.steps) { if (y > line) break; reach = len; }
      const goal = reach / t.length;
      if (goal <= t.shown) return;                    // never rubs itself out
      t.shown = goal - t.shown < 0.002 ? goal : t.shown + (goal - t.shown) * ease;
      paint(t);
      if (t.shown < goal) moving = true;
    });
    running = moving;
    if (moving) requestAnimationFrame(frame);
  };
  wake = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  trails.forEach(measure);
  // let the opening picture arrive first, then the path sets off from it
  // (or straight away for someone who is already scrolling)
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    window.addEventListener('scroll', wake, { passive: true });
    new ResizeObserver(() => { trails.forEach(measure); wake(); }).observe(document.body);
    wake();
  };
  setTimeout(start, 1300);
  window.addEventListener('scroll', start, { passive: true, once: true });
})();
