// Run: node --test rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
globalThis.window = globalThis;
await import('./game/rules.js');
const R = globalThis.GAME_RULES;
const text = JSON.parse(readFileSync(new URL('./game/i18n/en.json', import.meta.url)));

const step = (S, id) => {
  const a = R.actions(S).find((x) => x.id === id);
  assert.ok(a, `${id} is legal in ${S.stage}`);
  R.apply(S, a);
};
function bake(level, { need = R.recipes[level].need, stirs, waits } = {}) {
  const r = R.recipes[level], S = R.init(level + 1);
  for (const [id, n] of Object.entries(need)) for (let i = 0; i < n; i++) step(S, `add-${id}`);
  step(S, 'mix');
  for (let i = 0; i < (stirs ?? r.mix[0]); i++) step(S, 'stir');
  step(S, 'bake');
  for (let i = 0; i < (waits ?? r.bake[0]); i++) step(S, 'wait');
  step(S, 'out');
  return S;
}

test('every recipe can win three stars at both ends of the good range', () => {
  R.recipes.forEach((r, i) => {
    assert.equal(bake(i).result.stars, 3);
    assert.equal(bake(i, { stirs: r.mix[1], waits: r.bake[1] }).result.stars, 3);
  });
});
test('each mistake costs exactly its own star', () => {
  R.recipes.forEach((r, i) => {
    assert.equal(bake(i, { stirs: r.mix[0] - 1 }).result.mix, 'under');
    assert.equal(bake(i, { stirs: r.mix[1] + 1 }).result.mix, 'over');
    assert.equal(bake(i, { waits: r.bake[0] - 1 }).result.bake, 'under');
    const burnt = bake(i, { waits: r.bake[1] + 1 });
    assert.equal(burnt.result.bake, 'over');
    assert.equal(burnt.result.stars, 2);
    assert.equal(R.status(burnt), 'won');
  });
});
test('a missing mystery food is the first thing the result explains', () => {
  R.recipes.forEach((r, i) => r.mystery.forEach((id) => {
    const need = { ...r.need }; delete need[id];
    assert.deepEqual(bake(i, { need }).result.missed[0], { id, more: true });
  }));
});
test('a chef bake wins with the right cups and spoons, and any mix that adds up', () => {
  R.recipes.forEach((r, i) => {
    const S = R.init(i + 1 + R.recipes.length);
    for (const [id, parts] of Object.entries(r.parts)) for (const { n, unit } of parts) {
      const tool = R.whole(r, id) ? null : r.tools.find((x) => R.parts(x)[0].unit === unit && R.parts(x)[0].n === (unit === 'T' ? 1 : n));
      if (tool) step(S, `pick-${tool}`);
      for (let k = 0; k < ('Tnp'.includes(unit) ? n : 1); k++) step(S, `add-${id}`);
    }
    assert.deepEqual(R.misses(S), [], r.id);
  });
  const S = R.init(1 + R.recipes.length);
  step(S, 'pick-.25c'); step(S, 'add-sugar'); step(S, 'add-sugar');
  assert.equal(S.bowl.sugar, R.recipes[0].tsp.sugar);
  step(S, 'pick-1t'); step(S, 'add-sugar');
  assert.ok(R.misses(S).some((m) => m.id === 'sugar' && !m.more));
  step(S, 'undo');
  assert.equal(S.bowl.sugar, R.recipes[0].tsp.sugar);
  const said = (q) => R.spoons(q).map((p) => Math.round(p.n * 100) / 100 + p.unit).join('+');
  assert.deepEqual([54, 18, 64, 1.25, 3].map(said), ['1c+2T', '0.25c+2T', '1.33c', '1.25t', '1T']);
});
test('undo gives back the last scoop', () => {
  const S = R.init(1);
  step(S, 'add-flour'); step(S, 'undo');
  assert.equal(S.bowl.flour, 0);
  assert.ok(!R.actions(S).some((a) => a.id === 'mix'));
});
test('every food and recipe has words and pictures', () => {
  for (const r of R.recipes) {
    assert.ok(text[`recipe.${r.id}`]);
    for (const p of [r.id, `${r.id}Oven`, `${r.id}Oops`, `${r.batter}Lumpy`, `${r.batter}Smooth`, ...R.shelf(r)]) {
      assert.ok(existsSync(new URL(`./game/assets/${p}.webp`, import.meta.url)), p);
    }
    for (const id of R.shelf(r)) assert.ok(text[`name.${id}`] && text[`job.${id}`], id);
  }
});
test('the card shows the amounts of the source recipe', () => {
  // Copied by hand from each source page, apart from the salt, vanilla and toppings on the take-home card.
  const source = {
    cookies: 'butter 1c, sugar 0.5c, egg 1n, flour 2c | 350 15-15',
    muffins: 'butter 0.5c, sugar 1c, egg 2n, powder 2t, flour 2c, milk 0.5c, berries 2.5c | 375 25-30',
    brownies: 'butter 1c, sugar 2.25c, egg 4n, cocoa 1c, flour 1c | 350 26-32',
    cupcakes: 'flour 1.5c, powder 1.5t, egg 2n, sugar 0.67c, butter 0.75c, milk 0.5c | 350 18-20',
    bread: 'flour 3c, milk 1c, butter 2T, sugar 2T, salt 1.25t, yeast 1p | 350 30-35',
    cake: 'flour 3c, powder 2t, sugar 2c, butter 1c, egg 4n, milk 1c | 350 40-50',
    chipcookies: 'flour 1c+2T, soda 0.25t, brownsugar 0.5c, butter 0.25c+2T, sugar 0.25c, egg 1n, chips 0.75c | 325 15-20',
    banana_bread: 'flour 2c, powder 2t, butter 0.75c, sugar 1c, egg 2n, banana 3n | 350 60-65',
    pretzels: 'yeast 1T, water 1.5c, sugar 1T, salt 1T, flour 4c | 425 13-15',
    applecake: 'flour 1c, powder 1t, butter 0.5c, sugar 0.67c, egg 2n, apple 2n | 350 40-40',
    gingerbread: 'butter 1c, brownsugar 2.5c, egg 2n, ginger 1T, cinnamon 2t, flour 4c | 350 9-12',
    choccake: 'flour 2c, cocoa 1c, powder 2t, soda 1t, butter 1c, sugar 2c, egg 4n, milk 1.33c | 350 40-45',
  };
  for (const r of R.recipes) {
    const foods = Object.entries(r.parts).map(([id, p]) => `${id} ${R.sum(p).map((x) => Math.round(x.n * 100) / 100 + x.unit).join('+')}`).join(', ');
    assert.equal(`${foods} | ${r.temp[0]} ${r.mins.join('-')}`, source[r.id], r.id);
    assert.ok(r.bake[0] <= r.bake[1], `${r.id}: a tap lands inside the real time`);
    for (const k of ['make', 'also', 'makes', 'pan']) assert.ok(`${k}.${r.id}` in text, `${k}.${r.id}`);
  }
});
test('no picture is left over', () => {
  const css = readFileSync(new URL('./game/style.css', import.meta.url), 'utf8');
  const used = new Set(['bowlEmpty', ...R.recipes.flatMap((r) => [r.id, `${r.id}Oven`, `${r.id}Oops`, `${r.batter}Lumpy`, `${r.batter}Smooth`, ...R.shelf(r)]), ...[...css.matchAll(/assets\/(\w+)\.webp/g)].map((m) => m[1])]);
  for (const f of readdirSync(new URL('./game/assets/', import.meta.url))) if (f.endsWith('.webp')) assert.ok(used.has(f.slice(0, -5)), f);
});
test('the offline copy holds every file the game ships', async () => {
  const on = {};
  let saved;
  Object.assign(globalThis, { self: globalThis, importScripts() {}, skipWaiting() {}, addEventListener: (type, f) => { on[type] = f; }, caches: { open: async () => ({ addAll: (list) => { saved = list; } }) } });
  await import('./game/sw.js');
  let done;
  on.install({ waitUntil: (p) => { done = p; } });
  await done;
  const skip = /LICENSE|manifest\.json|sw\.js|index\.html/;
  const shipped = readdirSync(new URL('./game/', import.meta.url), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split(/\/game\/+/)[1]).filter((f) => !skip.test(f));
  assert.deepEqual(saved.filter((f) => f !== './').sort(), shipped.sort());
});
test('text stays short: no sentence over 14 words', () => {
  for (const [k, v] of Object.entries(text)) for (const s of v.split(/[.!?|]/)) assert.ok(s.trim().split(/\s+/).length <= 14, `${k}: ${s}`);
});
