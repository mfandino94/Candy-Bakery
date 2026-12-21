// Loads the text table. Rules only emit stable ids, so another language is one more JSON file.
window.GAI18n = fetch(new URL('i18n/en.json', document.currentScript.src))
  .then((r) => { if (!r.ok) throw new Error(`Cannot load text: HTTP ${r.status}`); return r.json(); })
  .then((table) => {
    const t = (key, vars = {}) => {
      if (!Object.hasOwn(table, key)) throw new Error(`Missing text: ${key}`);
      return table[key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name]));
    };
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    return t;
  });
