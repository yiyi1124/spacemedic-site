/* SpaceMedic site script, shared by every page. Each block checks
   that its elements exist, so pages only include what they need. */
(() => {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Form delivery (contact form + payload quote) ----------
     Paste your Formspree form address between the quotes, for example
     'https://formspree.io/f/abcdwxyz'. Both forms then send directly.
     Leave it empty to keep opening the visitor's mail app instead. */
  const FORM_ENDPOINT = '';

  const formMode = FORM_ENDPOINT ? 'direct' : 'mail';
  document.querySelectorAll('[data-mode]').forEach(el => { el.hidden = el.dataset.mode !== formMode; });
  // Returns 'sent' when delivered directly, 'mail' when the mail app was opened instead
  window.smSend = async (fields, mailtoHref) => {
    if (FORM_ENDPOINT) {
      try {
        const r = await fetch(FORM_ENDPOINT, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(fields)
        });
        if (r.ok) return 'sent';
      } catch (e) { /* network error: fall back to the mail app */ }
    }
    location.href = mailtoHref;
    return 'mail';
  };
  window.smShowResult = (box, result) => {
    box.querySelectorAll('[data-result]').forEach(el => { el.hidden = el.dataset.result !== result; });
  };

  /* ---------- Language ---------- */
  const langBtns = document.querySelectorAll('.lang button');
  const setLang = (l) => {
    root.lang = l;
    langBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    const t = document.body.dataset;
    document.title = l === 'en' ? (t.titleEn || 'SpaceMedic') : (t.titleKo || '스페이스메딕 SpaceMedic');
    document.querySelectorAll('option[data-ko]').forEach(o => { o.textContent = l === 'en' ? o.dataset.en : o.dataset.ko; });
    try { localStorage.setItem('sm-lang', l); } catch (e) {}
  };
  langBtns.forEach(b => b.addEventListener('click', () => setLang(b.dataset.l)));
  let start = 'ko';
  if (location.hash === '#en') start = 'en';
  else { try { start = localStorage.getItem('sm-lang') || start; } catch (e) {} }
  setLang(start === 'en' ? 'en' : 'ko');

  /* ---------- Hero intro (one orchestrated moment) ---------- */
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-ready')));

  /* ---------- Header: solid after hero top, hide on scroll down ---------- */
  const header = document.getElementById('header');
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle('is-solid', y > 40);
    if (!document.body.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.6);
    document.body.classList.toggle('hdr-hidden', header.classList.contains('is-hidden'));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Drawer ---------- */
  const drawer = document.getElementById('drawer'), burger = document.getElementById('burger');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    document.body.classList.toggle('no-scroll', open);
    burger.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    if (open) { header.classList.remove('is-hidden'); setTimeout(() => document.getElementById('close').focus(), 50); }
    else burger.focus({ preventScroll: true });
  };
  burger.addEventListener('click', () => setMenu(true));
  document.getElementById('close').addEventListener('click', () => setMenu(false));
  document.getElementById('shade').addEventListener('click', () => setMenu(false));
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- Smooth anchor scroll with header offset ---------- */
  document.querySelectorAll('a[href*="#"]').forEach(a => a.addEventListener('click', (e) => {
    if (a.pathname !== location.pathname && !(a.pathname.endsWith('/index.html') && location.pathname.endsWith('/'))) return;
    const id = a.hash; if (id.length < 2) return;
    const el = document.querySelector(id); if (!el) return;
    e.preventDefault();
    const sub = $('.subnav');
    const offset = sub && !el.classList.contains('page-hero') ? sub.offsetHeight + 8 : 0;
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - offset, behavior: reduce ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', id);
  }));
  $('#totop')?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

  /* ---------- Sub-page section tabs: highlight the section in view ---------- */
  const tabs = [...document.querySelectorAll('.subnav a[href^="#"]')];
  if (tabs.length) {
    const pairs = tabs.map(a => [document.querySelector(a.getAttribute('href')), a]).filter(([s]) => s);
    const strip = tabs[0].closest('ul');
    let current = null, pending = false;
    const mark = () => {
      pending = false;
      let hit = null;
      for (const [s, a] of pairs) if (s.getBoundingClientRect().top <= innerHeight * 0.4) hit = a;
      if (hit === current) return;
      tabs.forEach(a => a.removeAttribute('aria-current'));
      current = hit;
      if (hit) {
        hit.setAttribute('aria-current', 'true');
        strip.scrollTo({ left: hit.offsetLeft - strip.clientWidth / 2 + hit.offsetWidth / 2, behavior: 'auto' });
      }
    };
    addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  }

  /* ---------- Reveal: title masks, process line, timeline ---------- */
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) revealEls.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((entries) => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  }

  /* ---------- Count-up figures ---------- */
  const counters = document.querySelectorAll('[data-count]');
  const runCount = (el) => {
    const target = +el.dataset.count, dur = 1600, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    };
    el.textContent = '0'; requestAnimationFrame(step);
  };
  if (!reduce && 'IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => entries.forEach(en => {
      if (en.isIntersecting) { runCount(en.target); co.unobserve(en.target); }
    }), { threshold: 0.6 });
    counters.forEach(c => co.observe(c));
  }

  /* ---------- Parallax on full-bleed frames ---------- */
  const pars = [...document.querySelectorAll('[data-parallax]')];
  if (!reduce && pars.length) {
    let ticking = false;
    const update = () => {
      const vh = innerHeight;
      pars.forEach(bg => {
        const r = bg.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = (r.top + r.height / 2 - vh / 2) / (vh + r.height);   // -0.5..0.5
        bg.style.transform = `translate3d(0, ${(p * -14).toFixed(2)}%, 0)`;
      });
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update); update();
  }

  /* ---------- Starfield (twinkle + slow drift), paused off-screen ---------- */
  document.querySelectorAll('canvas[data-stars]').forEach(cv => {
    const ctx = cv.getContext('2d'), count = +cv.dataset.stars;
    let w, h, dpr, stars = [], visible = true, raf;
    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h * 0.75, r: Math.random() * 1.1 + 0.25,
        a: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * 1.2, v: 0.02 + Math.random() * 0.06
      }));
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        const o = reduce ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(st.a + t * 0.001 * st.s));
        if (!reduce) { st.x -= st.v; if (st.x < -2) st.x = w + 2; }
        ctx.globalAlpha = o; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reduce && visible) raf = requestAnimationFrame(draw);
    };
    resize(); addEventListener('resize', resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
      visible = en.isIntersecting; cancelAnimationFrame(raf); if (visible) raf = requestAnimationFrame(draw);
    }).observe(cv);
    raf = requestAnimationFrame(draw);
  });

  /* ---------- News filter ---------- */
  const fbtns = document.querySelectorAll('.filter button[data-f]');
  fbtns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f;
    fbtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('.news-rows > li').forEach(li => { li.hidden = f !== 'all' && li.dataset.cat !== f; });
  }));

  /* ---------- Copy email ---------- */
  const copyBtn = document.getElementById('copy-mail');
  copyBtn?.addEventListener('click', async () => {
    const addr = document.getElementById('mail-addr').textContent;
    try { await navigator.clipboard.writeText(addr); copyBtn.innerHTML = '<span class="ko">복사됨</span><span class="en">Copied</span>'; }
    catch (e) { location.href = 'mailto:' + addr; }
  });

  /* ---------- Contact form: validate, then open the mail app ---------- */
  const form = document.getElementById('cf');
  if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll('[required]').forEach(el => {
      const v = el.value.trim();
      const ok = v !== '' && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      el.closest('.field').classList.toggle('invalid', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstBad) firstBad = el;
    });
    if (firstBad) { firstBad.focus(); return; }
    const f = new FormData(form);
    const subject = `[SpaceMedic] ${f.get('topic')} - ${f.get('name')}`;
    const body = `${f.get('message')}\n\n${f.get('name')}${f.get('org') ? ' / ' + f.get('org') : ''}\n${f.get('email')}`;
    const mailto = `mailto:${document.getElementById('mail-addr').textContent}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    const result = await window.smSend({
      _subject: subject, form: 'contact', name: f.get('name'), organization: f.get('org') || '',
      email: f.get('email'), _replyto: f.get('email'), topic: f.get('topic'), message: f.get('message')
    }, mailto);
    btn.disabled = false;
    window.smShowResult(form, result);
    if (result === 'sent') form.querySelectorAll('input, textarea').forEach(el => { el.value = ''; });
    form.classList.add('is-sent');
  });
  form.querySelectorAll('[required]').forEach(el => el.addEventListener('input', () => {
    el.closest('.field').classList.remove('invalid'); el.removeAttribute('aria-invalid');
  }));
  }
})();
