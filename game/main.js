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
  const save = { stars: {}, set: { voice: true, sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, big: false } };
  try {
    const old = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const r of R.recipes) if ([1, 2, 3].includes(old.stars?.[r.id])) save.stars[r.id] = old.stars[r.id];
    for (const k in save.set) if (typeof old.set?.[k] === 'boolean') save.set[k] = old.set[k];
  } catch { /* storage is blocked or damaged: play with a fresh save */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ } };
  const starsOf = (i) => save.stars[R.recipes[i].id] || 0;
  const isOpen = (i) => i === 0 || starsOf(i - 1) >= 2;
  const still = () => save.set.calm || FAST;

  // ---- voice: reads the words and lights up each one -----------------------------------------
  const synth = window.speechSynthesis;
  const wordsHtml = (text) => text.split(' ').map((w) => `<span>${w}</span>`).join(' ');
  function speak(text, box) {
    if (!synth || FAST) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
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

  // Recipes snake back and forth: rows of six on a wide screen, rows of three on a tall one.
  function spot(i) {
    const at = (cols, top, bottom) => {
      const row = Math.floor(i / cols), n = i % cols, rows = Math.ceil(R.recipes.length / cols);
      const col = row % 2 ? cols - 1 - n : n;
      return [(col + 0.5) / cols * 100, top + (rows > 1 ? row / (rows - 1) : 0) * (bottom - top) + (n % 2 ? 4 : 0)];
    };
    const [wx, wy] = at(6, 31, 74), [tx, ty] = at(3, 19, 81);
    return `--wx:${wx}%;--wy:${wy}%;--tx:${tx}%;--ty:${ty}%`;
  }
  function drawMap() {
    show('map');
    const all = R.recipes.every((_, i) => starsOf(i) >= 2);
    $('map').innerHTML = `<svg id="path" aria-hidden="true"></svg>
      <header class="saybar"><h2 id="say" aria-live="polite"></h2></header>
      ${R.recipes.map((r, i) => {
        const name = t(`recipe.${r.id}`), open = isOpen(i);
        const note = open ? t('map.open', { stars: starsOf(i) }) : t('map.locked', { name: t(`recipe.${R.recipes[i - 1].id}`) });
        const next = open && !starsOf(i);
        return `<button class="node ${open ? '' : 'locked'} ${next ? 'next' : ''}" data-level="${i}" aria-label="${name}. ${note}" style="--c:${COLORS[i % 6]};${spot(i)}">
          <img src="${img(r.id)}" alt="">${open ? starRow(starsOf(i)) : '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'}
          <b>${name}</b></button>`;
      }).join('')}`;
    drawPath();
    // On a small screen the road is taller than the page, so start at the recipe to play next.
    $('map').querySelector('.next')?.scrollIntoView({ block: 'center' });
    say(t(all ? 'map.all' : 'map.say'));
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

  // ---- one bake ------------------------------------------------------------------------------
  const recipe = () => R.recipes[K.S.level];
  function begin(level) {
    K.api.reset(level + 1);
    show('bake'); render();
    const r = recipe();
    say(r.mystery.length ? t('say.mystery', { jobs: r.mystery.map((id) => t(`job.${id}`)).join(' ') }) : t('say.add'));
  }
  const EAR = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>';
  const ear = (attr) => `<button class="btn blue ear" ${attr} aria-label="${t('action.read')}">${EAR}<span>${t('action.read')}</span></button>`;
  const btn = (action, key, cls = '') => K.api.legalActions().some((a) => a.id === action)
    ? `<button class="btn ${cls}" data-ga-action="${action}">${t(key)}</button>` : '';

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
    const r = recipe(), total = Object.values(r.need).reduce((a, b) => a + b, 0);
    const kind = mixLook(S), full = r.mixKind === 'lumpy' ? 0.85 : 1;
    const smooth = kind === 'over' ? 1 : Math.min(1, S.stirs / r.mix[0]) * full;
    const layers = `<img src="${img('bowlEmpty')}" alt="">
      <img class="fill" src="${img(`${r.batter}Lumpy`)}" alt="" style="--r:${S.stage === 'add' ? Math.min(1, S.added.length / total) * 62 : 100}%">
      <img src="${img(`${r.batter}Smooth`)}" alt="" style="opacity:${S.stage === 'add' ? 0 : smooth};${kind === 'over' ? 'filter:saturate(.6) contrast(1.15) brightness(.88)' : ''}">`;
    const spin = `<span class="layers" style="transform:rotate(${S.stirs * 70}deg)">${layers}</span>`;
    return S.stage === 'mix' && S.stirs < 12
      ? `<button class="bowl ${S.stirs ? '' : 'glow'}" data-ga-action="stir" aria-label="${t(r.mixKind === 'knead' ? 'action.knead' : 'action.stir')}">${spin}</button>`
      : `<div class="bowl">${spin}</div>`;
  }

  function cardHtml(S) {
    const r = recipe();
    return `<aside class="card" style="--c:${COLORS[S.level % 6]}"><h3>${t('card.title')}</h3><ul>${Object.entries(r.need).map(([id, need]) => {
      const have = S.bowl[id] || 0, hidden = r.mystery.includes(id) && have < need, ok = have === need;
      const count = t('card.count', { have, need });
      return `<li class="${ok ? 'ok' : ''} ${have > need ? 'much' : ''} ${hidden ? 'mystery' : ''}">
        ${hidden ? '<em>?</em>' : `<img src="${img(id)}" alt="">`}
        <span>${hidden ? t(`job.${id}`) : t(`name.${id}`)}</span>
        <strong aria-label="${ok ? t('card.done') : count}">${ok ? '✓' : hidden && r.mystery.length ? `×${need}` : `${have}/${need}`}</strong></li>`;
    }).join('')}</ul></aside>`;
  }

  function resultHtml(S) {
    const r = recipe(), { missed, mix, bake, stars } = S.result, m = missed[0];
    const low = (id) => t(`name.${id}`).toLowerCase();
    const lines = [
      [!m, !m ? t('end.add.good') : m.more ? t('end.add.more', { name: low(m.id), job: t(`job.${m.id}`) }) : t('end.add.less', { name: low(m.id) })],
      [mix === 'good', t(`end.mix.${mix}`)], [bake === 'good', t(`end.bake.${bake}`)]];
    const won = stars >= 2, more = isOpen(S.level + 1) && S.level + 1 < R.recipes.length;
    const pic = `<img src="${img(m ? `${r.id}Oops` : r.id)}" alt="${t(`recipe.${r.id}`)}" style="filter:${bake === 'good' ? 'none' : bakeFilter(S)}">`;
    return `<div class="result"><div class="plate-wrap">${won ? `<button class="plate" id="plate" aria-label="${t('end.sprinkle')}">${pic}</button><p class="tip">${t('end.sprinkle')}</p>` : `<div class="plate">${pic}</div>`}</div>
      <div class="panel"><div role="img" aria-label="${t('end.stars', { stars })}">${starRow(stars)}</div>
      <ul class="why">${lines.map(([ok, text]) => `<li class="${ok ? 'ok' : ''}"><i aria-hidden="true">${ok ? '✓' : '↻'}</i>${text}</li>`).join('')}</ul>
      <div class="row">${won && more ? `<button class="btn big pink" data-go="${S.level + 1}">${t('action.next')}</button>` : ''}
      <button class="btn ${won ? 'blue' : 'big pink'}" data-go="${S.level}" data-ga-ui="restart" data-ga-restart>${t('action.again')}</button></div></div></div>`;
  }

  function render() {
    const S = K.S, r = recipe(), focus = document.activeElement?.dataset.gaAction;
    const steps = ['add', 'mix', 'bake'], now = steps.indexOf(S.stage);
    let body;
    if (S.stage === 'add') {
      const ready = !R.misses(S).length;
      body = `<div class="bench">${cardHtml(S)}${bowlHtml(S)}</div>
        <div class="shelf">${R.shelf(r).map((id) => {
          const inner = `<img src="${img(id)}" alt=""><b>${t(`name.${id}`)}</b>`;
          return K.api.legalActions().some((a) => a.item === id) ? `<button class="food" data-ga-action="add-${id}">${inner}</button>` : `<div class="food full">${inner}</div>`;
        }).join('')}</div>
        <div class="row">${btn('undo', 'action.undo', 'white')}${btn('mix', 'action.mix', ready ? 'big pink glow' : 'yellow')}</div>`;
    } else if (S.stage === 'mix') {
      body = `<div class="bench solo">${bowlHtml(S)}</div><div class="row">${btn('bake', 'action.bake', `big ${mixLook(S) === 'good' ? 'pink glow' : 'yellow'}`)}</div>`;
    } else if (S.stage === 'bake') {
      body = `<div class="bench solo"><div class="oven"><img src="${img(`${r.id}Oven`)}" alt="${t(`recipe.${r.id}`)}" style="filter:${bakeFilter(S)}"></div></div>
        <div class="row">${btn('wait', 'action.wait', 'big yellow')}${btn('out', 'action.out', 'big pink')}</div>`;
    } else body = resultHtml(S);
    $('bake').innerHTML = `<nav><button class="btn white" id="home">${t('action.map')}</button>
        <h2>${t(`recipe.${r.id}`)}</h2>
        <ol class="steps">${steps.map((s, i) => `<li class="${S.stage === 'done' || i < now ? 'past' : i === now ? 'now' : ''}" ${i === now ? 'aria-current="step"' : ''}>${t(`step.${s}`)}</li>`).join('')}</ol></nav>
      <div class="saybar"><p id="say" data-ga-feedback aria-live="polite">${wordsHtml(line)}</p>
        ${ear(S.stage === 'done' ? 'id="again"' : 'data-ga-action="listen"')}</div>
      <div class="stage ${S.stage}">${body}</div>`;
    if (focus) ($('bake').querySelector(`[data-ga-action="${focus}"]`) || $('bake').querySelector('.big, .food, [data-ga-action]'))?.focus({ preventScroll: true });
  }

  function lineFor(id) {
    const S = K.S, r = recipe();
    if (id === 'undo') return t('say.undo');
    if (S.stage === 'add') {
      const food = S.added.at(-1), have = S.bowl[food], need = r.need[food] || 0;
      const fact = `${t(`name.${food}`)}. ${t(`job.${food}`)}`;
      if (!need) return t('say.notcard', { name: t(`name.${food}`) });
      if (have > need) return t('say.much');
      if (!R.misses(S).length) return t('say.ready');
      return r.mystery.includes(food) && have === need ? t('say.found', { job: t(`job.${food}`) }) : fact;
    }
    if (S.stage === 'mix') {
      if (!S.stirs) return t(`say.mix.${r.mixKind}`);
      const z = mixLook(S);
      return t(z === 'good' ? `look.good.${r.mixKind}` : `look.${z}`);
    }
    if (S.stage === 'bake') return S.waits ? t(bakeLook(S)) : t('say.bake');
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
      const next = R.recipes[S.level + 1];
      if (S.result.stars >= 2) {
        if (before < 2 && next) text += ` ${t('end.unlock', { name: t(`recipe.${next.id}`) })}`;
        else if (R.recipes.every((_, i) => starsOf(i) >= 2)) text += ` ${t('map.all')}`;
        tones(523, 659, 784, 1047);
        if (!still()) sprinkle(document.body, innerWidth / 2, -40, 70, true);
      } else tones(440, 494);
    } else tones(...(from ? [520 + S.added.length * 35] : id === 'stir' ? [330 + S.stirs * 30] : id === 'wait' ? [392] : [523, 659]));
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
  const press = (on) => (e) => { const el = on ? e.target.closest('[data-ga-action]') : document.querySelector('[aria-pressed]'); if (on) el?.setAttribute('aria-pressed', 'true'); else el?.removeAttribute('aria-pressed'); };
  document.body.addEventListener('pointerdown', press(true));
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => setTimeout(press(false), 150));
  document.body.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    if (el.dataset.gaAction) return act(el.dataset.gaAction, el);
    if (el.dataset.go) return begin(Number(el.dataset.go));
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
      save.stars = {}; store(); applySettings(); $('settings').hidePopover(); synth?.cancel(); show('intro');
    }
  });
  addEventListener('resize', () => { if (screen === 'map') drawPath(); });
  addEventListener('pagehide', () => synth?.cancel());

  applySettings();
  K.api.reset(Number(params.get('seed')) || 1);
  window.__GA__ = K.api;
  if (params.has('seed')) begin(K.S.level);
})();
