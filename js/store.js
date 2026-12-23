/* Content store: reads content.js, keeps browser edits (IndexedDB, so images fit),
   and exports a new content.js. */
(function () {
  const DB = 'sude-portfolio', STORE = 'kv', KEY = 'content';
  const fileContent = window.SITE_CONTENT || {};
  const fileJSON = JSON.stringify(fileContent);

  // Small hash so we know when content.js itself was replaced.
  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    return String(h);
  }
  const fileHash = hash(fileJSON);
  // Edit mode: switched on in content.js AND opened on your own computer
  // (from disk or localhost). On the published site it never shows.
  const isLocal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const editAllowed = !!(fileContent.settings && fileContent.settings.editMode) && isLocal;

  let data = JSON.parse(fileJSON);
  let hasLocalEdits = false;

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('no indexedDB'));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idb(mode, fn) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => { resolve(req && req.result); db.close(); };
      tx.onerror = () => { reject(tx.error); db.close(); };
    }));
  }

  const ready = (editAllowed
    ? idb('readonly', (s) => s.get(KEY)).catch(() => null)
    : Promise.resolve(null)
  ).then((saved) => {
    // Only use saved edits if they were made on top of this same content.js.
    if (saved && saved.base === fileHash && saved.data) {
      data = saved.data;
      hasLocalEdits = true;
    }
  });

  function parsePath(path) {
    return path.split('.').map((k) => (/^\d+$/.test(k) ? Number(k) : k));
  }
  function get(path) {
    return parsePath(path).reduce((o, k) => (o == null ? undefined : o[k]), data);
  }
  function set(path, value) {
    const keys = parsePath(path);
    const last = keys.pop();
    const target = keys.reduce((o, k) => o[k], data);
    target[last] = value;
    save();
  }

  let saveTimer = null;
  function save() {
    if (!editAllowed) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      idb('readwrite', (s) => s.put({ base: fileHash, data: JSON.parse(JSON.stringify(data)) }, KEY))
        .then(() => {
          hasLocalEdits = true;
          document.dispatchEvent(new CustomEvent('store:saved'));
        })
        .catch((e) => document.dispatchEvent(new CustomEvent('store:error', { detail: e })));
    }, 250);
  }

  function reset() {
    data = JSON.parse(fileJSON);
    hasLocalEdits = false;
    return idb('readwrite', (s) => s.delete(KEY)).catch(() => {});
  }

  function exportFile() {
    const header =
`/* ==========================================================================
   CONTENT.JS — all of the site's content lives in this one file.
   Exported from edit mode on ${new Date().toISOString().slice(0, 10)}.

   To keep your edits: replace the old content.js with this file.
   Before publishing: set "editMode": false in "settings" (just below).
   ========================================================================== */

`;
    const body = 'window.SITE_CONTENT = ' + JSON.stringify(data, null, 2) + ';\n';
    const blob = new Blob([header + body], { type: 'text/javascript' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'content.js';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  window.Store = {
    get data() { return data; },
    get, set, save, reset, exportFile, ready,
    editAllowed,
    get hasLocalEdits() { return hasLocalEdits; }
  };
})();
