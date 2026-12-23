/* Main: renders content.js into the page and runs the scroll animations. */
(function () {
  gsap.registerPlugin(ScrollTrigger, Flip);

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMQ = matchMedia('(max-width: 860px), (pointer: coarse)');
  const ALL = '*';

  const App = {
    editing: false,
    filter: ALL,
    lenis: null,
    hero: null,
    ctx: null,
    viewerIndex: -1,
    openedFrom: -1
  };
  window.App = App;

  const isStatic = () => App.editing || reduceMQ.matches;
  const data = () => Store.data;
  const pad = (n) => String(n).padStart(2, '0');

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) node.setAttribute(k, attrs[k]);
    }
    (children || []).forEach((c) => c && node.appendChild(c));
    return node;
  }

  const ICONS = {
    out: 'M5 11 11 5M6 5h5v5',
    close: 'M4 4l8 8M12 4l-8 8'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONS[name]);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.5');
    svg.appendChild(p);
    return svg;
  }
  App.icon = icon;

  /* ---------------------------------------------------------------------
     Rendering
     --------------------------------------------------------------------- */
  function applyColors() {
    const c = data().colors || {};
    Object.keys(c).forEach((k) => root.style.setProperty('--' + k, c[k]));
  }

  function renderMeta() {
    const m = data().meta || {};
    if (m.pageTitle) document.title = m.pageTitle;
    const d = $('meta[name="description"]');
    if (d) d.setAttribute('content', m.description || '');
  }

  function renderTexts(scope) {
    $$('[data-edit]', scope || document).forEach((node) => {
      if (node.id === 'statement-text') return;
      const v = Store.get(node.dataset.edit);
      node.textContent = v == null ? '' : v;
    });
  }

  function renderStatement() {
    const node = $('#statement-text');
    const text = Store.get('statement.text') || '';
    node.textContent = '';
    if (isStatic()) { node.textContent = text; return; }
    text.split(/\s+/).filter(Boolean).forEach((word, i, arr) => {
      node.appendChild(el('span', { class: 'w', text: word }));
      if (i < arr.length - 1) node.appendChild(document.createTextNode(' '));
    });
  }

  function renderImages(scope) {
    const alts = { 'statement.image': 'statement.imageAlt', 'about.photo': 'about.photoAlt' };
    $$('[data-edit-img]', scope || document).forEach((img) => {
      const path = img.dataset.editImg;
      const src = Store.get(path);
      if (src) img.src = src; else img.removeAttribute('src');
      if (alts[path]) img.alt = Store.get(alts[path]) || '';
    });
  }

  function renderList(ul) {
    const path = ul.dataset.list;
    const items = Store.get(path) || [];
    ul.textContent = '';
    items.forEach((item, i) => {
      const li = el('li', null, [el('span', { 'data-edit': `${path}.${i}`, text: item })]);
      if (App.editing) li.appendChild(el('button', { class: 'list-del', type: 'button', 'data-list-del': `${path}.${i}`, 'aria-label': 'Remove item' }, [icon('close')]));
      ul.appendChild(li);
    });
    const next = ul.nextElementSibling;
    if (next && next.classList.contains('list-add')) next.remove();
    if (App.editing) ul.after(el('button', { class: 'list-add', type: 'button', 'data-list-add': path, text: '+ Add item' }));
  }

  function renderContact() {
    const c = data().contact || {};
    const email = $('#contact-email');
    email.href = 'mailto:' + (c.email || '');
    // one click copies the address, for people without a mail app set up
    const copy = $('#contact-copy');
    copy.hidden = !c.email || App.editing;
    copy.textContent = 'Copy email';
    copy.classList.remove('is-done');
    copy.onclick = () => {
      const done = () => {
        copy.textContent = 'Copied ✓';
        copy.classList.add('is-done');
        clearTimeout(copy._t);
        copy._t = setTimeout(() => { copy.textContent = 'Copy email'; copy.classList.remove('is-done'); }, 2200);
      };
      const fallback = () => {
        const t = document.createElement('textarea');
        t.value = c.email;
        t.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(t); t.select();
        try { if (document.execCommand('copy')) done(); } catch (e) { /* leave the button as it was */ }
        t.remove();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(c.email).then(done, fallback);
      else fallback();
    };
    const ul = $('#contact-links');
    ul.textContent = '';
    (c.links || []).forEach((l, i) => {
      const a = el('a', { href: l.url, target: '_blank', rel: 'noopener' }, [
        el('span', { 'data-edit': `contact.links.${i}.label`, text: l.label }),
        icon('out')
      ]);
      const li = el('li', null, [a]);
      if (App.editing) {
        li.appendChild(el('div', { class: 'label', style: 'margin-top:.4rem;color:var(--stone);text-transform:none;letter-spacing:0' }, [
          el('span', { 'data-edit': `contact.links.${i}.url`, text: l.url })
        ]));
      }
      ul.appendChild(li);
    });
  }

  function categoryCounts() {
    const counts = {};
    (data().projects || []).forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
    return counts;
  }

  function renderFilters() {
    const box = $('#filters');
    box.textContent = '';
    const counts = categoryCounts();
    const cats = (data().categories || []).filter((c) => counts[c] || App.editing);
    if (App.filter !== ALL && !cats.includes(App.filter)) App.filter = ALL;
    const all = [[ALL, Store.get('projectsSection.allLabel') || 'All', (data().projects || []).length]]
      .concat(cats.map((c) => [c, c, counts[c] || 0]));
    all.forEach(([value, label, n]) => {
      const b = el('button', { class: 'filter', type: 'button', 'data-filter': value, 'aria-pressed': String(App.filter === value) }, [
        el('span', { text: label }), el('span', { class: 'filter__count', text: String(n), 'aria-label': `(${n})` })
      ]);
      box.appendChild(b);
    });
  }

  function assignSlots() {
    let v = 0;
    $$('#projects-list .project').forEach((li) => {
      if (li.classList.contains('is-hidden')) { li.removeAttribute('data-slot'); return; }
      li.dataset.slot = v % 4;
      li.querySelector('.project__num').textContent = pad(v + 1);
      v++;
    });
    const list = $('#projects-list');
    const empty = $('.projects__empty', list);
    if (!v && !empty) list.appendChild(el('li', { class: 'projects__empty', text: 'No projects in this category yet.' }));
    if (v && empty) empty.remove();
  }

  function renderProjects() {
    const list = $('#projects-list');
    list.textContent = '';
    const projects = data().projects || [];
    projects.forEach((p, i) => {
      const hidden = App.filter !== ALL && p.category !== App.filter;
      const img = el('img', {
        src: p.cover, alt: `${p.title} — cover image`, loading: i > 1 ? 'lazy' : null,
        'data-edit-img': `projects.${i}.cover`, 'data-flip-id': `cover-${i}`
      });
      const media = el('figure', { class: 'project__media', 'data-cursor': App.editing ? null : 'View' }, [img]);
      if (!App.editing) media.appendChild(el('span', { class: 'project__view', 'aria-hidden': 'true', text: 'View' }));

      let title;
      if (App.editing) {
        title = el('h3', { class: 'project__title', 'data-edit': `projects.${i}.title`, text: p.title });
      } else {
        title = el('h3', { class: 'project__title' }, [el('button', { class: 'project__open', type: 'button', text: p.title, 'aria-label': `Open project: ${p.title}` })]);
      }

      let category;
      if (App.editing) {
        category = el('select', { class: 'edit-select', 'data-category-select': i, 'aria-label': 'Category' });
        const cats = (data().categories || []).slice();
        if (!cats.includes(p.category)) cats.unshift(p.category);
        cats.forEach((c) => category.appendChild(el('option', { value: c, text: c, selected: c === p.category ? '' : null })));
      } else {
        category = el('span', { text: p.category });
      }

      const meta = el('div', { class: 'project__meta' }, [
        el('span', { class: 'project__num', text: pad(i + 1) }),
        title,
        el('p', { class: 'project__info' }, [category, el('span', { class: 'dot', text: '·' }), el('span', { 'data-edit': `projects.${i}.year`, text: p.year })])
      ]);

      const li = el('li', { class: 'project' + (hidden ? ' is-hidden' : ''), 'data-index': i, 'data-category': p.category }, [media, meta]);
      if (App.editing) {
        li.draggable = true;
        li.appendChild(el('button', { class: 'edit-chip edit-chip--drag', type: 'button', 'aria-label': 'Drag to reorder', text: 'Drag' }));
        li.appendChild(el('button', { class: 'edit-chip edit-chip--del', type: 'button', 'data-project-del': i, text: 'Delete' }));
        li.appendChild(el('button', { class: 'edit-chip', style: 'top:10px;left:50%;translate:-50% 0', type: 'button', 'data-project-open': i, text: 'Edit details' }));
      }
      list.appendChild(li);
    });
    assignSlots();
  }

  // Composition for the calm/static hero: [left %, top %, width vw, rotation]
  const COLLAGE = [
    [3, 14, 12, -4], [17, 7, 10, 3], [29, 18, 11, -2], [42, 6, 9.5, 4], [53, 16, 12, -3],
    [67, 8, 10.5, 3], [79, 17, 11, -4], [90, 6, 8.5, 5], [12, 40, 9, 2], [60, 40, 9, -2]
  ];
  const COLLAGE_MOBILE = [
    [4, 11, 34, -4], [42, 8, 30, 3], [70, 16, 27, -3], [10, 36, 28, 2], [48, 33, 30, -2], [80, 40, 22, 4]
  ];

  function renderCollage() {
    const box = $('#hero-collage');
    box.textContent = '';
    const imgs = Store.get('hero.images') || [];
    const layout = mobileMQ.matches ? COLLAGE_MOBILE : COLLAGE;
    imgs.slice(0, layout.length).forEach((src, i) => {
      const [x, y, w, r] = layout[i];
      const fig = el('figure', { style: `left:${x}%;top:${y}%;width:${w}vw;rotate:${r}deg` }, [
        el('img', { src, alt: '', 'data-edit-img': `hero.images.${i}` })
      ]);
      if (App.editing) fig.appendChild(el('button', { class: 'edit-chip edit-chip--del', type: 'button', 'data-hero-del': i, 'aria-label': 'Remove hero image' }, [icon('close')]));
      box.appendChild(fig);
    });
    if (App.editing && imgs.length < layout.length) {
      const [x, y, w] = layout[imgs.length];
      box.appendChild(el('button', {
        class: 'list-add', type: 'button', 'data-hero-add': '',
        style: `position:absolute;left:${x}%;top:${y}%;width:${w}vw;aspect-ratio:3/4;border-radius:4px`,
        text: '+ Add hero image'
      }));
    }
  }

  function fitName() {
    const h1 = $('.hero__name');
    const span = $('span', h1);
    if (!span) return;
    h1.style.fontSize = '100px';
    const w = span.getBoundingClientRect().width;
    const cs = getComputedStyle(h1);
    const avail = h1.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!w) return;
    const maxByHeight = window.innerHeight * (mobileMQ.matches ? 0.34 : 0.5) / 0.78;
    h1.style.fontSize = Math.min(100 * avail / w, maxByHeight) + 'px';
  }

  function renderAll() {
    root.classList.toggle('is-static', isStatic());
    root.classList.toggle('is-editing', App.editing);
    applyColors();
    renderMeta();
    renderTexts();
    renderStatement();
    renderImages();
    $$('[data-list]').forEach(renderList);
    renderContact();
    renderFilters();
    renderProjects();
    renderCollage();
    renderTexts($('#contact-links'));
    fitName();
  }

  /* ---------------------------------------------------------------------
     Motion
     --------------------------------------------------------------------- */
  let threePromise = null;
  function loadThree() {
    if (window.THREE) return Promise.resolve();
    if (!threePromise) {
      threePromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'vendor/three.min.js';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return threePromise;
  }

  function splitChars(node) {
    const text = node.textContent;
    node.textContent = '';
    // the heading keeps its name for screen readers; the letters are visual only
    node.appendChild(el('span', { class: 'sr-only', text }));
    [...text].forEach((ch) => node.appendChild(el('span', { class: 'ch', 'aria-hidden': 'true', text: ch })));
  }

  function initMotion() {
    // Smooth scrolling
    App.lenis = new Lenis({ autoRaf: false, lerp: 0.1, wheelMultiplier: 0.9 });
    App.lenis.on('scroll', ScrollTrigger.update);
    App._raf = (t) => App.lenis && App.lenis.raf(t * 1000);
    gsap.ticker.add(App._raf);
    gsap.ticker.lagSmoothing(0);

    // 3D hero (Three.js is loaded only now, so the calm version never downloads it)
    const token = (App._heroToken = {});
    loadThree().then(() => {
      if (App._heroToken !== token || isStatic()) return;
      App.hero = Hero.create($('#hero-canvas'), Store.get('hero.images') || [], {
        mobile: mobileMQ.matches,
        colors: data().colors
      });
      root.classList.toggle('hero-fallback', !App.hero);
      if (App.hero && App._heroProgress) App.hero.setProgress(App._heroProgress);
    }).catch(() => root.classList.add('hero-fallback'));

    App.ctx = gsap.context(() => {
      // Hero intro
      const nameSpan = $('.hero__name span');
      splitChars(nameSpan);
      const heroName = $('.hero__name');
      heroName.classList.remove('is-free');
      // once the letters have risen in, they may leave the line box when they scatter
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => heroName.classList.add('is-free') });
      intro.from('.hero__name .ch', { yPercent: 105, duration: 1.6, stagger: 0.07 }, 0.15)
        .from('.hero__meta > *', { y: 24, opacity: 0, duration: 1.2, stagger: 0.08 }, 0.7)
        .from('#hero-canvas', { opacity: 0, duration: 1.6, ease: 'power2.out' }, 0);

      ScrollTrigger.create({
        trigger: '.hero', start: 'top top', end: 'bottom bottom',
        onUpdate: (s) => { App._heroProgress = s.progress; if (App.hero) App.hero.setProgress(s.progress); }
      });
      heroScroll();
      statementMotion();

      // Big titles come into focus letter by letter; paragraphs rise in once
      ['.projects__title', '.about__title'].forEach((s) => revealTitle($(s)));
      contactMotion();
      $$('.filters, .contact__email, .contact__copy, .contact__links').forEach((node) => {
        gsap.from(node, {
          y: 50, opacity: 0, duration: 1.2, ease: 'expo.out',
          scrollTrigger: { trigger: node, start: 'top 90%', once: true }
        });
      });
      aboutMotion();

      projectMotion();
      ringMotion();
    });
    if (window.FX) FX.init();
  }

  /* Hero on scroll: while the work flies past, the letters of the name come
     loose and drift apart, then the whole stage fades to night. */
  function heroScroll() {
    const chars = $$('.hero__name .ch');
    const n = chars.length;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 0.8, invalidateOnRefresh: true }
    });
    const spins = [-16, 11, -7, 14, -12, 9];
    chars.forEach((ch, i) => {
      const side = i - (n - 1) / 2;
      tl.to(ch, {
        x: () => side * window.innerWidth * 0.07,
        y: () => -window.innerHeight * (0.22 + ((i * 37) % 10) / 22),
        rotation: spins[i % spins.length],
        scale: 0.82 + ((i * 53) % 10) / 40,
        duration: 0.85
      }, 0.05 + i * 0.03);
    });
    tl.to('.hero__meta', { opacity: 0, y: -30, duration: 0.18 }, 0)
      .to('.hero__name', { opacity: 0, duration: 0.2 }, 0.72)
      .to('.hero__veil', { opacity: 1, duration: 0.22 }, 0.78);
  }

  /* Statement: the stage is pinned; the sentence lights up word by word while
     small prints of the work pop in around it at different depths and drift
     upward, then everything scatters out of frame. */
  function statementMotion() {
    const words = $$('#statement-text .w');
    const paper = (data().colors || {}).paper || '#F1EEE7';
    const layer = $('#statement-float');
    layer.textContent = '';
    const mobile = mobileMQ.matches;
    // pick one cover-ish image from each project, then fill up with the rest
    const pool = [];
    (data().projects || []).forEach((p, i) => { if (p.cover) pool.push({ src: p.cover, i }); });
    (data().projects || []).forEach((p, i) => (p.images || []).forEach((src) => { if (!/\.gif$/i.test(src)) pool.push({ src, i }); }));
    // spots around the edges of the stage: [left %, top %, width vw, depth]
    const spots = mobile
      ? [[4, 8, 26, 1.2], [66, 5, 30, 0.8], [70, 70, 26, 1.1], [6, 74, 28, 0.9], [62, 38, 22, 1.4]]
      : [[3, 7, 10, 1.2], [80, 5, 12, 0.8], [88, 42, 9, 1.4], [72, 68, 13, 1], [44, 76, 9, 1.3], [8, 64, 11, 0.9], [58, 4, 8, 1.5], [26, 2, 7, 1.1]];
    const figs = spots.map((s, i) => {
      const pick = pool[i % pool.length];
      const f = el('figure', { 'data-cursor': 'Open', 'data-depth': s[3] }, [el('img', { src: pick.src, alt: '', decoding: 'async' })]);
      f.addEventListener('click', () => openProject(pick.i, $('img', f)));
      f.style.left = s[0] + '%';
      f.style.top = s[1] + '%';
      f.style.width = s[2] + 'vw';
      layer.appendChild(f);
      return { f, depth: s[3] };
    });

    const N = Math.max(words.length, 6);
    const st = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.statement', start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true }
    });
    st.from(words, { yPercent: 40, opacity: 0.25, duration: 1, stagger: 1 }, 0)
      .to(words, { color: paper, duration: 1, stagger: 1 }, 0);
    figs.forEach(({ f, depth }, i) => {
      const at = (i / figs.length) * N * 0.85;
      st.fromTo(f,
        { scale: 0, rotation: (i % 2 ? 1 : -1) * 18, y: () => window.innerHeight * 0.18 * depth },
        { scale: 1, rotation: (i % 2 ? -1 : 1) * 5, y: 0, duration: N * 0.22, ease: 'back.out(1.6)' }, at)
        .to(f, { y: () => -window.innerHeight * 0.12 * depth, rotation: (i % 2 ? 1 : -1) * 4, duration: N * 1.05 - at - N * 0.22 }, at + N * 0.22);
    });
    st.to(figs.map((o) => o.f), {
      y: () => -window.innerHeight, opacity: 0, rotation: '+=12', duration: N * 0.2, stagger: N * 0.01
    }, N * 1.05)
      .to('#statement-text', { scale: 0.92, opacity: 0, filter: 'blur(8px)', duration: N * 0.18 }, N * 1.1);
  }

  /* Contact: the letters of the title fly in from all over and settle into
     the sentence as the section scrolls into view. */
  function contactMotion() {
    const title = $('.contact__title');
    if (!title || !title.textContent.trim()) return;
    const chars = splitReveal(title);
    gsap.from(chars, {
      x: () => gsap.utils.random(-window.innerWidth * 0.4, window.innerWidth * 0.4),
      y: () => gsap.utils.random(-window.innerHeight * 0.5, window.innerHeight * 0.5),
      rotation: () => gsap.utils.random(-90, 90),
      scale: () => gsap.utils.random(0.4, 1.8),
      opacity: 0,
      ease: 'power3.out',
      stagger: { each: 0.01, from: 'random' },
      scrollTrigger: { trigger: '.contact', start: 'top 95%', end: 'top 15%', scrub: 0.8 }
    });
  }

  /* About: the stage stays pinned while you scroll. The photo drops in like a
     print, the bio lights up word by word, then the skills slide past in one
     long band and the photo drifts on. */
  function aboutMotion() {
    const bio = $('#about-bio');
    const text = bio.textContent;
    bio.textContent = '';
    text.split(/\s+/).filter(Boolean).forEach((word, i, arr) => {
      bio.appendChild(el('span', { class: 'w', text: word }));
      if (i < arr.length - 1) bio.appendChild(document.createTextNode(' '));
    });
    const words = $$('.w', bio);
    const ink = (data().colors || {}).ink || '#141413';
    const band = $('#about-skills');
    const shift = () => -Math.max(0, band.scrollWidth - window.innerWidth);

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.about', start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true }
    });
    tl.fromTo('.about__photo',
        { yPercent: 60, rotation: -14, scale: 0.8, opacity: 0 },
        { yPercent: 0, rotation: 4, scale: 1, opacity: 1, duration: 0.22, ease: 'power3.out' }, 0)
      .to(words, { color: ink, duration: 0.03, stagger: 0.32 / Math.max(words.length, 1) }, 0.04)
      .fromTo(band, { x: () => window.innerWidth * 0.25 }, { x: shift, duration: 0.62 }, 0.3)
      .to('.about__photo', { yPercent: -12, rotation: -3, duration: 0.6 }, 0.38)
      .from('.about__tools', { y: 30, opacity: 0, duration: 0.12, ease: 'power2.out' }, 0.2);

    // the band leans a little with scroll speed
    const skewTo = gsap.quickTo(band, 'skewX', { duration: 0.5, ease: 'power3.out' });
    ScrollTrigger.create({
      trigger: '.about', start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => skewTo(gsap.utils.clamp(-8, 8, s.getVelocity() / -260))
    });
  }

  /* Work ring: every project image on a 3D ring that spins with the scroll,
     can be dragged, then folds down into a tilted field before the list. */
  function ringMotion() {
    const world = $('#ring-world');
    const stage = $('.ring__stage');
    const now = $('#ring-now');
    world.textContent = '';
    const projects = data().projects || [];
    const pools = projects.map((p, i) => [p.cover].concat(p.images || []).filter(Boolean).map((src) => ({ src, i })));
    const N = mobileMQ.matches ? 14 : 24;
    const items = [];
    for (let k = 0; pools.length && items.length < N && k < 200; k++) {
      const pool = pools[k % pools.length];
      const item = pool[Math.floor(k / pools.length) % pool.length];
      if (item) items.push(item);
    }
    if (!items.length) return;

    const cards = items.map((it, k) => {
      const b = el('button', { class: 'ring__card', type: 'button', tabindex: '-1', 'data-cursor': 'Open', 'data-project': it.i }, [
        el('img', { src: it.src, alt: '', decoding: 'async' })
      ]);
      world.appendChild(b);
      return { el: b, img: $('img', b), i: it.i, a: (k / items.length) * 360, hover: 0, hoverT: 0 };
    });
    const n = cards.length;
    const cols = mobileMQ.matches ? 4 : 8;
    const rows = Math.ceil(n / cols);

    const st = { target: 0, p: 0, last: 0, spin: 0, drag: 0, dragV: 0, mx: 0, my: 0, smx: 0, smy: 0, active: false };
    const night = (data().colors || {}).night || '#0D0D0C';
    const paperC = (data().colors || {}).paper || '#F1EEE7';
    const inkC = (data().colors || {}).ink || '#141413';
    const bg = gsap.utils.interpolate(night, paperC);
    const fg = gsap.utils.interpolate(paperC, inkC);
    const wrap = gsap.utils.wrap(-180, 180);
    const clamp01 = gsap.utils.clamp(0, 1);
    const ease = gsap.parseEase('power2.inOut');

    ScrollTrigger.create({
      trigger: '.ring', start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => { st.target = s.progress; }
    });
    ScrollTrigger.create({ trigger: '.ring', start: 'top bottom', end: 'bottom top', onToggle: (s) => { st.active = s.isActive; } });

    // dragging spins the ring; a short tap opens the project
    let down = null;
    const onDown = (e) => { down = { x: e.clientX, last: e.clientX, moved: 0 }; };
    const onMove = (e) => {
      const r = stage.getBoundingClientRect();
      st.mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      st.my = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!down) return;
      const dx = e.clientX - down.last;
      down.last = e.clientX;
      down.moved += Math.abs(dx);
      st.dragV = dx * 0.25;
      st.drag += dx * 0.25;
    };
    const onUp = (e) => {
      if (down && down.moved < 6) {
        const card = e.target.closest && e.target.closest('.ring__card');
        if (card) openProject(Number(card.dataset.project), $('img', card));
      }
      down = null;
    };
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    world.addEventListener('pointerover', (e) => { const c = e.target.closest('.ring__card'); cards.forEach((k) => { k.hoverT = k.el === c ? 1 : 0; }); });
    world.addEventListener('pointerleave', () => cards.forEach((k) => { k.hoverT = 0; }));

    let lastFront = -1;
    const tick = () => {
      if (!st.active) return;
      st.p += (st.target - st.p) * 0.09;
      const vel = Math.abs(st.p - st.last) * 60;
      st.last = st.p;
      if (!down) { st.drag += st.dragV; st.dragV *= 0.94; }
      st.smx += (st.mx - st.smx) * 0.06;
      st.smy += (st.my - st.smy) * 0.06;

      const w = cards[0].el.offsetWidth || 200;
      const h = cards[0].el.offsetHeight || 260;
      const R = (w * 1.18 * n) / (2 * Math.PI);
      const spinP = clamp01(st.p / 0.62);
      const m = ease(clamp01((st.p - 0.56) / 0.4));
      const spin = -spinP * 280 + st.drag;
      const gap = w * 0.16;
      const t = performance.now() / 1000;

      const tiltX = (-12 - st.smy * 10) * (1 - m);
      const tiltY = st.smx * 14 * (1 - m);
      const z = gsap.utils.interpolate(-R * 2.2, -R * 0.9, ease(spinP)) * (1 - m) + (-h * 0.6) * m;
      world.style.transform = `translate3d(0,0,${z}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;

      let front = -1, best = 999;
      cards.forEach((c, k) => {
        c.hover += (c.hoverT - c.hover) * 0.15;
        const ang = wrap(c.a + spin);
        if (Math.abs(ang) < best) { best = Math.abs(ang); front = k; }
        const col = k % cols, row = Math.floor(k / cols);
        const gx = (col - (cols - 1) / 2) * (w + gap);
        const gy = (row - (rows - 1) / 2) * (h + gap);
        const wave = Math.sin(col * 0.7 + row * 0.5 + t * 1.4) * w * 0.12;
        const rx = 56 * m;
        const ry = ang * (1 - m);
        const s = 1 + c.hover * 0.1;
        c.el.style.transform =
          `rotateX(${rx}deg) rotateY(${ry}deg) translate3d(${gx * m}px, ${gy * m - c.hover * 14}px, ${R * (1 - m) + wave * m + c.hover * 40}px) scale(${s})`;
      });

      const k = Math.min(vel * 14 + Math.abs(st.dragV) * 0.6, 9);
      $('.ring__view').style.filter = k > 0.4 && !mobileMQ.matches
        ? `drop-shadow(${k}px 0 0 rgba(255,60,40,.55)) drop-shadow(${-k}px 0 0 rgba(40,170,255,.5))` : 'none';
      stage.style.backgroundColor = bg(m);
      stage.style.color = fg(m);

      if (front !== lastFront && front >= 0) {
        lastFront = front;
        const p = projects[cards[front].i];
        if (p) now.textContent = p.title === p.category ? p.title : `${p.title} — ${p.category}`;
      }
      now.style.opacity = String(1 - m);
    };
    gsap.ticker.add(tick);
    App._ringCleanup = () => {
      gsap.ticker.remove(tick);
      stage.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      $('.ring__view').style.filter = '';
      stage.style.backgroundColor = ''; stage.style.color = '';
      world.textContent = '';
    };

    // the title comes into focus letter by letter while the ring turns
    const title = $('#ring-title');
    const chars = splitReveal(title);
    gsap.fromTo(chars, { opacity: 0, filter: 'blur(14px)', yPercent: 40 }, {
      opacity: 1, filter: 'blur(0px)', yPercent: 0, stagger: 0.05, ease: 'none',
      scrollTrigger: { trigger: '.ring', start: 'top 60%', end: '30% top', scrub: true }
    });
  }

  // Split a heading into letters for the blur reveal; screen readers keep the full text.
  function splitReveal(node) {
    const text = node.textContent;
    node.textContent = '';
    node.appendChild(el('span', { class: 'sr-only', text }));
    const chars = [];
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { node.appendChild(document.createTextNode(' ')); return; }
      const word = el('span', { class: 'rw', 'aria-hidden': 'true' });
      [...part].forEach((ch) => { const s = el('span', { class: 'rc', text: ch }); word.appendChild(s); chars.push(s); });
      node.appendChild(word);
    });
    return chars;
  }

  function revealTitle(node) {
    if (!node || !node.textContent.trim()) return;
    const chars = splitReveal(node);
    gsap.from(chars, {
      opacity: 0, filter: 'blur(16px)', yPercent: 45, duration: 1.3, ease: 'expo.out', stagger: 0.035,
      scrollTrigger: { trigger: node, start: 'top 85%', once: true },
      clearProps: 'filter'
    });
  }

  function projectMotion() {
    $$('#projects-list .project').forEach((li) => {
      // the whole card drifts a little (the cover itself is never cropped)
      const media = $('.project__media', li);
      li._parallax = gsap.fromTo(media, { y: 30 }, {
        y: -30, ease: 'none',
        scrollTrigger: { trigger: li, start: 'top bottom', end: 'bottom top', scrub: true }
      });
      // the cover unrolls upward from a tilted strip as the card scrolls in,
      // and the caption slides in after it
      const tilt = Number(li.dataset.slot) % 2 ? 6 : -6;
      li._reveal = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: li, start: 'top 100%', end: 'top 45%', scrub: 0.6 }
      })
        .fromTo(media, { clipPath: 'inset(100% 0% 0% 0% round .35rem)', rotation: tilt, scale: 0.86 },
          { clipPath: 'inset(0% 0% 0% 0% round .35rem)', rotation: 0, scale: 1, duration: 1, ease: 'power2.out' }, 0)
        .from($$('.project__meta, .project__title', li), { xPercent: tilt * 2, opacity: 0, duration: 0.6, stagger: 0.1 }, 0.35);
    });
  }

  function teardown() {
    if (window.FX) FX.destroy();
    if (App._ringCleanup) { App._ringCleanup(); App._ringCleanup = null; }
    if (App.ctx) { App.ctx.revert(); App.ctx = null; }
    ScrollTrigger.getAll().forEach((t) => t.kill());
    App._heroToken = null;
    App._heroProgress = 0;
    if (App.hero) { App.hero.destroy(); App.hero = null; }
    if (App.lenis) { gsap.ticker.remove(App._raf); App.lenis.destroy(); App.lenis = null; }
    root.classList.remove('hero-fallback');
  }

  function rebuild() {
    const y = window.scrollY;
    teardown();
    renderAll();
    if (App.editing && window.Editor) Editor.decorate(document);
    if (!isStatic()) initMotion();
    window.scrollTo(0, Math.min(y, document.body.scrollHeight));
    ScrollTrigger.refresh();
  }
  App.rebuild = rebuild;
  App.renderAll = renderAll;
  App.renderProjects = renderProjects;
  App.renderFilters = renderFilters;
  App.renderCollage = renderCollage;
  App.renderContact = renderContact;
  App.renderList = renderList;
  App.renderImages = renderImages;
  App.applyColors = applyColors;
  App.fitName = fitName;

  /* ---------------------------------------------------------------------
     Filters
     --------------------------------------------------------------------- */
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b || b.dataset.filter === App.filter) return;
    App.filter = b.dataset.filter;
    $$('.filter').forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.filter === App.filter)));
    const items = $$('#projects-list .project');
    // finish any entrance animation first, so every card is fully visible
    items.forEach((li) => {
      if (!li._reveal) return;
      const tw = li._reveal;
      li._reveal = null;
      if (tw.scrollTrigger) tw.scrollTrigger.kill(false, true);
      tw.progress(1).kill();
      gsap.set(li, { opacity: 1, y: 0 });
    });
    const state = Flip.getState(items);
    items.forEach((li) => li.classList.toggle('is-hidden', App.filter !== ALL && li.dataset.category !== App.filter));
    assignSlots();
    if (reduceMQ.matches) { ScrollTrigger.refresh(); return; }
    Flip.from(state, {
      duration: 0.8, ease: 'power3.inOut', absolute: true, scale: false,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.7, delay: 0.25, ease: 'expo.out' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, duration: 0.3 }),
      onComplete: () => ScrollTrigger.refresh()
    });
  });

  /* ---------------------------------------------------------------------
     Project viewer
     --------------------------------------------------------------------- */
  const viewer = $('#viewer');
  const viewerScroll = $('.viewer__scroll', viewer);
  const viewerInner = $('#viewer-inner');
  const closeBtn = $('#viewer-close');

  function visibleOrder() {
    return $$('#projects-list .project:not(.is-hidden)').map((li) => Number(li.dataset.index));
  }

  function buildViewer(i) {
    const p = data().projects[i];
    const projSec = data().projectsSection || {};
    closeBtn.textContent = '';
    closeBtn.append(el('span', { text: projSec.closeLabel || 'Close' }), icon('close'));
    viewerInner.textContent = '';
    const order = visibleOrder();
    const all = order.length ? order : data().projects.map((_, k) => k);
    const pos = all.indexOf(i);
    const num = pad((pos < 0 ? i : pos) + 1); // same number as the card

    const ed = App.editing;
    const t = (path, tag, cls, text) => el(tag, { class: cls, 'data-edit': ed ? path : null, text });

    const head = el('header', { class: 'viewer__head grid' }, [
      el('p', { class: 'label viewer__kicker' }, [el('span', { class: 'label__num', text: num }), el('span', { text: `${p.category} · ${p.year}` })]),
      (() => { const h = t(`projects.${i}.title`, 'h2', 'viewer__title', p.title); h.id = 'viewer-title'; return h; })()
    ]);
    const cover = el('figure', { class: 'viewer__cover' }, [
      el('img', { src: p.cover, alt: `${p.title} — cover image`, 'data-edit-img': ed ? `projects.${i}.cover` : null, 'data-flip-id': `cover-${i}` })
    ]);
    const facts = el('dl', { class: 'viewer__facts label' }, [
      el('div', null, [el('dt', { text: 'Category' }), el('dd', { text: p.category })]),
      el('div', null, [el('dt', { text: 'Year' }), t(`projects.${i}.year`, 'dd', '', p.year)])
    ]);
    const body = el('div', { class: 'viewer__body grid' }, [facts, t(`projects.${i}.text`, 'p', 'viewer__text', p.text)]);

    const gallery = el('div', { class: 'viewer__gallery' });
    (p.images || []).forEach((src, g) => {
      const fig = el('figure', null, [el('img', { src, alt: `${p.title} — image ${g + 2}`, loading: 'lazy', 'data-edit-img': ed ? `projects.${i}.images.${g}` : null })]);
      if (ed) fig.appendChild(el('button', { class: 'edit-chip edit-chip--del', type: 'button', 'data-gallery-del': `${i}.${g}`, text: 'Remove image' }));
      gallery.appendChild(fig);
    });
    if (ed) gallery.appendChild(el('button', { class: 'list-add', type: 'button', 'data-gallery-add': i, style: 'padding:2.5rem;border-color:var(--signal)', text: '+ Add image (drop or click)' }));

    viewerInner.append(head, cover, body, gallery);

    const nextI = all[(pos + 1) % all.length];
    if (all.length > 1 && nextI !== undefined && nextI !== i) {
      viewerInner.appendChild(el('button', { class: 'viewer__next', type: 'button', 'data-next': nextI }, [
        el('span', { class: 'label', text: projSec.nextLabel || 'Next project' }),
        el('strong', { text: data().projects[nextI].title })
      ]));
    }
    if (ed && window.Editor) Editor.decorate(viewer);
  }

  function openProject(i, fromEl) {
    const card = $(`#projects-list .project[data-index="${i}"]`);
    const fromImg = fromEl || (card && $('.project__media img', card));
    App.viewerIndex = i;
    App.openedFrom = i;
    buildViewer(i);
    viewer.hidden = false;
    viewerScroll.scrollTop = 0;
    root.style.overflow = 'hidden';
    if (App.lenis) App.lenis.stop();

    const cover = $('.viewer__cover img', viewer);
    const rest = [$('.viewer__head', viewer), $('.viewer__body', viewer), $('.viewer__gallery', viewer), closeBtn];
    if (!reduceMQ.matches && fromImg && fromImg.complete) {
      const state = Flip.getState(fromImg);
      gsap.fromTo(viewer, { backgroundColor: 'rgba(13,13,12,0)' }, { backgroundColor: (data().colors || {}).night || '#0D0D0C', duration: 0.6, ease: 'power2.out', clearProps: 'backgroundColor' });
      Flip.from(state, { targets: cover, duration: 1.05, ease: 'expo.inOut', absolute: false, scale: false, zIndex: 2 });
      gsap.from(rest, { opacity: 0, y: 40, duration: 0.9, ease: 'expo.out', stagger: 0.06, delay: 0.45 });
    }
    closeBtn.focus({ preventScroll: true });
  }

  function closeViewer() {
    if (viewer.hidden) return;
    const done = () => {
      viewer.hidden = true;
      gsap.set(viewer, { clearProps: 'opacity' });
      root.style.overflow = '';
      if (App.lenis) App.lenis.start();
      const card = $(`#projects-list .project[data-index="${App.viewerIndex}"]`);
      if (card) {
        if (App.viewerIndex !== App.openedFrom) {
          const top = card.getBoundingClientRect().top + window.scrollY - 120;
          if (App.lenis) App.lenis.scrollTo(top, { immediate: true }); else window.scrollTo(0, top);
        }
        const focusTarget = $('.project__open', card) || card;
        focusTarget.focus({ preventScroll: true });
      }
      App.viewerIndex = -1;
      if (App.editing) App.rebuild();
    };
    if (reduceMQ.matches) return done();

    // Fly the cover back into its card when the card is on screen; otherwise fade.
    const card = $(`#projects-list .project[data-index="${App.viewerIndex}"]`);
    const cardImg = card && $('.project__media img', card);
    const cover = $('.viewer__cover img', viewer);
    const r = cardImg && cardImg.getBoundingClientRect();
    const cardOnScreen = r && App.viewerIndex === App.openedFrom && r.bottom > 0 && r.top < window.innerHeight;
    const coverOnScreen = cover && cover.getBoundingClientRect().top < window.innerHeight * 0.6;
    if (cardOnScreen && coverOnScreen) {
      const rest = [$('.viewer__head', viewer), $('.viewer__body', viewer), $('.viewer__gallery', viewer), $('.viewer__next', viewer), closeBtn].filter(Boolean);
      gsap.to(rest, { opacity: 0, duration: 0.3, ease: 'power2.in' });
      gsap.to(viewer, { backgroundColor: 'rgba(13,13,12,0)', duration: 0.7, ease: 'power2.inOut', delay: 0.1 });
      Flip.fit(cover, cardImg, {
        duration: 0.9, ease: 'expo.inOut', scale: false, absolute: true,
        onComplete: () => { gsap.set([...rest, viewer, cover], { clearProps: 'all' }); done(); }
      });
      return;
    }
    gsap.to(viewer, { opacity: 0, duration: 0.45, ease: 'power2.in', onComplete: done });
  }

  function showNext(i) {
    App.viewerIndex = i;
    const swap = () => { buildViewer(i); viewerScroll.scrollTop = 0; };
    if (reduceMQ.matches) return swap();
    gsap.to(viewerInner, {
      opacity: 0, y: -30, duration: 0.35, ease: 'power2.in',
      onComplete: () => { swap(); gsap.fromTo(viewerInner, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out' }); }
    });
  }

  App.openProject = openProject;
  App.buildViewer = buildViewer;

  $('#projects-list').addEventListener('click', (e) => {
    if (App.editing) return;
    const card = e.target.closest('.project');
    if (!card) return;
    if (e.target.closest('.project__media, .project__open')) openProject(Number(card.dataset.index));
  });
  closeBtn.addEventListener('click', closeViewer);
  viewer.addEventListener('click', (e) => {
    const n = e.target.closest('[data-next]');
    if (n) showNext(Number(n.dataset.next));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !viewer.hidden) closeViewer();
    if (e.key === 'Tab' && !viewer.hidden) {
      // keep keyboard focus inside the open project
      const f = $$('button, a[href], [contenteditable="true"], [contenteditable="plaintext-only"]', viewer).filter((n) => n.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // In-page anchor links go through smooth scrolling
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || App.editing) return;
    const target = a.getAttribute('href') === '#top' ? 0 : $(a.getAttribute('href'));
    if (target === null) return;
    e.preventDefault();
    if (App.lenis) App.lenis.scrollTo(target, { duration: 1.6 });
    else window.scrollTo({ top: target === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
  });

  /* ---------------------------------------------------------------------
     Start
     --------------------------------------------------------------------- */
  let resizeTimer;
  let lastMobile = mobileMQ.matches;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      fitName();
      if (mobileMQ.matches !== lastMobile) { lastMobile = mobileMQ.matches; rebuild(); }
      else ScrollTrigger.refresh();
    }, 200);
  });
  reduceMQ.addEventListener('change', rebuild);

  // Top bar steps out of the way while scrolling down, comes back when scrolling up
  const topbar = $('#topbar');
  let lastY = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const away = !App.editing && y > window.innerHeight * 0.5 && y > lastY + 2;
    const back = y < lastY - 2 || y < window.innerHeight * 0.5;
    if (away) topbar.classList.add('is-away');
    else if (back) topbar.classList.remove('is-away');
    lastY = y;
  }, { passive: true });
  topbar.addEventListener('focusin', () => topbar.classList.remove('is-away'));

  let refreshTimer;
  document.addEventListener('load', (e) => {
    if (e.target.tagName !== 'IMG') return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150);
  }, true);

  Store.ready.then(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    renderAll();
    if (!isStatic()) initMotion();
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      fitName();
      ScrollTrigger.refresh();
      // Links like yoursite.com/#projects open at that section
      const target = location.hash && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY;
        if (App.lenis) App.lenis.scrollTo(top, { immediate: true, force: true }); else window.scrollTo(0, top);
      }
    });
    document.dispatchEvent(new CustomEvent('app:ready'));
  });
})();
