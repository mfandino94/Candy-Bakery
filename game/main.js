// View: three screens (intro, map, bake) drawn from the rules state, plus voice, sounds and saved stars.
(async () => {
  const t = await window.GAI18n;
  const R = window.GAME_RULES, K = window.GAKernel(R);
  const params = new URLSearchParams(location.search), FAST = params.has('fast');
  const $ = (id) => document.getElementById(id);
  const img = (name) => `assets/${name}.webp`;
  const COLORS = ['#ff7eb6', '#ffd23f', '#5fd3bc', '#ff9f5a', '#b79cf7', '#6cc5ff'];

  // ---- saved stars and settings -------------------------------------------------------------
  const KEY = 'candy-bakery:v1';
  const save = { stars: {}, gold: {}, real: {}, set: { voice: true, sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, big: false } };
  try {
    const old = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const r of R.recipes) if ([1, 2, 3].includes(old.stars?.[r.id])) save.stars[r.id] = old.stars[r.id];
    for (const k of ['gold', 'real']) for (const r of R.recipes) if (old[k]?.[r.id] === true) save[k][r.id] = true;
    for (const k in save.set) if (typeof old.set?.[k] === 'boolean') save.set[k] = old.set[k];
  } catch { /* storage is blocked or damaged: play with a fresh save */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ } };
  const starsOf = (i) => save.stars[R.recipes[i].id] || 0;
  const isOpen = (i) => i === 0 || starsOf(i - 1) >= 2;
  const still = () => save.set.calm || FAST;

  // ---- kitchen amounts -----------------------------------------------------------------------
  // Written the way measuring cups are printed: 2 1/4 cups.
  function number(n) {
    const whole = Math.floor(n + 0.01), rest = n - whole;
    const f = [[0.25, '1/4'], [1 / 3, '1/3'], [0.5, '1/2'], [2 / 3, '2/3'], [0.75, '3/4']].find(([v]) => Math.abs(v - rest) < 0.02)?.[1];
    return [whole || '', f].filter(Boolean).join(' ');
  }
  const amount = (list, id) => list.map(({ n, unit }) => `${number(n)} ${t(`unit.${unit === 'n' ? id : unit}`).split('|')[n > 1.01 ? 1 : 0]}`).join(' and ');
  const total = (r, id) => (r.parts[id] ? amount(R.sum(r.parts[id]), id) : '');
  const inBowl = (S, id) => amount(R.whole(recipe(), id) ? [{ n: S.bowl[id], unit: R.part(recipe(), id, 0).unit }] : R.spoons(S.bowl[id]), id);
  const minutes = (r) => { const [a, b] = r.mins; return t(a === b ? 'bake.one' : 'bake.range', { a, b }); };
  // Grams in one cup, from the King Arthur Baking ingredient weight chart. Milk and water are in milliliters.
  const CUP = { flour: 120, sugar: 198, brownsugar: 213, butter: 227, cocoa: 84, chips: 170, berries: 142, milk: 240, water: 240 };
  function metric(r, id) {
    const p = r.parts[id];
    if (r.grams?.[id]) return `${r.grams[id]} g`;
    if (!CUP[id] || (id !== 'butter' && !p.some((x) => x.unit === 'c'))) return '';
    return `${Math.round(p.reduce((n, x) => n + x.n * CUP[id] / (x.unit === 'T' ? 16 : 1), 0) / 5) * 5} ${id === 'milk' || id === 'water' ? 'ml' : 'g'}`;
  }
  // A cup for cups, a big spoon for tablespoons, a small spoon for teaspoons.
  const tool = (unit) => unit === 'c' ? '<svg class="tool" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h13l-1.5 13h-10zM16 8h6"/></svg>'
    : 'Tt'.includes(unit) ? `<svg class="tool" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="7" cy="12" rx="${unit === 'T' ? 6 : 3.6}" ry="${unit === 'T' ? 5 : 3}"/><path d="M${unit === 'T' ? 13 : 10.6} 12h${unit === 'T' ? 10 : 9}"/></svg>` : '';

  // ---- voice: reads the words and lights up each one -----------------------------------------
  const synth = window.speechSynthesis;
  const wordsHtml = (text) => text.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  // Some voices read 1/4 as a date. Each word stays one word, so the lit word still matches.
  const PART = { '1/4': 'one-quarter', '1/3': 'one-third', '1/2': 'one-half', '2/3': 'two-thirds', '3/4': 'three-quarters' };
  const aloud = (text) => text.replace(/(\d+ )?(\d\/\d)/g, (_, n, f) => (n ? `${n}and-${PART[f].replace('one', 'a')}` : PART[f]));
  function speak(words, box) {
    if (!synth || FAST) return;
    synth.cancel();
    const text = aloud(words), u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.9;
    const spans = box ? [...box.querySelectorAll('span')] : [];
    const light = (i) => spans.forEach((s, n) => s.classList.toggle('lit', n === i));
    u.onboundary = (e) => light(text.slice(0, e.charIndex).split(' ').length - 1);
    u.onend = u.onerror = () => light(-1);
    synth.speak(u);
  }
  let line = '';
  function say(text) {
    line = text;
    const box = $('say');
    if (box) box.innerHTML = wordsHtml(text);
    if (save.set.voice) speak(text, box);
  }

  // ---- sounds --------------------------------------------------------------------------------
  let audio;
  function tones(...notes) {
    if (!save.set.sound || FAST) return;
    try {
      audio ||= new AudioContext();
      audio.resume();
      notes.forEach((hz, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.11;
        o.type = 'triangle'; o.frequency.value = hz;
        g.gain.setValueAtTime(0.12, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
        o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.26);
      });
    } catch { /* no audio device */ }
  }

  // ---- screens -------------------------------------------------------------------------------
  let screen = 'intro';
  function show(name) {
    screen = name;
    for (const id of ['intro', 'map', 'bake']) $(id).hidden = id !== name;
    // Map and bake both own a #say line, so only the open screen may stay in the page.
    for (const id of ['map', 'bake']) if (id !== name) $(id).replaceChildren();
    document.querySelectorAll('body > .sprinkle, body > .flying').forEach((el) => el.remove());
    scrollTo(0, 0);
  }
  const starRow = (n) => `<span class="stars" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;

  const HEART = '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7-10 13z"/></svg>';
  const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19h18l1.5-12-6 4.5L12 4l-4.5 7.5L1.5 7z"/></svg>';

  // Recipes snake back and forth: rows of six on a wide screen, rows of three on a tall one.
  function spot(i) {
    const at = (cols, top, bottom) => {
      const row = Math.floor(i / cols), n = i % cols, rows = Math.ceil(R.recipes.length / cols);
      const col = row % 2 ? cols - 1 - n : n;
      return [(col + 0.5) / cols * 100, top + (rows > 1 ? row / (rows - 1) : 0) * (bottom - top) + (n % 2 ? 4 : 0)];
    };
    const [wx, wy] = at(6, 30, 70), [tx, ty] = at(3, 19, 81);
    return `--wx:${wx}%;--wy:${wy}%;--tx:${tx}%;--ty:${ty}%`;
  }
  function drawMap() {
    show('map');
    const all = R.recipes.every((_, i) => starsOf(i) >= 2), crowns = R.recipes.every((r) => save.gold[r.id]);
    $('map').innerHTML = `<svg id="path" aria-hidden="true"></svg>
      <header class="saybar"><h2 id="say" aria-live="polite"></h2></header>
      ${R.recipes.map((r, i) => {
        const name = t(`recipe.${r.id}`), open = isOpen(i);
        const gold = save.gold[r.id], note = open ? `${t('map.open', { stars: starsOf(i) })} ${gold ? t('map.crown') : ''} ${save.real[r.id] ? t('map.real') : ''}` : t('map.locked', { name: t(`recipe.${R.recipes[i - 1].id}`) });
        const next = open && !starsOf(i);
        return `<button class="node ${open ? '' : 'locked'} ${next ? 'next' : ''} ${gold ? 'gold' : ''}" data-level="${i}" aria-label="${name}. ${note}" style="--c:${COLORS[i % 6]};${spot(i)}">
          ${gold ? CROWN : ''}${save.real[r.id] ? HEART : ''}<img src="${img(r.id)}" alt="">${open ? starRow(starsOf(i)) : '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'}
          <b>${name}</b></button>`;
      }).join('')}`;
    drawPath();
    if (earned().length) $('map').insertAdjacentHTML('beforeend', `<button class="btn yellow" id="cards">${t('action.book')}</button>`);
    // On a small screen the road is taller than the page, so start at the recipe to play next.
    $('map').querySelector('.next')?.scrollIntoView({ block: 'center' });
    say(t(crowns ? 'map.crowns' : all ? 'map.all' : 'map.say'));
  }
  // A winding road of candy tiles through the middle of every recipe button.
  function drawPath() {
    const svg = $('path');
    if (!svg) return;
    const box = $('map').getBoundingClientRect();
    const at = [...$('map').querySelectorAll('.node img')].map((n) => { const b = n.getBoundingClientRect(); return [b.x + b.width / 2 - box.x, b.y + b.height / 2 - box.y]; });
    const d = at.map(([x, y], i) => {
      if (!i) return `M${x} ${y}`;
      const [px, py] = at[i - 1];
      return Math.abs(y - py) > Math.abs(x - px) ? `C${px} ${(py + y) / 2} ${x} ${(py + y) / 2} ${x} ${y}` : `C${(px + x) / 2} ${py} ${(px + x) / 2} ${y} ${x} ${y}`;
    }).join('');
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = `<path d="${d}" fill="none"/>`;
    const p = svg.firstChild, len = p.getTotalLength(), w = 34;
    let tiles = '';
    for (let s = 0, i = 0; s <= len; s += w + 3, i++) {
      const a = p.getPointAtLength(s), b = p.getPointAtLength(Math.min(len, s + 1)), c = p.getPointAtLength(Math.max(0, s - 1));
      const deg = Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI;
      tiles += `<g transform="translate(${a.x} ${a.y}) rotate(${deg})"><rect x="${-w / 2}" y="-25" width="${w}" height="50" rx="9" fill="${COLORS[i % 6]}"/><rect x="${-w / 2 + 4}" y="-21" width="${w - 8}" height="11" rx="5" fill="#fff" opacity=".45"/></g>`;
    }
    svg.innerHTML = tiles;
  }

  // ---- real recipe cards ---------------------------------------------------------------------
  const earned = () => R.recipes.map((_, i) => i).filter((i) => starsOf(i) >= 2);
  const listOf = (key) => t(key).split('|').filter(Boolean);
  const ticks = {};
  let fresh = null; // the recipe whose heart just changed, so the map can be drawn again and show it
  // Floury hands cannot wake a phone, so the screen stays on while a card is open.
  let awake;
  async function keepAwake() {
    try { awake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here: the screen dims as usual */ }
    if (!$('book').open) awake?.release();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && $('book').open) keepAwake(); });
  function openBook(i) {
    const r = R.recipes[i], box = $('book'), steps = listOf(`make.${r.id}`), also = listOf(`also.${r.id}`), foods = Object.keys(r.need);
    // Ticks stay while the game is open, so closing the card does not lose the place. A finished card starts fresh.
    if (!ticks[i] || ticks[i].size === steps.length + also.length + foods.length) ticks[i] = new Set();
    const tick = (key, inner) => `<li><button class="do" data-step="${i}:${key}" aria-pressed="${ticks[i].has(key)}">${inner}</button></li>`;
    box.innerHTML = `<div class="book-top"><h2>${t('book.title')}</h2><button class="btn white" id="shut">${t('action.close')}</button></div>
      <div class="tabs">${earned().map((n) => `<button class="tab" data-card="${n}" ${n === i ? 'aria-current="true"' : ''}><img src="${img(R.recipes[n].id)}" alt="">${t(`recipe.${R.recipes[n].id}`)}</button>`).join('')}</div>
      <article class="real" style="--c:${COLORS[i % 6]}">
        <header><img src="${img(r.id)}" alt=""><div><h1>${t(`recipe.${r.id}`)}</h1><dl>
          ${[['makes', t(`makes.${r.id}`)], ['oven', `${r.temp[0]}°F (${r.temp[1]}°C)`], ['time', minutes(r)], ['pan', t(`pan.${r.id}`)]].map(([k, v]) => `<div><dt>${t(`book.${k}`)}</dt><dd>${v}</dd></div>`).join('')}</dl></div></header>
        <section class="safe"><h3>${t('book.safe')}</h3>${ear('id="hear"')}<ul>${listOf('safe').map((s) => `<li>${s}</li>`).join('')}</ul></section>
        <section><h3>${t('book.need')}</h3><p class="tip">${t('book.tip')}</p><ul class="amounts">${foods.map((id) => tick(id, `<img src="${img(id)}" alt=""><span><b>${total(r, id)}</b> ${'egg banana apple'.includes(id) ? '' : t(`name.${id}`).toLowerCase()}${metric(r, id) ? ` <small>${metric(r, id)}</small>` : ''}</span>`)).join('')}</ul>
          ${also.length ? `<h3>${t('book.also')}</h3><ul class="amounts">${also.map((s, n) => tick(`also${n}`, `<span>${s}</span>`)).join('')}</ul>` : ''}
          <p>${t('book.level')} ${r.parts.butter?.some((p) => p.n === 0.5) ? t('book.stick') : ''}</p></section>
        <section><h3>${t('book.steps')}</h3><ol>${steps.map((s, n) => {
          const hand = s[0] === '*', text = s.replace('*', '');
          return tick(`step${n}`, `<i aria-hidden="true"></i><span>${text}${hand ? ` <em>${t('book.hand')}</em>` : ''}</span>`);
        }).join('')}</ol></section>
        <button class="btn big pink" id="baked" data-recipe="${r.id}">${t(save.real[r.id] ? 'book.baked' : 'action.baked')}</button>
        <p class="src">${t('book.src')} <a href="${r.src[1]}" target="_blank" rel="noopener">${r.src[0]}</a></p>
      </article>${window.top === window.self ? `<button class="btn blue" id="print">${t('action.print')}</button>` : ''}`;
    if (!box.open) { box.showModal(); keepAwake(); }
    box.scrollTop = 0;
    box.querySelector('.tab[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  $('book').addEventListener('close', () => {
    synth?.cancel(); awake?.release();
    if (screen === 'map' && fresh !== null) { drawMap(); $('map').querySelector(`[data-level="${fresh}"]`).scrollIntoView({ block: 'center' }); }
    fresh = null;
  });

  // ---- one bake ------------------------------------------------------------------------------
  const recipe = () => R.recipes[K.S.level];
  function begin(level, chef) {
    K.api.reset(level + 1 + (chef ? R.recipes.length : 0));
    show('bake'); render();
    const r = recipe();
    say(chef ? t('say.chef') : r.mystery.length ? t('say.mystery', { jobs: r.mystery.map((id) => t(`job.${id}`)).join(' ') }) : t('say.add'));
  }
  const EAR = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>';
  const ear = (attr) => `<button class="btn blue ear" ${attr} aria-label="${t('action.read')}">${EAR}<span>${t('action.read')}</span></button>`;
  const btn = (action, key, cls = '', vars) => K.api.legalActions().some((a) => a.id === action)
    ? `<button class="btn ${cls}" data-ga-action="${action}">${t(key, vars)}</button>` : '';

  function mixLook(S) { return R.zone(S.stirs, recipe().mix); }
  function bakeLook(S) {
    const r = recipe(), z = R.zone(S.waits, r.bake);
    if (z === 'over') return 'look.dark';
    if (z === 'good') return `look.${r.done || 'golden'}`;
    return S.waits === r.bake[0] - 1 ? 'look.nearly' : 'look.raw';
  }
  // Pale before the good time, true color during it, darker with every wait after it.
  function bakeFilter(S) {
    const [lo, hi] = recipe().bake, f = Math.min(1, S.waits / lo), burn = Math.max(0, S.waits - hi);
    return burn ? `brightness(${Math.max(0.42, 0.75 - burn * 0.12)}) saturate(${Math.max(0.3, 0.9 - burn * 0.2)})`
      : `brightness(${1.35 - 0.35 * f}) saturate(${0.35 + 0.65 * f})`;
  }

  function bowlHtml(S) {
    const r = recipe(), need = Object.entries(R.need(S));
    const fill = need.reduce((sum, [id, n]) => sum + Math.min(1, (S.bowl[id] || 0) / n), 0) / need.length;
    const kind = mixLook(S), full = r.mixKind === 'lumpy' ? 0.85 : 1;
    const smooth = kind === 'over' ? 1 : Math.min(1, S.stirs / r.mix[0]) * full;
    const layers = `<img src="${img('bowlEmpty')}" alt="">
      <img class="fill" src="${img(`${r.batter}Lumpy`)}" alt="" style="--r:${S.stage === 'add' ? fill * 62 : 100}%">
      <img src="${img(`${r.batter}Smooth`)}" alt="" style="opacity:${S.stage === 'add' ? 0 : smooth};${kind === 'over' ? 'filter:saturate(.6) contrast(1.15) brightness(.88)' : ''}">`;
    const spin = `<span class="layers" style="transform:rotate(${S.stirs * 70}deg)">${layers}</span>`;
    return S.stage === 'mix' && S.stirs < 12
      ? `<button class="bowl ${S.stirs ? '' : 'glow'}" data-ga-action="stir" aria-label="${t(r.mixKind === 'knead' ? 'action.knead' : 'action.stir')}">${spin}</button>`
      : `<div class="bowl">${spin}</div>`;
  }

  function cardHtml(S) {
    const r = recipe();
    return `<aside class="card" style="--c:${COLORS[S.level % 6]}"><h3>${t('card.title')}</h3><ul>${Object.entries(R.need(S)).map(([id, need]) => {
      const have = S.bowl[id] || 0, hidden = !S.chef && r.mystery.includes(id) && have < need, ok = have === need;
      const count = S.chef ? t('card.count', { have: have ? inBowl(S, id) : 0, need: total(r, id) }) : t('card.count', { have, need });
      return `<li class="${ok ? 'ok' : ''} ${have > need ? 'much' : ''} ${hidden ? 'mystery' : ''} ${S.chef ? 'level' : ''}" style="--f:${Math.min(100, have / need * 100)}%">
        ${hidden ? '<em>?</em>' : `<img src="${img(id)}" alt="">`}
        <span>${hidden ? t(`job.${id}`) : t(`name.${id}`)}<small>${total(r, id)}</small></span>
        <strong aria-label="${ok ? t('card.done') : count}">${ok ? '✓' : S.chef ? (have > need ? '!' : '') : `${have}/${need}`}</strong></li>`;
    }).join('')}</ul></aside>`;
  }

  function resultHtml(S) {
    const r = recipe(), { missed, mix, bake, stars } = S.result, m = missed[0];
    const low = (id) => t(`name.${id}`).toLowerCase();
    const lines = [
      [!m, !m ? t('end.add.good') : m.more ? t('end.add.more', { name: low(m.id), total: total(r, m.id), job: t(`job.${m.id}`) }) : r.need[m.id] ? t('end.add.less', { name: low(m.id), total: total(r, m.id) }) : t('end.add.none', { name: t(`name.${m.id}`) })],
      [mix === 'good', t(`end.mix.${mix}`)], [bake === 'good', t(`end.bake.${bake}`, { mins: minutes(r) })]];
    const won = stars >= 2, more = isOpen(S.level + 1) && S.level + 1 < R.recipes.length;
    const pic = `<img src="${img(m ? `${r.id}Oops` : r.id)}" alt="${t(`recipe.${r.id}`)}" style="filter:${bake === 'good' ? 'none' : bakeFilter(S)}">`;
    return `<div class="result"><div class="plate-wrap">${won ? `<button class="plate" id="plate" aria-label="${t('end.sprinkle')}">${pic}</button><p class="tip">${t('end.sprinkle')}</p>` : `<div class="plate">${pic}</div>`}</div>
      <div class="panel"><div role="img" aria-label="${t('end.stars', { stars })}">${starRow(stars)}</div>
      <ul class="why">${lines.map(([ok, text]) => `<li class="${ok ? 'ok' : ''}"><i aria-hidden="true">${ok ? '✓' : '↻'}</i>${text}</li>`).join('')}</ul>
      <div class="row">${won && more ? `<button class="btn big pink" data-go="${S.level + 1}">${t('action.next')}</button>` : ''}
      <button class="btn ${won ? 'blue' : 'big pink'}" data-go="${S.level}" ${S.chef ? 'data-chef' : ''} data-ga-ui="restart" data-ga-restart>${t('action.again')}</button>${won ? `<button class="btn yellow" data-card="${S.level}">${t('action.card')}</button>` : ''}</div></div></div>`;
  }

  function render() {
    const S = K.S, r = recipe(), focus = document.activeElement?.dataset.gaAction;
    const steps = ['add', 'mix', 'bake'], now = steps.indexOf(S.stage);
    let body;
    if (S.stage === 'add') {
      const ready = !R.misses(S).length;
      body = `<div class="bench">${cardHtml(S)}${bowlHtml(S)}</div>
        ${S.chef ? `<div class="tools">${r.tools.map((x) => {
          const [p] = R.parts(x);
          return `<button class="scoop" data-ga-action="pick-${x}" ${S.tool === x ? 'aria-current="true"' : ''} style="--s:${0.55 + 0.45 * p.n}">${tool(p.unit)}<b>${amount([p]).replace(/ (\w+)$/, ' <span>$1</span>')}</b></button>`;
        }).join('')}</div>` : ''}
        <div class="shelf">${R.shelf(r).map((id) => {
          const next = R.part(r, id, S.bowl[id] || 0);
          const inner = `<img src="${img(id)}" alt="">${S.chef ? '' : tool(next.unit)}<b>${t(`name.${id}`)}</b>${S.chef && !R.whole(r, id) ? '' : `<small>${amount([S.chef ? { ...next, n: 1 } : next], id)}</small>`}`;
          return K.api.legalActions().some((a) => a.item === id) ? `<button class="food" data-ga-action="add-${id}">${inner}</button>` : `<div class="food full">${inner}</div>`;
        }).join('')}</div>
        <div class="row">${!S.added.length && starsOf(S.level) >= 2 ? `<button class="btn ${S.chef ? 'white' : 'yellow'}" data-go="${S.level}" ${S.chef ? '' : 'data-chef'}>${t(S.chef ? 'action.easy' : 'action.chef')}</button>` : ''}${btn('undo', 'action.undo', 'white')}${btn('mix', 'action.mix', ready ? 'big pink glow' : 'yellow')}</div>`;
    } else if (S.stage === 'mix') {
      body = `<div class="bench solo">${bowlHtml(S)}</div><div class="row">${btn('bake', 'action.bake', `big ${mixLook(S) === 'good' ? 'pink glow' : 'yellow'}`)}</div>`;
    } else if (S.stage === 'bake') {
      body = `<div class="bench solo"><div class="oven"><img src="${img(`${r.id}Oven`)}" alt="${t(`recipe.${r.id}`)}" style="filter:${bakeFilter(S)}"><b class="clock">${S.waits ? t('bake.clock', { n: S.waits * r.step }) : t('bake.zero')}</b></div></div>
        <div class="row">${btn('wait', 'action.wait', 'big yellow', { n: r.step })}${btn('out', 'action.out', 'big pink')}</div>`;
    } else body = resultHtml(S);
    $('bake').innerHTML = `<nav><button class="btn white" id="home">${t('action.map')}</button>
        <h2>${t(`recipe.${r.id}`)}</h2>
        <ol class="steps">${steps.map((s, i) => `<li class="${S.stage === 'done' || i < now ? 'past' : i === now ? 'now' : ''}" ${i === now ? 'aria-current="step"' : ''}>${t(`step.${s}`)}</li>`).join('')}</ol></nav>
      <div class="saybar"><p id="say" data-ga-feedback aria-live="polite">${wordsHtml(line)}</p>
        ${ear(S.stage === 'done' ? 'id="again"' : 'data-ga-action="listen"')}</div>
      <div class="stage ${S.stage} ${S.chef ? 'chef' : ''}">${body}</div>`;
    if (focus) ($('bake').querySelector(`[data-ga-action="${focus}"]`) || $('bake').querySelector('.big, .food, [data-ga-action]'))?.focus({ preventScroll: true });
  }

  function lineFor(id) {
    const S = K.S, r = recipe();
    if (id === 'undo') return t('say.undo');
    if (id.startsWith('pick-')) return `${amount(R.parts(id.slice(5)))}.`;
    if (S.stage === 'add') {
      const food = S.added.at(-1), have = S.bowl[food], need = R.need(S)[food] || 0;
      const name = t(`name.${food}`), job = t(`job.${food}`);
      const fact = have === need && (S.chef || need > 1) ? t('say.total', { name, total: total(r, food), job })
        : S.chef ? t('say.have', { name, have: inBowl(S, food), total: total(r, food) }) : t('say.part', { name, amount: amount([R.part(r, food, have - 1)], food), job });
      if (!need) return t('say.notcard', { name: t(`name.${food}`) });
      if (have > need) return t('say.much');
      if (!R.misses(S).length) return t('say.ready');
      return !S.chef && r.mystery.includes(food) && have === need ? t('say.found', { job: t(`job.${food}`) }) : fact;
    }
    if (S.stage === 'mix') {
      if (!S.stirs) return t(`say.mix.${r.mixKind}`);
      const z = mixLook(S);
      return t(z === 'good' ? `look.good.${r.mixKind}` : `look.${z}`);
    }
    if (S.stage === 'bake') return S.waits ? t(bakeLook(S)) : `${r.rest ? `${t('say.rest')} ` : ''}${t('say.bake', { f: r.temp[0], mins: minutes(r) })}`;
    return t(`end.${S.result.stars}`);
  }

  // ---- candy sprinkles -----------------------------------------------------------------------
  function sprinkle(host, x, y, n, fall) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'sprinkle';
      s.style.cssText = `left:${x + (Math.random() - 0.5) * (fall ? innerWidth : 90)}px;top:${y + (Math.random() - 0.5) * (fall ? 40 : 70)}px;background:${COLORS[i % 6]};rotate:${Math.random() * 180}deg`;
      host.append(s);
      if (fall) s.animate([{ translate: '0 0' }, { translate: `0 ${innerHeight + 80}px` }], { duration: 1500 + Math.random() * 1500, easing: 'ease-in' }).onfinish = () => s.remove();
    }
  }
  function fly(from, food) {
    const to = $('bake').querySelector('.bowl').getBoundingClientRect(), el = document.createElement('img');
    el.src = img(food); el.className = 'flying'; el.alt = '';
    el.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.width}px`;
    document.body.append(el);
    el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(.35)`, opacity: 0.6 }], { duration: 380, easing: 'ease-in' }).onfinish = () => el.remove();
  }

  // ---- one place where every rule step reaches the screen ------------------------------------
  let before = 0;
  K.on((ev) => {
    if (screen !== 'bake') { if (ev === 'step') show('bake'); else return; }
    if (ev !== 'step') return render();
    const S = K.S;
    if (S.stage === 'done') {
      const id = recipe().id;
      before = starsOf(S.level);
      save.stars[id] = Math.max(before, S.result.stars);
      if (!save.stars[id]) delete save.stars[id];
      if (S.chef && S.result.stars === 3) save.gold[id] = true;
      store();
      scrollTo(0, 0);
    }
    render();
  });

  function act(id, el) {
    if (id === 'listen') { speak(line, $('say')); K.api.step(id); return; }
    const from = id.startsWith('add-') && el.getBoundingClientRect();
    if (!K.api.step(id)) return;
    const S = K.S;
    let text = lineFor(id);
    if (S.stage === 'done') {
      if (S.chef && S.result.stars === 3) text += ` ${t('end.crown')}`;
      const next = R.recipes[S.level + 1];
      if (S.result.stars >= 2) {
        if (before < 2 && next) text += ` ${t('end.unlock', { name: t(`recipe.${next.id}`) })}`;
        else if (!S.chef && R.recipes.every((_, i) => starsOf(i) >= 2)) text += ` ${t('map.all')}`;
        tones(523, 659, 784, 1047);
        if (!still()) sprinkle(document.body, innerWidth / 2, -40, 70, true);
      } else tones(440, 494);
    } else tones(...(from ? [520 + Math.min(20, S.added.length) * 35] : id.startsWith('pick-') ? [440] : id === 'stir' ? [330 + S.stirs * 30] : id === 'wait' ? [392] : [523, 659]));
    if (from && !still()) fly(from, id.slice(4));
    if (id === 'stir' && !still()) $('bake').querySelector('.layers')?.animate([{ transform: `rotate(${(S.stirs - 1) * 70}deg)` }, { transform: `rotate(${S.stirs * 70}deg)` }], { duration: 450, easing: 'ease-out' });
    say(text);
  }

  // ---- settings ------------------------------------------------------------------------------
  function applySettings() {
    document.documentElement.classList.toggle('calm', save.set.calm);
    document.documentElement.classList.toggle('bigtext', save.set.big);
    $('settings').innerHTML = `${Object.keys(save.set).map((k) => `<button class="toggle" role="switch" aria-checked="${save.set[k]}" data-set="${k}">${t(`set.${k}`)}<i></i></button>`).join('')}
      <button class="btn white" id="wipe">${t('action.reset')}</button>`;
  }

  // Show the press at once, even for buttons that only speak.
  const press = (on) => (e) => { const el = on ? e.target.closest('[data-ga-action]') : document.querySelector('[data-ga-action][aria-pressed]'); if (on) el?.setAttribute('aria-pressed', 'true'); else el?.removeAttribute('aria-pressed'); };
  document.body.addEventListener('pointerdown', press(true));
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => setTimeout(press(false), 150));
  document.body.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    if (el.dataset.gaAction) return act(el.dataset.gaAction, el);
    if (el.dataset.card) return openBook(Number(el.dataset.card));
    if (el.id === 'cards') return openBook(earned().at(-1));
    if (el.id === 'shut') return $('book').close();
    if (el.id === 'print') return print();
    if (el.classList.contains('do')) {
      const [i, n] = el.dataset.step.split(':'), on = !ticks[i].has(n);
      ticks[i][on ? 'add' : 'delete'](n);
      el.setAttribute('aria-pressed', on);
      return speak(el.textContent.replace(el.querySelector('small')?.textContent, '').trim());
    }
    if (el.id === 'hear') return speak(listOf('safe').join(' '));
    if (el.id === 'baked') {
      const id = el.dataset.recipe, on = !save.real[id];
      if (on) save.real[id] = true; else delete save.real[id];
      store(); fresh = R.recipes.findIndex((r) => r.id === id);
      el.textContent = t(on ? 'book.baked' : 'action.baked');
      if (!on) return;
      tones(523, 659, 784, 1047);
      if (!still()) sprinkle($('book'), innerWidth / 2, -40, 70, true);
      return speak(t('book.baked'));
    }
    if (el.dataset.go) return begin(Number(el.dataset.go), 'chef' in el.dataset);
    if (el.dataset.level) {
      const i = Number(el.dataset.level);
      if (isOpen(i)) { tones(523, 659); return begin(i); }
      tones(300); return say(t('map.locked', { name: t(`recipe.${R.recipes[i - 1].id}`) }));
    }
    if (el.dataset.set) {
      const k = el.dataset.set;
      save.set[k] = !save.set[k];
      store(); applySettings();
      if (k === 'voice' && !save.set.voice) synth?.cancel();
      if (screen === 'map') drawPath();
      return $('settings').querySelector(`[data-set="${k}"]`).focus();
    }
    if (el.id === 'plate') {
      const b = el.getBoundingClientRect();
      if (el.querySelectorAll('.sprinkle').length < 300) sprinkle(el, (e.clientX || b.x + b.width / 2) - b.x, (e.clientY || b.y + b.height / 2) - b.y, 12);
      return tones(700 + Math.random() * 400);
    }
    if (el.id === 'play') { tones(523, 659, 784); return Object.keys(save.stars).length ? drawMap() : begin(0); }
    if (el.id === 'read') return speak([...$('intro').querySelectorAll('[data-i18n]:not(button)')].map((n) => n.textContent).join(' '));
    if (el.id === 'home') return drawMap();
    if (el.id === 'again') return speak(line, $('say'));
    if (el.id === 'wipe') {
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = t('action.resetSure'); return; }
      save.stars = {}; save.gold = {}; save.real = {}; store(); applySettings(); $('settings').hidePopover(); synth?.cancel(); show('intro');
    }
  });
  addEventListener('resize', () => { if (screen === 'map') drawPath(); });
  addEventListener('pagehide', () => synth?.cancel());

  // Only the game's own site can be installed, not a copy shown inside another page.
  if (window.top === window.self) navigator.serviceWorker?.register('sw.js').catch(() => { /* the game plays on without the offline copy */ });
  applySettings();
  K.api.reset(Number(params.get('seed')) || 1);
  window.__GA__ = K.api;
  if (params.has('seed')) begin(K.S.level, K.S.chef);
})();
