// ============================================================
// The Woo Cycle: shared behaviour. Motion is all in the stylesheets.
// ============================================================

// ---------- Header: a rule under it once the page has moved ----------
const header = document.getElementById('site-header');
if (header) {
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ---------- Colour soaks into buttons and cards from where they are touched ----------
document.querySelectorAll('.btn, .nav-cta, .card-link, .support-links a, .faq-cta, .rs-card').forEach(el => {
  const spot = e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--x', e.clientX - r.left + 'px');
    el.style.setProperty('--y', e.clientY - r.top + 'px');
  };
  el.addEventListener('pointerenter', spot);
  el.addEventListener('pointerleave', spot);
});

// iPhones only show a pressed state on pages that listen for touches
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------- Mobile menu ----------
const menuBtn = document.getElementById('menuBtn');
const nav = document.getElementById('nav');
if (menuBtn && nav) {
  const setOpen = open => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  };
  menuBtn.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); menuBtn.focus(); }
  });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !e.target.closest('.nav')) setOpen(false);
  });
}

// ---------- Newsletter forms ----------
// Saved by signup.php. The thank-you only shows once the server confirms it.
document.querySelectorAll('form[data-signup]').forEach(form => {
  // The span is an empty role="status" region; writing into it is what makes
  // screen readers announce the result.
  const status = form.parentElement.querySelector('.signup-thanks');
  const button = form.querySelector('button[type="submit"]');
  const say = (text, isError) => {
    if (!status) return;
    status.classList.toggle('is-error', isError);
    status.textContent = text;
  };
  let sending = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    sending = true;
    button.setAttribute('aria-disabled', 'true');
    say('', false);
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form))
      });
      const reply = await res.json();
      if (reply.ok) form.reset();
      say(reply.ok ? status?.dataset.msg || '' : reply.message, !reply.ok);
    } catch (err) {
      say('Sorry, we couldn’t save your email. Please check your connection and try again.', true);
    }
    sending = false;
    button.removeAttribute('aria-disabled');
  });
});

// ---------- Cookie consent (UK PECR / ICO) ----------
// Nothing non-essential loads until there is a recorded "yes". Storing the
// choice itself is strictly necessary, so it needs no consent of its own.
const COOKIE_KEY = 'woo_cookie_consent';

const consentGet = () => {
  try { return localStorage.getItem(COOKIE_KEY); } catch (e) { return null; }
};
const consentSet = value => {
  try { localStorage.setItem(COOKIE_KEY, value); } catch (e) { /* private mode */ }
};

// Swap a blocked embed's data-src in. `remember` is false for the per-embed
// "load just this once" button, which must not change the site-wide choice.
function loadEmbeds() {
  document.querySelectorAll('[data-embed-gate]').forEach(gate => {
    const frame = gate.querySelector('iframe[data-src]');
    if (!frame || frame.src) return;
    frame.src = frame.dataset.src;
    frame.hidden = false;
    const notice = gate.querySelector('.embed-notice');
    if (notice) notice.remove();
  });
}

function blockEmbeds() {
  document.querySelectorAll('[data-embed-gate]').forEach(gate => {
    if (gate.querySelector('.embed-notice')) return;
    const frame = gate.querySelector('iframe[data-src]');
    if (!frame) return;
    const notice = document.createElement('div');
    notice.className = 'embed-notice';
    notice.innerHTML =
      '<p class="embed-notice-title">' + (gate.dataset.title || 'This content is blocked') + '</p>' +
      '<p class="embed-notice-body">' + (gate.dataset.body || '') + '</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.textContent = gate.dataset.btn || 'Load this content';
    btn.addEventListener('click', () => {
      frame.src = frame.dataset.src;
      frame.hidden = false;
      notice.remove();
    });
    notice.appendChild(btn);
    gate.appendChild(notice);
  });
}

const cookieBar = document.getElementById('cookieBar');
const decided = consentGet();

if (decided === 'all') loadEmbeds(); else blockEmbeds();

if (cookieBar) {
  const closeBar = () => { cookieBar.hidden = true; };
  const openBar = () => { cookieBar.hidden = false; };

  if (!decided) openBar();

  cookieBar.querySelector('[data-cookie-accept]').addEventListener('click', () => {
    consentSet('all'); loadEmbeds(); closeBar();
  });
  cookieBar.querySelector('[data-cookie-reject]').addEventListener('click', () => {
    consentSet('essential'); closeBar();
  });

  // "Cookie settings" in the footer and inside the cookie policy
  document.querySelectorAll('[data-cookie-reopen]').forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); openBar(); });
  });
}

// ---------- FAQ filter ----------
// The input is built here rather than in the template so it never appears for
// someone without JS, where it could not do anything.
const faqSearchSlot = document.querySelector('[data-faq-search]');
if (faqSearchSlot) {
  const items = [...document.querySelectorAll('[data-faq-item]')];
  const groups = [...document.querySelectorAll('[data-faq-group]')];
  const empty = document.querySelector('[data-faq-empty]');
  const jump = document.querySelector('.faq-jump');

  const input = document.createElement('input');
  input.type = 'search';
  input.className = 'faq-search-input';
  input.placeholder = faqSearchSlot.dataset.label || 'Search the questions';
  input.setAttribute('aria-label', input.placeholder);
  faqSearchSlot.appendChild(input);
  faqSearchSlot.hidden = false;

  // Text is set with curly apostrophes and people type straight ones, so both
  // sides are compared with straight ones.
  const plain = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ');

  // cache the searchable text once
  items.forEach(it => { it.dataset.text = plain(it.textContent); });

  input.addEventListener('input', () => {
    const q = plain(input.value.trim());
    if (!q) {
      items.forEach(it => { it.hidden = false; it.open = false; });
      groups.forEach(g => { g.hidden = false; });
      if (empty) empty.hidden = true;
      if (jump) jump.hidden = false;
      return;
    }
    let hits = 0;
    items.forEach(it => {
      const match = it.dataset.text.includes(q);
      it.hidden = !match;
      it.open = match;              // open matches so the answer is visible
      if (match) hits++;
    });
    // hide a topic heading when none of its questions matched
    groups.forEach(g => {
      g.hidden = ![...g.querySelectorAll('[data-faq-item]')].some(it => !it.hidden);
    });
    if (empty) empty.hidden = hits > 0;
    if (jump) jump.hidden = true;
  });
}

// ---------- Amazon country picker modal ----------
const amazonModal = document.getElementById('amazonModal');
if (amazonModal) {
  const dialog = amazonModal.querySelector('.amazon-modal');
  const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';
  let lastFocused = null;

  // One picker, two jobs: ordering, or (data-amazon="review") leaving a review,
  // which goes to the reviews part of the same book page.
  const texts = [...dialog.querySelectorAll('[data-review]')].map(el => [el, el.textContent]);
  const stores = [...dialog.querySelectorAll('.amazon-stores a')];

  const openModal = review => {
    texts.forEach(([el, order]) => { el.textContent = review ? el.dataset.review : order; });
    stores.forEach(a => { a.hash = review ? 'customerReviews' : ''; });
    lastFocused = document.activeElement;
    amazonModal.classList.add('open');
    (dialog.querySelector(FOCUSABLE) || dialog).focus();
  };
  const closeModal = () => {
    if (!amazonModal.classList.contains('open')) return;
    // Blur first: hiding the dialog while focus is still inside it would strand
    // the caret on a display:none element.
    if (dialog.contains(document.activeElement)) document.activeElement.blur();
    amazonModal.classList.remove('open');
    if (lastFocused && lastFocused.isConnected) lastFocused.focus();
  };

  document.querySelectorAll('[data-amazon]').forEach(trigger => {
    trigger.addEventListener('click', e => { e.preventDefault(); openModal(trigger.dataset.amazon === 'review'); });
  });
  amazonModal.addEventListener('click', e => {
    if (e.target === amazonModal || e.target.closest('.amazon-modal-close')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (!amazonModal.classList.contains('open')) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key !== 'Tab') return;
    // keep Tab inside the dialog while it is open
    const items = [...dialog.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
