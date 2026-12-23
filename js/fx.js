/* FX: the interactive layer — custom cursor, magnetic buttons, tilting images,
   words that lift under the pointer, a liquid "Sude" and a contact title that
   gets bolder where the pointer is. Runs only in the motion version on devices
   with a mouse; js/main.js calls FX.init() and FX.destroy(). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const SVGNS = 'http://www.w3.org/2000/svg';

  let off = [];          // cleanup functions
  let running = false;
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, speed: 0 };

  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    off.push(() => target.removeEventListener(type, fn, opts));
  }

  /* ---- Cursor ------------------------------------------------------------ */
  function cursor() {
    const c = document.createElement('div');
    c.className = 'cursor is-hidden';
    c.innerHTML = '<div class="cursor__ball"><span class="cursor__label"></span></div>';
    document.body.appendChild(c);
    const label = $('.cursor__label', c);
    document.documentElement.classList.add('has-cursor');
    const pos = { x: ptr.x, y: ptr.y };
    const tick = () => {
      pos.x += (ptr.x - pos.x) * 0.22;
      pos.y += (ptr.y - pos.y) * 0.22;
      c.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    };
    gsap.ticker.add(tick);
    on(document, 'pointerover', (e) => {
      const lab = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button, [role="button"], .project__media');
      c.classList.toggle('is-label', !!lab);
      c.classList.toggle('is-link', !lab && !!link);
      label.textContent = lab ? lab.dataset.cursor : '';
    });
    on(document, 'pointerdown', () => c.classList.add('is-down'));
    on(document, 'pointerup', () => c.classList.remove('is-down'));
    on(document.documentElement, 'pointerleave', () => c.classList.add('is-hidden'));
    on(document, 'pointermove', () => c.classList.remove('is-hidden'), { passive: true });
    off.push(() => { gsap.ticker.remove(tick); c.remove(); document.documentElement.classList.remove('has-cursor'); });
  }

  /* ---- Magnetic buttons -------------------------------------------------- */
  function magnetic() {
    const sel = '.topbar__nav a, .filter, .contact__email, .contact__links a, .viewer__close, .footer__top, .hero__hint';
    let current = null, qx, qy;
    on(document, 'pointermove', (e) => {
      const t = e.target.closest(sel);
      if (t !== current) {
        if (current) gsap.to(current, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, .4)' });
        current = t;
        if (t) { qx = gsap.quickTo(t, 'x', { duration: 0.4, ease: 'power3.out' }); qy = gsap.quickTo(t, 'y', { duration: 0.4, ease: 'power3.out' }); }
      }
      if (!current) return;
      const r = current.getBoundingClientRect();
      qx((e.clientX - (r.left + r.width / 2)) * 0.35);
      qy((e.clientY - (r.top + r.height / 2)) * 0.35);
    }, { passive: true });
    off.push(() => gsap.set($$(sel), { x: 0, y: 0 }));
  }

  /* ---- Tilting images (projects, about photo) ------------------------------ */
  function tilt() {
    const sel = '.project__media, .about__photo';
    let current = null;
    const reset = (n) => {
      gsap.to(n, { rotateX: 0, rotateY: 0, duration: 0.9, ease: 'power3.out', transformPerspective: 900 });
      n.style.setProperty('--mx', 0); n.style.setProperty('--my', 0);
    };
    on(document, 'pointermove', (e) => {
      const t = e.target.closest(sel);
      if (t !== current) { if (current) reset(current); current = t; }
      if (!t) return;
      const r = t.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const my = ((e.clientY - r.top) / r.height) * 2 - 1;
      gsap.to(t, { rotateY: mx * 5, rotateX: -my * 5, duration: 0.6, ease: 'power3.out', transformPerspective: 900 });
      t.style.setProperty('--mx', mx.toFixed(3));
      t.style.setProperty('--my', my.toFixed(3));
    }, { passive: true });
    off.push(() => $$(sel).forEach((n) => { gsap.set(n, { clearProps: 'transform' }); n.style.removeProperty('--mx'); n.style.removeProperty('--my'); }));
  }

  /* ---- Proximity: statement words lift, contact letters get bolder -------- */
  function proximity() {
    const words = () => $$('#statement-text .w');
    const letters = () => $$('.contact__title .rc');
    let wList = [], lList = [];
    const refresh = () => { wList = words(); lList = letters(); };
    refresh();
    const tick = () => {
      if (!wList.length || !lList.length) refresh();
      const vh = window.innerHeight;
      for (const w of wList) {
        const r = w.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const d = Math.hypot(ptr.x - (r.left + r.width / 2), ptr.y - (r.top + r.height / 2));
        const k = Math.max(0, 1 - d / 260);
        const cur = w._k || 0;
        const nk = cur + (k - cur) * 0.15;
        w._k = nk;
        // CSS translate/rotate, so GSAP's scroll transforms on the words stay intact
        w.style.translate = nk > 0.002 ? `0 ${-nk * 0.16}em` : '';
        w.style.rotate = nk > 0.002 ? `${(ptr.vx * 0.02) * nk}deg` : '';
      }
      for (const l of lList) {
        const r = l.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const d = Math.hypot(ptr.x - (r.left + r.width / 2), ptr.y - (r.top + r.height / 2));
        const k = Math.max(0, 1 - d / 320);
        const cur = l._k || 0;
        const nk = cur + (k - cur) * 0.12;
        l._k = nk;
        l.style.fontVariationSettings = nk > 0.002 ? `"opsz" 96, "wght" ${Math.round(700 - nk * 420)}` : '';
      }
    };
    gsap.ticker.add(tick);
    off.push(() => {
      gsap.ticker.remove(tick);
      wList.forEach((w) => { w.style.translate = ''; w.style.rotate = ''; w._k = 0; });
      lList.forEach((l) => { l.style.fontVariationSettings = ''; l._k = 0; });
    });
  }

  /* ---- Liquid letters in the hero name ------------------------------------ */
  function liquidName() {
    const chars = $$('.hero__name .ch');
    if (!chars.length) return;
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    const defs = document.createElementNS(SVGNS, 'defs');
    svg.appendChild(defs);
    const parts = chars.map((ch, i) => {
      const f = document.createElementNS(SVGNS, 'filter');
      f.id = 'liquid-' + i;
      ['x', 'y'].forEach((a) => f.setAttribute(a, '-25%'));
      ['width', 'height'].forEach((a) => f.setAttribute(a, '150%'));
      const turb = document.createElementNS(SVGNS, 'feTurbulence');
      turb.setAttribute('type', 'fractalNoise');
      turb.setAttribute('baseFrequency', '0.006 0.014');
      turb.setAttribute('numOctaves', '2');
      turb.setAttribute('seed', String(i * 7 + 3));
      turb.setAttribute('result', 'n');
      const disp = document.createElementNS(SVGNS, 'feDisplacementMap');
      disp.setAttribute('in', 'SourceGraphic'); disp.setAttribute('in2', 'n');
      disp.setAttribute('scale', '0');
      disp.setAttribute('xChannelSelector', 'R'); disp.setAttribute('yChannelSelector', 'G');
      f.append(turb, disp);
      defs.appendChild(f);
      return { ch, turb, disp, amt: 0, id: f.id, on: false };
    });
    document.body.appendChild(svg);
    const tick = () => {
      const t = performance.now() / 1000;
      for (const p of parts) {
        const r = p.ch.getBoundingClientRect();
        const inside = ptr.x > r.left - 60 && ptr.x < r.right + 60 && ptr.y > r.top - 60 && ptr.y < r.bottom + 60;
        const target = inside ? Math.min(0.25 + ptr.speed * 0.04, 1) : 0;
        p.amt += (target - p.amt) * (target > p.amt ? 0.2 : 0.05);
        if (p.amt > 0.01) {
          if (!p.on) { p.ch.style.filter = `url(#${p.id})`; p.on = true; }
          p.disp.setAttribute('scale', (p.amt * 90).toFixed(1));
          const fx = 0.006 + Math.sin(t * 0.9 + p.amt) * 0.0015;
          const fy = 0.014 + Math.cos(t * 0.7) * 0.003;
          p.turb.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
        } else if (p.on) { p.ch.style.filter = ''; p.on = false; }
      }
    };
    gsap.ticker.add(tick);
    off.push(() => { gsap.ticker.remove(tick); parts.forEach((p) => { p.ch.style.filter = ''; }); svg.remove(); });
  }

  /* ---- Hero letters hop when the pointer touches them ---------------------- */
  function heroHop() {
    const spins = [-9, 7, -5, 10, -8, 6];
    on(document, 'pointerover', (e) => {
      const ch = e.target.closest && e.target.closest('.hero__name .ch');
      if (!ch || ch._hopping) return;
      ch._hopping = true;
      const i = Array.prototype.indexOf.call(ch.parentNode.children, ch);
      gsap.timeline({ onComplete: () => { ch._hopping = false; } })
        .to(ch, { '--hop': '-0.14em', '--hop-r': spins[i % spins.length] + 'deg', duration: 0.22, ease: 'power3.out' })
        .to(ch, { '--hop': '0em', '--hop-r': '0deg', duration: 0.9, ease: 'elastic.out(1.1, .35)' });
    });
    off.push(() => $$('.hero__name .ch').forEach((ch) => { ch.style.removeProperty('--hop'); ch.style.removeProperty('--hop-r'); ch._hopping = false; }));
  }

  /* ---- Statement prints lean away from the pointer, deeper ones further ---- */
  function floatParallax() {
    const figs = $$('#statement-float figure');
    if (!figs.length) return;
    const stage = $('.statement__stage');
    const s = { x: 0, y: 0 };
    const tick = () => {
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const tx = ((ptr.x - r.left) / r.width - 0.5) * 2;
      const ty = ((ptr.y - r.top) / r.height - 0.5) * 2;
      s.x += ((isFinite(tx) ? tx : 0) - s.x) * 0.06;
      s.y += ((isFinite(ty) ? ty : 0) - s.y) * 0.06;
      for (const f of figs) {
        const d = Number(f.dataset.depth) || 1;
        f.style.setProperty('--px', (-s.x * 26 * d).toFixed(1) + 'px');
        f.style.setProperty('--py', (-s.y * 20 * d).toFixed(1) + 'px');
      }
    };
    gsap.ticker.add(tick);
    off.push(() => { gsap.ticker.remove(tick); figs.forEach((f) => { f.style.removeProperty('--px'); f.style.removeProperty('--py'); }); });
  }

  /* ---- The About photo can be picked up and thrown; it springs back -------- */
  function photoDrag() {
    const photo = $('.about__photo');
    if (!photo) return;
    photo.dataset.cursor = 'Drag';
    const p = { x: 0, y: 0 };
    let held = null;
    const set = () => { photo.style.setProperty('--dx', p.x + 'px'); photo.style.setProperty('--dy', p.y + 'px'); };
    on(photo, 'pointerdown', (e) => {
      e.preventDefault();
      gsap.killTweensOf(p);
      held = { x: e.clientX - p.x, y: e.clientY - p.y, vx: 0, lx: e.clientX };
      photo.classList.add('is-held');
      photo.setPointerCapture && photo.setPointerCapture(e.pointerId);
    });
    on(window, 'pointermove', (e) => {
      if (!held) return;
      p.x = e.clientX - held.x; p.y = e.clientY - held.y;
      held.vx = e.clientX - held.lx; held.lx = e.clientX;
      set();
    }, { passive: true });
    const drop = () => {
      if (!held) return;
      const spin = gsap.utils.clamp(-25, 25, held.vx * 0.8);
      held = null;
      photo.classList.remove('is-held');
      gsap.fromTo(photo, { rotation: '+=' + spin }, { rotation: '-=' + spin, duration: 1.2, ease: 'elastic.out(1, .4)' });
      gsap.to(p, { x: 0, y: 0, duration: 1.2, ease: 'elastic.out(1, .45)', onUpdate: set });
    };
    on(window, 'pointerup', drop);
    on(window, 'pointercancel', drop);
    off.push(() => { gsap.killTweensOf(p); photo.style.removeProperty('--dx'); photo.style.removeProperty('--dy'); photo.classList.remove('is-held'); delete photo.dataset.cursor; });
  }

  function init() {
    destroy();
    running = true;
    // pointer tracking works for touch too (the ring and hero use it)
    on(window, 'pointermove', (e) => {
      ptr.vx = e.clientX - ptr.x; ptr.vy = e.clientY - ptr.y;
      if (Math.abs(ptr.vx) > 300) ptr.vx = 0;
      ptr.x = e.clientX; ptr.y = e.clientY;
      ptr.speed = Math.min(Math.hypot(ptr.vx, ptr.vy), 60);
    }, { passive: true });
    const decay = () => { ptr.speed *= 0.9; ptr.vx *= 0.9; ptr.vy *= 0.9; };
    gsap.ticker.add(decay);
    off.push(() => gsap.ticker.remove(decay));
    if (!fine.matches) return;
    cursor();
    magnetic();
    tilt();
    proximity();
    liquidName();
    heroHop();
    floatParallax();
    photoDrag();
  }

  function destroy() {
    off.forEach((fn) => fn());
    off = [];
    running = false;
  }

  window.FX = { init, destroy, get running() { return running; } };
})();
