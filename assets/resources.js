// ============================================================
// Resources pages: the motion that depends on the reader. Loads
// after app.js. What each picture does is in resources.css.
//
// - the life-stage menu follows the stage being read
// - the pond ripples where it is touched
// - the child's drawing is drawn when it comes into view
// - the sandy path is brushed on just ahead of the reader
//
// Without this script, or with reduced motion, the pages are
// simply finished.
// ============================================================
(() => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Life-stage menu: marks the stage in view ----------
  const row = document.querySelector('.rs-jump-row');
  if (row) {
    const links = [...row.querySelectorAll('a')];
    const [past, pill] = ['rs-jump-past', 'rs-jump-pill'].map(name => {
      const strip = document.createElement('span');
      strip.className = name;
      strip.setAttribute('aria-hidden', 'true');
      return strip;
    });
    row.prepend(past, pill);
    row.classList.add('has-pill');

    const placePill = () => {
      const a = row.querySelector('a[aria-current]');
      if (!a) return;
      const first = !pill.classList.contains('on');
      const strips = [past, pill];
      strips.forEach(s => {
        if (first) s.style.transition = 'none';        // appear in place, move afterwards
        s.style.width = '0';                           // measure the row without the strips
      });
      const wide = row.scrollWidth;
      strips.forEach(s => {
        const from = s === past ? links[0] : a;        // the path starts at Baby
        s.style.width = wide + 'px';
        s.style.clipPath = `inset(0 ${wide - a.offsetLeft - a.offsetWidth}px 0 ${from.offsetLeft}px round 22px)`;
      });
      if (first) { void pill.offsetWidth; strips.forEach(s => { s.style.transition = ''; s.classList.add('on'); }); }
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

  // ---------- On a phone the opening picture may be further down: it waits to be seen ----------
  const opening = document.querySelector('.rs-hero > :last-child');
  if (opening && opening.getBoundingClientRect().top > window.innerHeight * 0.6) {
    opening.classList.add('rs-wait');
    new IntersectionObserver((entries, seen) => {
      if (!entries.some(e => e.isIntersecting)) return;
      seen.disconnect();
      opening.classList.remove('rs-wait');
    }, { threshold: 0.55 }).observe(opening);
  }

  // ---------- The pond ripples where it is touched ----------
  const pond = document.querySelector('.rs-pond');
  if (pond) {
    const art = pond.parentElement, water = pond.querySelector('g[mask]');
    const { x: left, y: top, width, height } = pond.querySelector('mask image').getBBox();
    let lastRing = 0;
    const touch = e => {
      const box = pond.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 1400, y = (e.clientY - box.top) / box.height * 1238;
      if (x < left || x > left + width || y < top || y > top + height) return;
      if (e.type === 'pointermove' && e.timeStamp - lastRing < 320) return;
      lastRing = e.timeStamp;
      const spot = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      spot.setAttribute('transform', `translate(${x} ${y})`);
      spot.innerHTML = '<ellipse class="rs-ring touch" rx="150" ry="47"/>';
      spot.addEventListener('animationend', () => spot.remove());
      water.append(spot);
    };
    art.addEventListener('pointermove', touch, { passive: true });
    art.addEventListener('pointerdown', touch, { passive: true });
  }

  // ---------- The child's drawing is drawn ----------
  const drawing = document.querySelector('.rs-drawing');
  if (drawing) {
    drawing.classList.add('is-blank');
    new IntersectionObserver((entries, seen) => {
      if (!entries.some(e => e.isIntersecting)) return;
      seen.disconnect();
      drawing.classList.replace('is-blank', 'is-drawn');
      drawing.addEventListener('animationend', () => {
        if (drawing.getAnimations({ subtree: true }).every(a => a.playState === 'finished')) drawing.classList.remove('is-drawn');
      });
    }, { threshold: 0.6 }).observe(drawing);
  }

  // ---------- The path is brushed on just ahead of the reader ----------
  const trails = [...document.querySelectorAll('.rs-trail-path path, .rs-stage-path path')]
    .map(el => ({ el, steps: null, length: 0, shown: 0 }));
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
  const wake = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };

  trails.forEach(measure);
  window.addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => { trails.forEach(measure); wake(); }).observe(document.body);
  wake();
})();
