// Pure rules. One episode is one bake, and the seed picks the recipe (kernel seeds start at 1).
// Nothing is timed: the oven only moves on when the player waits.
(() => {
  // done: how the oven line describes a finished bake that does not turn golden.
  // need: scoops. mystery: the recipe card hides this one and shows only its job.
  // mix / bake: the [first, last] stir and wait that turn out well.
  const recipes = [
    { id: 'cookies', batter: 'light', mixKind: 'smooth', need: { flour: 2, sugar: 1, butter: 1, egg: 1 }, mystery: [], extra: [], mix: [3, 4], bake: [3, 4] },
    { id: 'muffins', batter: 'light', mixKind: 'lumpy', need: { flour: 2, sugar: 1, milk: 1, egg: 1, berries: 1, powder: 1 }, mystery: ['powder'], extra: ['cocoa'], mix: [2, 3], bake: [4, 5] },
    { id: 'brownies', batter: 'choc', mixKind: 'lumpy', done: 'crackly', need: { sugar: 2, cocoa: 1, flour: 1, butter: 1, egg: 2 }, mystery: ['egg'], extra: ['milk', 'yeast'], mix: [2, 3], bake: [3, 4] },
    { id: 'cupcakes', batter: 'light', mixKind: 'smooth', need: { flour: 2, butter: 1, egg: 1, milk: 1, powder: 1, sugar: 2 }, mystery: ['sugar'], extra: ['cocoa', 'berries'], mix: [3, 4], bake: [4, 5] },
    { id: 'bread', batter: 'dough', mixKind: 'knead', need: { flour: 3, milk: 1, sugar: 1, yeast: 1 }, mystery: ['yeast'], extra: ['egg', 'cocoa'], mix: [6, 8], bake: [5, 6] },
    { id: 'cake', batter: 'light', mixKind: 'smooth', need: { flour: 3, sugar: 2, milk: 1, butter: 1, egg: 2, powder: 1 }, mystery: ['egg', 'powder'], extra: ['yeast', 'cocoa'], mix: [3, 4], bake: [5, 6] },
    { id: 'chipcookies', batter: 'light', mixKind: 'smooth', need: { flour: 2, sugar: 1, egg: 1, chips: 2, butter: 1 }, mystery: ['butter'], extra: ['milk', 'cocoa'], mix: [3, 4], bake: [3, 4] },
    { id: 'banana_bread', batter: 'light', mixKind: 'lumpy', need: { flour: 2, butter: 1, egg: 1, banana: 2, powder: 1 }, mystery: ['powder'], extra: ['yeast', 'salt'], mix: [2, 3], bake: [5, 6] },
    { id: 'pretzels', batter: 'dough', mixKind: 'knead', need: { flour: 3, water: 1, butter: 1, yeast: 1, salt: 1 }, mystery: ['yeast', 'salt'], extra: ['powder', 'cocoa'], mix: [6, 8], bake: [4, 5] },
    { id: 'applecake', batter: 'light', mixKind: 'smooth', need: { flour: 2, butter: 1, apple: 2, powder: 1, sugar: 1, egg: 2 }, mystery: ['sugar', 'egg'], extra: ['yeast', 'salt'], mix: [3, 4], bake: [5, 6] },
    { id: 'gingerbread', batter: 'ginger', mixKind: 'smooth', done: 'firm', need: { flour: 3, sugar: 1, butter: 1, egg: 1, spice: 2 }, mystery: ['spice'], extra: ['salt', 'cocoa'], mix: [3, 4], bake: [3, 4] },
    { id: 'choccake', batter: 'choc', mixKind: 'smooth', done: 'firm', need: { flour: 3, sugar: 2, cocoa: 2, milk: 1, egg: 2, powder: 1 }, mystery: ['egg', 'powder'], extra: ['yeast', 'salt'], mix: [3, 4], bake: [5, 6] },
  ];
  const order = ['flour', 'sugar', 'butter', 'egg', 'milk', 'water', 'powder', 'yeast', 'salt', 'cocoa', 'chips', 'berries', 'banana', 'apple', 'spice'];
  const MAX = 4;
  const recipe = (S) => recipes[S.level];
  const shelf = (r) => order.filter((id) => r.need[id] || r.extra.includes(id));
  const zone = (n, [lo, hi]) => (n < lo ? 'under' : n > hi ? 'over' : 'good');
  // Ingredients with the wrong number of scoops. Mystery ones come first because they teach most.
  const misses = (S) => {
    const r = recipe(S);
    return shelf(r).filter((id) => (S.bowl[id] || 0) !== (r.need[id] || 0))
      .sort((a, b) => r.mystery.includes(b) - r.mystery.includes(a))
      .map((id) => ({ id, more: (S.bowl[id] || 0) < (r.need[id] || 0) }));
  };
  const over = (S, id) => (S.bowl[id] || 0) >= (recipe(S).need[id] || 0);

  window.GAME_RULES = {
    recipes, shelf, zone, misses,
    init(seed) {
      const level = (Math.max(1, Math.trunc(seed)) - 1) % recipes.length;
      return { level, stage: 'add', bowl: {}, added: [], stirs: 0, waits: 0, result: null };
    },
    // `listen` is the harness idle action: it reads the step aloud and changes nothing.
    actions(S) {
      const listen = { id: 'listen', idle: true };
      if (S.stage === 'add') return [
        ...shelf(recipe(S)).filter((id) => (S.bowl[id] || 0) < MAX).map((id) => ({ id: `add-${id}`, type: 'add', item: id })),
        ...(S.added.length ? [{ id: 'undo' }, { id: 'mix' }] : []), listen];
      if (S.stage === 'mix') return [...(S.stirs < 12 ? [{ id: 'stir' }] : []), ...(S.stirs ? [{ id: 'bake' }] : []), listen];
      return [...(S.waits < 9 ? [{ id: 'wait' }] : []), ...(S.waits ? [{ id: 'out' }] : []), listen];
    },
    apply(S, a) {
      if (a.item) { S.bowl[a.item] = (S.bowl[a.item] || 0) + 1; S.added.push(a.item); }
      else if (a.id === 'undo') S.bowl[S.added.pop()] -= 1;
      else if (a.id === 'mix') S.stage = 'mix';
      else if (a.id === 'stir') S.stirs += 1;
      else if (a.id === 'bake') S.stage = 'bake';
      else if (a.id === 'wait') S.waits += 1;
      else if (a.id === 'out') {
        const r = recipe(S), mix = zone(S.stirs, r.mix), bake = zone(S.waits, r.bake), missed = misses(S);
        S.stage = 'done';
        S.result = { missed, mix, bake, stars: (missed.length === 0) + (mix === 'good') + (bake === 'good') };
      }
    },
    // Two stars out of three opens the next recipe.
    status(S) { return S.stage !== 'done' ? 'playing' : S.result.stars >= 2 ? 'won' : 'lost'; },
    phase(S) { return S.stage; },
    progress(S) {
      if (S.stage === 'done') return S.result.stars / 3;
      const r = recipe(S), total = Object.values(r.need).reduce((a, b) => a + b, 0);
      const off = shelf(r).reduce((n, id) => n + Math.abs((S.bowl[id] || 0) - (r.need[id] || 0)), 0);
      const near = (n, [lo, hi]) => (n > hi ? 0 : Math.min(1, n / lo));
      return 0.9 * (Math.max(0, 1 - off / total) + near(S.stirs, r.mix) + near(S.waits, r.bake)) / 3;
    },
    tags(S, a) {
      const r = recipe(S);
      if (a.item) {
        const rule = { powder: 'K2', yeast: 'K2', egg: 'K3' }[a.item] || 'K1';
        return [`${rule}:${over(S, a.item) ? 'violate' : 'follow'}`];
      }
      if (a.id === 'mix') return misses(S).length ? ['K1:violate'] : ['K1:follow'];
      if (a.id === 'stir') return [S.stirs >= r.mix[1] ? 'K4:violate' : 'K4:follow'];
      if (a.id === 'bake') return [S.stirs < r.mix[0] ? 'K4:violate' : 'K4:follow'];
      if (a.id === 'wait') return [S.waits >= r.bake[1] ? 'K5:violate' : 'K5:follow'];
      if (a.id === 'out') return [zone(S.waits, r.bake) === 'good' ? 'K5:follow' : 'K5:violate'];
      return [];
    },
  };
})();
