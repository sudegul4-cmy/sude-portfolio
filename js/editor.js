/* Edit mode: click text to change it, drop images to replace them,
   add / delete / reorder projects, download a new content.js.
   Only available when content.js -> settings.editMode is true. */
(function () {
  if (!window.Store || !Store.editAllowed) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const PLACEHOLDER = 'images/placeholder.svg';
  const MULTILINE = /(\.text|\.bio|\.intro|\.description)$/;

  const plaintext = (() => {
    const d = document.createElement('div');
    d.contentEditable = 'plaintext-only';
    return d.contentEditable === 'plaintext-only';
  })();

  /* ---- UI ------------------------------------------------------------- */
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'edit-toggle';
  toggle.setAttribute('aria-pressed', 'false');
  document.body.appendChild(toggle);

  const panel = document.createElement('aside');
  panel.className = 'edit-panel';
  panel.setAttribute('aria-label', 'Edit mode');
  panel.hidden = true;
  panel.innerHTML = `
    <h2>Edit mode</h2>
    <p>Click any text to change it. Drop an image onto any image (or click it) to replace it. Drag projects by their "Drag" button to reorder. Your changes are saved in this browser.</p>
    <div class="ep-row">
      <button type="button" class="ep-primary" data-ep="download">Download content.js</button>
      <button type="button" data-ep="add-project">+ Add project</button>
    </div>
    <details>
      <summary>Colours</summary>
      <div class="ep-colors"></div>
    </details>
    <details>
      <summary>Categories &amp; page title</summary>
      <label style="display:grid;gap:4px;margin-bottom:10px">Filter categories (comma separated)
        <textarea data-ep="categories" rows="2" style="font:inherit;border-radius:6px;padding:6px;background:#2A2926;color:#F1EEE7;border:1px solid rgba(255,255,255,.2)"></textarea>
      </label>
      <label style="display:grid;gap:4px">Browser tab title
        <input data-ep="title" type="text" style="font:inherit;border-radius:6px;padding:6px;background:#2A2926;color:#F1EEE7;border:1px solid rgba(255,255,255,.2)">
      </label>
    </details>
    <div class="ep-row">
      <button type="button" data-ep="reset">Undo all edits</button>
      <button type="button" data-ep="done">Done</button>
    </div>
    <p class="ep-status" role="status"></p>`;
  document.body.appendChild(panel);
  const status = $('.ep-status', panel);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.hidden = true;
  document.body.appendChild(fileInput);
  let pickTarget = null; // function(dataUrl)

  function renderToggle() {
    toggle.innerHTML = App.editing ? 'Exit edit <kbd>E</kbd>' : 'Edit <kbd>E</kbd>';
    toggle.setAttribute('aria-pressed', String(App.editing));
  }

  function fillPanel() {
    const colors = Store.data.colors || {};
    const box = $('.ep-colors', panel);
    box.textContent = '';
    Object.keys(colors).forEach((k) => {
      const label = document.createElement('label');
      label.textContent = k;
      const input = document.createElement('input');
      input.type = 'color';
      input.value = toHex(colors[k]);
      input.dataset.color = k;
      label.appendChild(input);
      box.appendChild(label);
    });
    $('[data-ep="categories"]', panel).value = (Store.data.categories || []).join(', ');
    $('[data-ep="title"]', panel).value = (Store.data.meta || {}).pageTitle || '';
  }

  function toHex(c) {
    const d = document.createElement('div');
    d.style.color = c;
    document.body.appendChild(d);
    const m = getComputedStyle(d).color.match(/\d+/g) || [0, 0, 0];
    d.remove();
    return '#' + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  }

  function setStatus(msg) { status.textContent = msg; }

  /* ---- Mode ----------------------------------------------------------- */
  function setEditing(on) {
    App.editing = on;
    renderToggle();
    panel.hidden = !on;
    if (on) fillPanel();
    App.rebuild();
    decorate(document);
    setStatus(on ? (Store.hasLocalEdits ? 'You have saved edits in this browser.' : 'No edits yet.') : '');
  }

  function decorate(scope) {
    if (!App.editing) return;
    $$('[data-edit]', scope).forEach((node) => {
      node.contentEditable = plaintext ? 'plaintext-only' : 'true';
      node.spellcheck = true;
      node.setAttribute('role', 'textbox');
      node.setAttribute('aria-label', 'Edit text');
    });
    $$('[data-edit-img]', scope).forEach((img) => {
      const box = img.parentElement;
      box.classList.add('img-drop');
      if (!$('.img-drop__btn', box)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'img-drop__btn';
        b.setAttribute('aria-label', 'Replace image');
        b.dataset.pick = img.dataset.editImg;
        box.appendChild(b);
      }
    });
  }
  window.Editor = { decorate };

  /* ---- Images --------------------------------------------------------- */
  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Not an image'));
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const url = reader.result;
        if (/svg|gif/.test(file.type)) return resolve(url);
        const img = new Image();
        img.onload = () => {
          const max = 2000;
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * s);
          c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = reject;
        img.src = url;
      };
      reader.readAsDataURL(file);
    });
  }

  function setImage(path, url) {
    Store.set(path, url);
    $$(`[data-edit-img="${path}"]`).forEach((img) => { img.src = url; });
    setStatus('Image replaced. Saved in this browser.');
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || !pickTarget) return;
    const fn = pickTarget;
    pickTarget = null;
    readImage(file).then(fn).catch(() => setStatus('That file could not be read as an image.'));
  });
  function pick(fn) { pickTarget = fn; fileInput.click(); }

  /* ---- Text ----------------------------------------------------------- */
  document.addEventListener('input', (e) => {
    const node = e.target.closest && e.target.closest('[data-edit]');
    if (!node || !App.editing) return;
    Store.set(node.dataset.edit, node.innerText.replace(/\n+$/, ''));
  });

  document.addEventListener('focusout', (e) => {
    const node = e.target.closest && e.target.closest('[data-edit]');
    if (!node || !App.editing) return;
    const path = node.dataset.edit;
    const value = Store.get(path);
    $$(`[data-edit="${path}"]`).forEach((n) => { if (n !== node) n.textContent = value; });
    if (path === 'hero.name') App.fitName();
    if (path.startsWith('contact.')) $('#contact-email').href = 'mailto:' + (Store.get('contact.email') || '');
    if (/^contact\.links\.\d+\.url$/.test(path)) {
      const i = path.split('.')[2];
      const a = $$('#contact-links a')[i];
      if (a) a.href = value;
    }
    if (path === 'projectsSection.allLabel') App.renderFilters();
    if (/^projects\.\d+\.(title|year)$/.test(path)) {
      // keep the card and the open project in sync
      const [, i, key] = path.split('.');
      const card = $(`#projects-list .project[data-index="${i}"]`);
      const t = card && $(`[data-edit="projects.${i}.${key}"]`, card);
      if (t && t !== node) t.textContent = value;
    }
    setStatus('Saved in this browser.');
  });

  document.addEventListener('keydown', (e) => {
    const node = e.target.closest && e.target.closest('[data-edit]');
    if (node && App.editing && e.key === 'Enter' && !e.shiftKey && !MULTILINE.test(node.dataset.edit)) {
      e.preventDefault();
      node.blur();
      return;
    }
    if (e.key === 'Escape' && node) { node.blur(); return; }
    // Shortcut E toggles edit mode (not while typing)
    const typing = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'e' || e.key === 'E')) {
      e.preventDefault();
      setEditing(!App.editing);
    }
  });

  /* ---- Clicks --------------------------------------------------------- */
  document.addEventListener('click', (e) => {
    if (!App.editing) return;
    const t = e.target;

    // Links shouldn't navigate while editing
    const a = t.closest('a');
    if (a && !t.closest('.edit-panel')) e.preventDefault();

    const pickBtn = t.closest('[data-pick]');
    if (pickBtn) { const path = pickBtn.dataset.pick; pick((url) => setImage(path, url)); return; }

    const listAdd = t.closest('[data-list-add]');
    if (listAdd) {
      const path = listAdd.dataset.listAdd;
      const arr = Store.get(path); arr.push('New item'); Store.save();
      const ul = $(`[data-list="${path}"]`); App.renderList(ul); decorate(ul.parentElement);
      const last = $$('[data-edit]', ul).pop(); if (last) focusText(last);
      return;
    }
    const listDel = t.closest('[data-list-del]');
    if (listDel) {
      const parts = listDel.dataset.listDel.split('.');
      const i = Number(parts.pop()); const path = parts.join('.');
      Store.get(path).splice(i, 1); Store.save();
      const ul = $(`[data-list="${path}"]`); App.renderList(ul); decorate(ul.parentElement);
      return;
    }

    const del = t.closest('[data-project-del]');
    if (del) {
      const i = Number(del.dataset.projectDel);
      const p = Store.data.projects[i];
      if (confirm(`Delete the project "${p.title}"? You can undo this later with "Undo all edits" or by not downloading.`)) {
        Store.data.projects.splice(i, 1); Store.save();
        refresh(); setStatus('Project deleted.');
      }
      return;
    }
    const open = t.closest('[data-project-open]');
    if (open) { App.openProject(Number(open.dataset.projectOpen)); return; }

    const heroDel = t.closest('[data-hero-del]');
    if (heroDel) {
      Store.get('hero.images').splice(Number(heroDel.dataset.heroDel), 1); Store.save();
      App.renderCollage(); decorate($('#hero-collage'));
      return;
    }
    if (t.closest('[data-hero-add]')) {
      pick((url) => { Store.get('hero.images').push(url); Store.save(); App.renderCollage(); decorate($('#hero-collage')); });
      return;
    }

    const galAdd = t.closest('[data-gallery-add]');
    if (galAdd) {
      const i = Number(galAdd.dataset.galleryAdd);
      pick((url) => { const p = Store.data.projects[i]; (p.images = p.images || []).push(url); Store.save(); App.buildViewer(i); });
      return;
    }
    const galDel = t.closest('[data-gallery-del]');
    if (galDel) {
      const [i, g] = galDel.dataset.galleryDel.split('.').map(Number);
      Store.data.projects[i].images.splice(g, 1); Store.save(); App.buildViewer(i);
      return;
    }
  }, true);

  function focusText(node) {
    node.focus();
    const r = document.createRange(); r.selectNodeContents(node);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  function refresh() {
    App.rebuild();
    decorate(document);
  }

  document.addEventListener('change', (e) => {
    if (!App.editing) return;
    const sel = e.target.closest('[data-category-select]');
    if (sel) {
      const i = Number(sel.dataset.categorySelect);
      Store.data.projects[i].category = sel.value; Store.save();
      App.renderFilters();
      const card = sel.closest('.project'); if (card) card.dataset.category = sel.value;
      setStatus('Category changed.');
    }
  });

  /* ---- Panel ---------------------------------------------------------- */
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ep]');
    if (!b) return;
    const action = b.dataset.ep;
    if (action === 'download') { Store.exportFile(); setStatus('content.js downloaded. Replace the old file with it to keep your edits.'); }
    if (action === 'done') setEditing(false);
    if (action === 'add-project') {
      const cats = Store.data.categories || [];
      Store.data.projects.push({
        title: 'New Project',
        category: cats[0] || 'Branding',
        year: String(new Date().getFullYear()),
        text: 'Placeholder — describe the brief, your idea and what you made in two or three sentences.',
        cover: PLACEHOLDER,
        images: [PLACEHOLDER]
      });
      Store.save();
      App.filter = '*';
      refresh();
      const last = $$('#projects-list .project').pop();
      if (last) { last.scrollIntoView({ block: 'center' }); const tt = $('.project__title', last); if (tt) focusText(tt); }
      setStatus('Project added at the end. Click its texts to change them.');
    }
    if (action === 'reset') {
      if (confirm('Undo all edits and go back to the content.js file? This removes the edits saved in this browser.')) {
        Store.reset().then(() => { fillPanel(); refresh(); setStatus('Back to content.js.'); });
      }
    }
  });

  panel.addEventListener('input', (e) => {
    const c = e.target.dataset.color;
    if (c) { Store.data.colors[c] = e.target.value; Store.save(); App.applyColors(); }
    if (e.target.dataset.ep === 'title') { Store.data.meta.pageTitle = e.target.value; Store.save(); document.title = e.target.value; }
  });
  panel.addEventListener('change', (e) => {
    if (e.target.dataset.ep === 'categories') {
      Store.data.categories = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
      Store.save(); refresh();
    }
  });

  /* ---- Drag & drop: images and project order --------------------------- */
  let dragIndex = null;

  document.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.edit-chip--drag');
    if (handle && App.editing) handle.closest('.project').draggable = true;
  });

  document.addEventListener('dragstart', (e) => {
    const card = e.target.closest && e.target.closest('.project');
    if (!App.editing || !card || !card.draggable) return;
    dragIndex = Number(card.dataset.index);
    card.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'project');
  });
  document.addEventListener('dragend', (e) => {
    $$('.project').forEach((c) => { c.classList.remove('is-dragging', 'is-drag-over'); c.draggable = false; });
    dragIndex = null;
  });

  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

  document.addEventListener('dragover', (e) => {
    if (!App.editing) return;
    if (hasFiles(e)) {
      const box = e.target.closest && e.target.closest('.img-drop');
      e.preventDefault(); // stop the browser from opening the file
      $$('.img-drop.is-over').forEach((b) => b !== box && b.classList.remove('is-over'));
      if (box) { box.classList.add('is-over'); e.dataTransfer.dropEffect = 'copy'; }
      else e.dataTransfer.dropEffect = 'none';
      return;
    }
    if (dragIndex !== null) {
      const card = e.target.closest && e.target.closest('.project');
      if (!card) return;
      e.preventDefault();
      $$('.project.is-drag-over').forEach((c) => c !== card && c.classList.remove('is-drag-over'));
      if (Number(card.dataset.index) !== dragIndex) card.classList.add('is-drag-over');
    }
  });

  document.addEventListener('drop', (e) => {
    if (!App.editing) return;
    if (hasFiles(e)) {
      e.preventDefault();
      const box = e.target.closest && e.target.closest('.img-drop');
      $$('.img-drop.is-over').forEach((b) => b.classList.remove('is-over'));
      const img = box && $('[data-edit-img]', box);
      if (!img) return;
      const path = img.dataset.editImg;
      readImage(e.dataTransfer.files[0]).then((url) => setImage(path, url)).catch(() => setStatus('That file could not be read as an image.'));
      return;
    }
    if (dragIndex !== null) {
      const card = e.target.closest && e.target.closest('.project');
      if (!card) return;
      e.preventDefault();
      const to = Number(card.dataset.index);
      if (to !== dragIndex) {
        const arr = Store.data.projects;
        const [moved] = arr.splice(dragIndex, 1);
        arr.splice(to, 0, moved);
        Store.save();
        refresh();
        setStatus('Order changed.');
      }
      dragIndex = null;
    }
  });

  document.addEventListener('store:error', () => setStatus('Could not save in this browser. Download content.js to keep your edits.'));
  toggle.addEventListener('click', () => setEditing(!App.editing));
  renderToggle();
})();
