// Run: node --test games/candy-bakery/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
test('text stays short: no sentence over 14 words', () => {
  for (const [k, v] of Object.entries(text)) for (const s of v.split(/[.!?]/)) assert.ok(s.trim().split(/\s+/).length <= 14, `${k}: ${s}`);
});
