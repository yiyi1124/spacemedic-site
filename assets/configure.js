/* Payload configurator (configure.html). Steps, option rules,
   live summary, and a quote request sent through the mail app. */
(() => {
  const form = document.getElementById('cfg');
  if (!form) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'sm-config';
  const MAIL = 'hlpch@paran.com';
  const LAST = 5;
  let step = 1;

  const val = (n) => { const el = form.querySelector(`[name="${n}"]:checked`); return el ? el.value : ''; };
  const vals = (n) => $$(`[name="${n}"]:checked`, form).map(el => el.value);
  const labelOf = (input) => {
    const l = input.closest('label');
    const t = l.querySelector('.opt-title') || l.querySelector(':scope > span');
    return t ? t.innerHTML : input.value;
  };
  const pick = (n) => $$(`[name="${n}"]:checked`, form).map(labelOf);
  const both = (ko, en) => `<span class="ko">${ko}</span><span class="en">${en}</span>`;

  /* ---------- Saved state ---------- */
  const CFG_FIELDS = ['goal', 'sample', 'platform', 'module', 'mag', 'filter', 'mode', 'duration', 'svc', 'out'];
  const NUM_FIELDS = ['n_culture', 'n_printing', 'n_fluidics', 'volume', 'n_chamber', 'n_inkbag', 'ink_volume'];

  /* Platform module limits (from the company, 2026-12-08)
     state: opt = customer chooses, lock = always included, off = not available */
  const LIMITS = {
    biocabinet: { culture: { state: 'opt', max: 4 }, printing: { state: 'opt', max: 4 }, total: 4 },
    biorexs: { culture: { state: 'lock', max: 4 }, printing: { state: 'off' } },
    bioliv: { culture: { state: 'off' }, printing: { state: 'lock', max: 1, livStyle: true } }
  };
  const FLUIDICS_MAX = 8, VOLUME_MAX = 100;
  const PLAT_NAME = { biocabinet: 'BioCabinet', biorexs: 'BioRexs', bioliv: 'BioLiv' };
  const RULE_TEXT = {
    biocabinet: both('BioCabinet은 바이오프린터 모듈과 3D 세포 배양 모듈을 합쳐 최대 4개까지 탑재합니다. 예: 프린터 4 + 배양 0, 프린터 2 + 배양 2, 프린터 0 + 배양 4.', 'BioCabinet holds up to 4 bioprinter and 3D cell culture modules combined, e.g. 4 printers + 0 culture, 2 + 2, or 0 printers + 4 culture.'),
    biorexs: both('BioRexs는 3D 세포 배양 모듈을 최대 4개까지 탑재합니다. 바이오프린터 모듈은 탑재할 수 없습니다.', 'BioRexs holds up to 4 cell culture modules. It cannot take a bioprinter module.'),
    bioliv: both('BioLiv는 바이오프린터 모듈 1개를 두고 챔버를 교환하는 방식입니다. 챔버는 최대 4개, 바이오잉크백은 최대 25개, 용량은 최대 100 mL입니다.', 'BioLiv uses one bioprinter module with exchangeable chambers: up to 4 chambers, 25 bioink bags and 100 mL of volume.')
  };
  const num = (n) => form.querySelector(`[name="${n}"]`);
  const save = () => {
    const data = {};
    CFG_FIELDS.forEach(n => { data[n] = vals(n); });
    NUM_FIELDS.forEach(n => { data[n] = num(n).value; });
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  };
  const load = () => {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!data) return;
    CFG_FIELDS.forEach(n => {
      if (!Array.isArray(data[n])) return;
      $$(`[name="${n}"]`, form).forEach(el => { if (!el.disabled) el.checked = data[n].includes(el.value); });
    });
    NUM_FIELDS.forEach(n => { if (typeof data[n] === 'string') num(n).value = data[n]; });
  };

  /* ---------- Quantity counters ---------- */
  const clamp = (input) => {
    const min = +input.min || 1, max = +input.max || 10;
    let v = parseInt(input.value, 10);
    if (isNaN(v)) v = min;
    input.value = Math.max(min, Math.min(max, v));
    const [dec, inc] = input.parentElement.querySelectorAll('button');
    dec.disabled = +input.value <= min; inc.disabled = +input.value >= max;
  };
  $$('.counter', form).forEach(c => {
    const input = $('input', c);
    $$('button', c).forEach(b => b.addEventListener('click', () => {
      input.value = (parseInt(input.value, 10) || 1) + +b.dataset.step;
      clamp(input);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }));
  });

  /* ---------- Rules ---------- */
  const setMax = (name, max) => {
    const input = num(name);
    input.max = max;
    const tag = input.closest('.drow').querySelector('.dmax');
    if (tag) tag.innerHTML = both(`최대 ${max}개`, `up to ${max}`);
  };

  const applyModules = (plat, changed) => {
    const lim = LIMITS[plat];
    const notes = [];
    if (!lim) return notes;

    // Availability of culture / printing cards on this platform
    ['culture', 'printing'].forEach(m => {
      const card = $(`[data-mod="${m}"]`, form), input = $('input', card), rule = lim[m];
      const na = $('.na', card);
      // Remember the customer's own choice while a platform forces it, so it comes back afterwards
      if (!input.disabled) card.dataset.was = input.checked ? '1' : '';
      card.classList.remove('is-base', 'is-off');
      na.innerHTML = '';
      if (rule.state === 'lock') { input.checked = true; input.disabled = true; card.classList.add('is-base'); }
      else if (rule.state === 'off') {
        input.checked = false; input.disabled = true; card.classList.add('is-off');
        na.innerHTML = both(`${PLAT_NAME[plat]}에는 탑재할 수 없는 모듈입니다.`, `Not available on ${PLAT_NAME[plat]}.`);
      } else {
        if (input.disabled) input.checked = card.dataset.was === '1';
        input.disabled = false;
      }
    });

    // Quantity ceilings
    const has = (m) => vals('module').includes(m);
    let maxC = lim.culture.max || 1, maxP = lim.printing.max || 1;
    if (lim.total && has('culture') && has('printing')) {
      const c = num('n_culture'), p = num('n_printing');
      let nc = parseInt(c.value, 10) || 1, np = parseInt(p.value, 10) || 1;
      if (nc + np > lim.total) {
        const printingFirst = changed === 'n_printing' || changed === 'printing';
        if (printingFirst) { np = Math.min(np, lim.total - 1); nc = lim.total - np; }
        else { nc = Math.min(nc, lim.total - 1); np = lim.total - nc; }
        c.value = nc; p.value = np;
        notes.push(both(`합계가 ${lim.total}개를 넘지 않도록 수량을 조정했습니다(프린터 ${np} + 배양 ${nc}).`, `Quantities adjusted to stay within ${lim.total} in total (${np} printers + ${nc} culture).`));
      }
      maxC = lim.total - np; maxP = lim.total - nc;
    }
    setMax('n_culture', maxC);
    setMax('n_printing', maxP);
    setMax('n_fluidics', FLUIDICS_MAX);
    setMax('n_chamber', 4);
    setMax('n_inkbag', 25);

    // BioLiv: one fixed printer with exchangeable chambers
    const liv = !!lim.printing.livStyle;
    $('#print-count').hidden = liv;
    $('#liv-print').hidden = !liv;
    if (liv) num('n_printing').value = 1;

    // Running total for BioCabinet
    let rule = RULE_TEXT[plat];
    if (lim.total) {
      const total = (has('culture') ? +num('n_culture').value : 0) + (has('printing') ? +num('n_printing').value : 0);
      rule += ` <b class="tally">${both(`현재 ${total} / ${lim.total}개`, `Current: ${total} of ${lim.total}`)}</b>`;
    }
    $('#limit-rule').innerHTML = rule;

    // Volume ceilings
    ['volume', 'ink_volume'].forEach(n => {
      const el = num(n);
      if (el.value === '') return;
      const v = +el.value;
      if (isNaN(v) || v < 0) el.value = '';
      else if (v > VOLUME_MAX) { el.value = VOLUME_MAX; notes.push(both(`용량은 최대 ${VOLUME_MAX} mL까지 입력할 수 있어 ${VOLUME_MAX} mL로 맞췄습니다.`, `Volume is limited to ${VOLUME_MAX} mL, so it was set to ${VOLUME_MAX} mL.`)); }
    });
    return notes;
  };

  const rules = (changed) => {
    const goal = val('goal'), plat = val('platform');

    // Suggested badges follow the research goal
    $$('[data-fit]', form).forEach(card => {
      card.classList.toggle('is-rec', !!goal && card.dataset.fit.split(' ').includes(goal));
    });

    // Sample recovery exists only on BioRexs, where it is part of the platform
    const rec = $('#mod-recovery'), recIn = $('input', rec);
    if (plat === 'biorexs') { recIn.checked = true; recIn.disabled = true; rec.classList.add('is-base'); rec.classList.remove('is-off'); }
    else { recIn.checked = false; recIn.disabled = true; rec.classList.remove('is-base'); rec.classList.add('is-off'); }

    // Bubble trap type depends on the platform
    const trap = $('#trap-note');
    trap.innerHTML = plat === 'bioliv'
      ? both('BioLiv에는 능동형 버블트랩(음압 펌프)이 들어갑니다.', 'BioLiv uses an active bubble trap (negative-pressure pump).')
      : plat ? both('수동형 멤브레인 버블트랩이 들어갑니다.', 'Uses a passive membrane bubble trap.') : '';

    // Platform module limits, then detail panels for each chosen module
    const notes = applyModules(plat, changed);
    const chosen = vals('module');
    $$('.detail', form).forEach(d => { d.hidden = !chosen.includes(d.dataset.for); });
    $$('.counter input', form).forEach(clamp);
    const note = $('#limit-note');
    if (changed !== undefined) { note.innerHTML = notes.join(' '); note.hidden = !notes.length; }
    if (plat === 'biocabinet' && (chosen.includes('culture') || chosen.includes('printing'))) showErr(3, false);

    // Mission length is specified only for BioCabinet
    const cab = plat === 'biocabinet' || !plat;
    $('#dur-chips').hidden = !cab;
    $('#dur-note-cab').hidden = !cab;
    $('#dur-note-other').hidden = cab;

    // Images need the microscope
    const img = form.querySelector('[name="out"][value="images"]');
    const hasScope = vals('module').includes('microscope');
    if (!hasScope && !img.disabled) { if (img.checked) img.dataset.auto = '1'; img.checked = false; }
    if (hasScope && img.disabled && img.dataset.auto) { img.checked = true; delete img.dataset.auto; }
    img.disabled = !hasScope;
    img.closest('label').classList.toggle('is-off', !hasScope);
  };

  /* ---------- Summary ---------- */
  const rows = () => {
    const plat = val('platform');
    const out = [];
    const add = (ko, en, items) => { if (items.length) out.push([both(ko, en), items]); };
    add('연구 목적', 'Goal', pick('goal'));
    add('시료', 'Samples', pick('sample'));
    const mods = $$('[name="module"]:checked', form).map(el => {
      let s = labelOf(el);
      const v = el.value;
      if (v === 'culture' || v === 'printing' || v === 'fluidics') s += ` ×${num('n_' + v).value}`;
      if (v === 'printing' && plat === 'bioliv') {
        const ml = num('ink_volume').value;
        s += ` · ${both('챔버', 'chambers')} ${num('n_chamber').value} · ${both('바이오잉크백', 'bioink bags')} ${num('n_inkbag').value}`;
        s += ml !== '' ? ` · ${both('용량', 'volume')} ${ml} mL` : ` · ${both('용량 협의', 'volume TBD')}`;
      }
      if (v === 'fluidics') {
        const ml = num('volume').value;
        s += ml !== '' ? ` · ${both('배양액', 'medium')} ${ml} mL` : ` · ${both('용량 협의', 'volume TBD')}`;
      }
      if (v === 'microscope') {
        const parts = [];
        const m = val('mag');
        parts.push(m && m !== 'tbd' ? m.replace('x', '×') : both('배율 협의', 'magnification TBD'));
        const f = pick('filter');
        parts.push(f.length ? f.join(', ') : both('필터 미선택', 'no filter selected'));
        s += ` (${parts.join(' · ')})`;
      }
      return s;
    });
    add('실험 모듈', 'Modules', plat ? mods : []);
    add('이용 방식', 'Engagement', plat ? pick('mode') : []);
    if (plat) {
      if (plat === 'biocabinet') add('임무 기간', 'Mission length', pick('duration'));
      else out.push([both('임무 기간', 'Mission length'), [both('견적 단계에서 협의', 'To be agreed in the quote')]]);
    }
    add('서비스', 'Services', plat ? pick('svc') : []);
    add('결과물', 'Deliverables', plat ? pick('out') : []);
    return out;
  };
  const dl = (list) => list.map(([k, items]) => `<div><dt>${k}</dt><dd>${items.map(i => `<span>${i}</span>`).join('')}</dd></div>`).join('');

  const platCard = () => { const el = form.querySelector('[name="platform"]:checked'); return el ? el.closest('label') : null; };

  /* ---------- Live payload bay diagram ----------
     Draws the chosen platform as slots that fill in as modules are added.
     A slot animates only when its content changes; the board sweeps once when the platform changes. */
  let bayKeys = [], bayPlat = '';
  const bay = () => {
    const board = $('#bay-board');
    if (!board) return;
    const plat = val('platform');
    if (!plat) {
      board.innerHTML = `<div class="bay-empty"><b>${both('플랫폼 선택 대기 중', 'Waiting for a platform')}</b>${both('플랫폼을 고르면 슬롯 도면이 그려집니다.', 'Choose a platform to draw the bay layout.')}</div>`;
      bayKeys = []; bayPlat = '';
      return;
    }
    const mods = vals('module');
    const n = (k) => mods.includes(k) ? Math.max(0, parseInt(num('n_' + k).value, 10) || 0) : 0;
    const empty = (tag) => ({ key: 'empty', cls: '', tag, label: both('빈 슬롯', 'Empty') });
    const slots = [];
    let grid = '';
    if (plat === 'bioliv') {
      grid = 'four';
      const bags = parseInt(num('n_inkbag').value, 10) || 1, ch = parseInt(num('n_chamber').value, 10) || 1;
      slots.push({ key: 'print' + bags, cls: 'print wide', tag: 'PRINTER', label: both(`DLP 프린터 (고정) · 바이오잉크백 ${bags}개`, `DLP printer (fixed) · ${bags} bioink bags`) });
      for (let i = 1; i <= 4; i++) slots.push(i <= ch ? { key: 'ch', cls: 'chamber', tag: 'CH' + i, label: both('챔버', 'Chamber') } : empty('CH' + i));
    } else {
      const filled = [];
      if (plat === 'biocabinet') for (let i = 0; i < n('printing'); i++) filled.push({ key: 'print', cls: 'print', label: both('DLP 프린터', 'DLP printer') });
      for (let i = 0; i < n('culture'); i++) filled.push({ key: 'culture', cls: 'culture', label: both('3D 세포 배양', '3D culture') });
      for (let i = 0; i < 4; i++) slots.push(filled[i] ? { ...filled[i], tag: 'BAY ' + (i + 1) } : empty('BAY ' + (i + 1)));
      if (plat === 'biorexs') slots.push({ key: 'capsule', cls: 'capsule wide', tag: 'RETURN', label: both('시료 귀환 캡슐 · 낙하산 + GPS', 'Return capsule · parachute + GPS') });
    }
    const fresh = plat !== bayPlat;
    const cells = slots.map((s, i) => {
      const pop = !reduce && s.key !== 'empty' && (fresh || bayKeys[i] !== s.key);
      return `<div class="slot ${s.cls}${pop ? ' is-new' : ''}"><small>${s.tag}</small><span>${s.label}</span></div>`;
    }).join('');
    const nf = n('fluidics');
    const bus = [
      `<span>${both('환경 센서 6종', '6 sensors')}</span>`,
      nf ? `<span class="flu">${both(`미세유체 ×${nf}`, `Fluidics ×${nf}`)}</span>` : '',
      mods.includes('microscope') ? `<span class="scope">${both('형광현미경', 'Microscope')}</span>` : ''
    ].join('');
    const trap = plat === 'bioliv' ? both('능동형 버블트랩', 'Active bubble trap') : both('수동형 버블트랩', 'Passive bubble trap');
    const unit = slots.filter(s => !/wide/.test(s.cls));
    const used = unit.filter(s => s.key !== 'empty').length;
    const meter = `<div class="bay-meter"><span>${plat === 'bioliv' ? both('챔버', 'Chambers') : both('슬롯', 'Bays')} <b>${used}</b> / ${unit.length}</span><i>${unit.map(s => `<em${s.key !== 'empty' ? ' class="on"' : ''}></em>`).join('')}</i></div>`;
    board.innerHTML = `<div class="bay-slots ${grid}">${cells}</div>${meter}<div class="bay-bus"><span>${trap}</span>${bus}</div>`;
    bayKeys = slots.map(s => s.key); bayPlat = plat;
  };

  const summary = () => {
    const card = platCard();
    const name = $('#sum-name'), status = $('#sum-status'), img = $('#sum-img'), pill = $('#bay-pill');
    if (card) {
      name.textContent = $('.opt-title', card).textContent;
      const b = $('.badge.ok, .badge.dev', card);
      const dev = !!(b && b.classList.contains('dev'));
      status.innerHTML = b ? b.innerHTML : '';
      status.className = 'sum-status ' + (dev ? 'dev' : 'ok');
      pill.innerHTML = status.innerHTML; pill.className = 'bay-pill ' + (dev ? 'dev' : 'ok');
      const src = $('img', card).getAttribute('src');
      img.src = src.includes('biocabinet') ? 'assets/biocabinet-open.jpg' : src;
    } else {
      name.innerHTML = both('플랫폼 미선택', 'No platform selected');
      status.innerHTML = ''; status.className = 'sum-status';
      pill.textContent = 'STANDBY'; pill.className = 'bay-pill';
      img.src = 'assets/biocabinet-open.jpg';
    }
    bay();
    const list = rows();
    $('#sum-list').innerHTML = list.length ? dl(list) : `<p class="sum-empty">${both('항목을 고르면 여기에 구성이 표시됩니다.', 'Your choices will appear here.')}</p>`;
    const review = $('#review');
    if (review) review.innerHTML = `<div class="review-head"><strong>${card ? $('.opt-title', card).textContent : ''}</strong>${card ? `<span>${status.innerHTML}</span>` : ''}</div><dl>${dl(list)}</dl>`;
    // Mobile bar
    const n = vals('module').length;
    $('#bar-text').innerHTML = card
      ? `<b>${$('.opt-title', card).textContent}</b> · ${both(`모듈 ${n}종`, `${n} module types`)}`
      : both(`${step}/${LAST} 단계`, `Step ${step} of ${LAST}`);
  };

  /* ---------- Plain text (for mail / copy), in the current language ---------- */
  const plain = () => {
    const other = root.lang === 'en' ? 'ko' : 'en';
    const strip = (html) => { const d = document.createElement('div'); d.innerHTML = html; $$('.' + other, d).forEach(x => x.remove()); return d.textContent.replace(/\s+/g, ' ').trim(); };
    const card = platCard();
    const lines = [];
    lines.push((root.lang === 'en' ? 'Platform: ' : '플랫폼: ') + (card ? $('.opt-title', card).textContent : '-'));
    rows().forEach(([k, items]) => lines.push(`${strip(k)}: ${items.map(strip).join(', ')}`));
    return lines.join('\n');
  };

  /* ---------- Steps ---------- */
  const can = (n) => {
    if (n >= 2 && !val('goal')) return 1;
    if (n >= 3 && !val('platform')) return 2;
    if (n >= 4 && val('platform') === 'biocabinet' && !vals('module').some(m => m === 'culture' || m === 'printing')) return 3;
    return 0;
  };
  const showErr = (n, on) => { const e = $('#err-' + n); if (e) e.hidden = !on; };

  const go = (n, focus = true) => {
    const block = can(n);
    if (block && n > step) { showErr(block, true); if (block !== step) n = block; else return; }
    step = Math.max(1, Math.min(LAST, n));
    $$('.step', form).forEach(s => { s.hidden = +s.dataset.step !== step; });
    $$('#stepper button').forEach(b => {
      const k = +b.dataset.go;
      if (k === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('done', k < step);
      b.disabled = !!can(k);
    });
    $('#prev').hidden = step === 1;
    $('#next').hidden = step === LAST;
    $('#bar-next').hidden = step === LAST;
    summary();
    if (focus) {
      const top = $('.cfg').getBoundingClientRect().top + scrollY - 70;
      if (scrollY > top) scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      $('.step:not([hidden]) .step-title').focus({ preventScroll: true });
    }
  };

  $$('#stepper button').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
  $('#next').addEventListener('click', () => go(step + 1));
  $('#bar-next').addEventListener('click', () => { sheet(false); go(step + 1); });

  /* ---------- Mobile: summary sheet opened from the bottom bar ---------- */
  const bar = $('#cfg-bar'), toggle = $('#bar-toggle');
  const sheet = (open) => {
    document.body.classList.toggle('sum-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) root.style.setProperty('--bar-h', bar.offsetHeight + 'px');
  };
  toggle.addEventListener('click', () => sheet(!document.body.classList.contains('sum-open')));
  $('#sum-close').addEventListener('click', () => { sheet(false); toggle.focus(); });
  document.addEventListener('click', (e) => {
    if (document.body.classList.contains('sum-open') && !e.target.closest('#cfg-sum, #cfg-bar')) sheet(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('sum-open')) { sheet(false); toggle.focus(); } });
  matchMedia('(min-width: 1025px)').addEventListener('change', (m) => { if (m.matches) sheet(false); });

  /* Hosting badges (e.g. Netlify's fixed bottom-right iframe) can cover the bar's Next button: lift the bar above it */
  const badgeLift = () => {
    const f = document.getElementById('nl-badge-frame');
    const h = f && getComputedStyle(f).display !== 'none' ? f.getBoundingClientRect().height : 0;
    document.body.classList.toggle('has-badge', h > 0);
    if (h > 0) root.style.setProperty('--badge-h', Math.ceil(h) + 'px');
  };
  new MutationObserver(badgeLift).observe(document.body, { childList: true });
  addEventListener('load', badgeLift);
  badgeLift();

  $('#prev').addEventListener('click', () => go(step - 1));

  form.addEventListener('change', (e) => {
    if (e.target.name === 'goal') showErr(1, false);
    if (e.target.name === 'platform') showErr(2, false);
    rules(e.target.name === 'module' ? e.target.value : e.target.name); save(); go(step, false);
  });
  // Live summary while typing a quantity or volume; values are tidied on change
  form.addEventListener('input', (e) => {
    if (NUM_FIELDS.includes(e.target.name)) { save(); summary(); }
  });
  // Enter in a number box should not jump to the next step
  $$('input[type="number"]', form).forEach(el => el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.dispatchEvent(new Event('change', { bubbles: true })); }
  }));

  /* ---------- Quote request ---------- */
  const fields = $$('.qform [required]', form);
  fields.forEach(el => el.addEventListener('input', () => el.closest('.qfield').classList.remove('invalid')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (step !== LAST) { go(step + 1); return; }
    let bad = null;
    fields.forEach(el => {
      const v = el.value.trim();
      const ok = v !== '' && (el.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      el.closest('.qfield').classList.toggle('invalid', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok && !bad) bad = el;
    });
    if (bad) { bad.focus(); return; }
    const f = new FormData(form);
    const en = root.lang === 'en';
    const optText = (id) => { const s = $('#' + id); return s.options[s.selectedIndex].text; };
    const subject = `[SpaceMedic] ${en ? 'Payload quote request' : '맞춤형 탑재체 견적 요청'} - ${f.get('org')} ${f.get('name')}`;
    const body = [
      en ? '[Configuration]' : '[구성]', plain(), '',
      en ? '[Requester]' : '[요청자]',
      `${en ? 'Name' : '이름'}: ${f.get('name')}`,
      `${en ? 'Organization' : '소속'}: ${f.get('org')}`,
      `${en ? 'Email' : '이메일'}: ${f.get('email')}`,
      `${en ? 'Organization type' : '기관 유형'}: ${optText('q-type')}`,
      `${en ? 'Preferred timing' : '희망 실험 시기'}: ${optText('q-when')}`,
      '', f.get('message') ? `${en ? 'Additional requests' : '추가 요청'}:\n${f.get('message')}` : ''
    ].join('\n');
    const mailto = `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const btn = form.querySelector('.q-foot [type="submit"]');
    btn.disabled = true;
    const result = window.smSend
      ? await window.smSend({
          _subject: subject, form: 'payload-quote', configuration: plain(),
          name: f.get('name'), organization: f.get('org'), email: f.get('email'), _replyto: f.get('email'),
          organization_type: optText('q-type'), target_timing: optText('q-when'), message: f.get('message') || ''
        }, mailto)
      : (location.href = mailto, 'mail');
    btn.disabled = false;
    const done = $('#q-done');
    if (window.smShowResult) window.smShowResult(done, result);
    done.hidden = false;
  });

  const copyBtn = $('#copy-cfg');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(plain());
      copyBtn.innerHTML = both('복사했습니다', 'Copied');
      setTimeout(() => { copyBtn.innerHTML = both('구성 내용 복사', 'Copy configuration'); }, 2000);
    } catch (e) { /* clipboard blocked: leave the button as is */ }
  });

  $('#reset').addEventListener('click', () => {
    form.reset();
    try { localStorage.removeItem(KEY); } catch (e) {}
    $$('.step-err', form).forEach(x => { x.hidden = true; });
    $('#q-done').hidden = true;
    rules(); go(1);
  });

  // Re-render when the language changes (bar text uses both languages, but titles are cached)
  $$('.lang button').forEach(b => b.addEventListener('click', () => summary()));

  load(); rules(); go(1, false);
})();
