// Pure rules. One episode is one bake, and the seed picks the recipe (kernel seeds start at 1).
// Seeds after the last recipe are the same recipes again as a chef bake: the player picks the cup or spoon.
// A chef bake counts the bowl in teaspoons, and whole things such as eggs one by one.
// Nothing is timed: the oven only moves on when the player waits.
(() => {
  // measure: one entry per tap, as real kitchen amounts. c = cup, T = tablespoon, t = teaspoon, p = packet, n = whole.
  // mins: the real oven time. step: minutes per tap. temp: [F, C]. grams: weights the source gives itself.
  // done: how the oven line describes a finished bake that does not turn golden.
  // mystery: the recipe card hides this one and shows only its job. mix: the [first, last] stir that turns out well.
  const recipes = [
    { id: 'cookies', batter: 'light', mixKind: 'smooth', measure: { butter: '.5c .5c', sugar: '.5c', egg: '1n', flour: '1c 1c' }, mystery: [], extra: [], mix: [3, 4], temp: [350, 175], mins: [15, 15], step: 5, src: ["She's Not Cookin'", 'https://shesnotcookin.com/easy-butter-cookies-recipe/'] },
    { id: 'muffins', batter: 'light', mixKind: 'lumpy', measure: { butter: '.5c', sugar: '1c', egg: '2n', powder: '1t 1t', flour: '1c 1c', milk: '.5c', berries: '1c 1c .5c' }, mystery: ['powder'], extra: ['cocoa'], mix: [2, 3], temp: [375, 190], mins: [25, 30], step: 5, src: ['King Arthur Baking', 'https://www.kingarthurbaking.com/recipes/famous-department-store-blueberry-muffins-recipe'] },
    { id: 'brownies', batter: 'choc', mixKind: 'smooth', done: 'crackly', measure: { butter: '.5c .5c', sugar: '1c 1c .25c', egg: '2n 2n', cocoa: '1c', flour: '1c' }, mystery: ['egg'], extra: ['milk', 'yeast'], mix: [2, 3], temp: [350, 175], mins: [26, 32], step: 10, grams: { butter: 230, sugar: 450, cocoa: 85, flour: 125 }, src: ['Live Well Bake Often', 'https://www.livewellbakeoften.com/homemade-fudgy-brownies/'] },
    { id: 'cupcakes', batter: 'light', mixKind: 'smooth', measure: { flour: '1c .5c', powder: '1t .5t', egg: '2n', sugar: '.333c .333c', butter: '.5c .25c', milk: '.5c' }, mystery: ['sugar'], extra: ['cocoa', 'berries'], mix: [3, 4], temp: [350, 175], mins: [18, 20], step: 5, src: ['Food Network Kitchen', 'https://www.foodnetwork.com/recipes/food-network-kitchen/go-to-vanilla-cupcakes-3338835'] },
    { id: 'bread', batter: 'dough', mixKind: 'knead', rest: true, measure: { flour: '1c 1c 1c', milk: '1c', butter: '1T 1T', sugar: '1T 1T', salt: '1t .25t', yeast: '1p' }, mystery: ['yeast'], extra: ['egg', 'cocoa'], mix: [6, 8], temp: [350, 175], mins: [30, 35], step: 10, src: ["King Arthur's Sandwich Bread, on Food.com", 'https://www.food.com/recipe/king-arthurs-sandwich-bread-361337'] },
    { id: 'cake', batter: 'light', mixKind: 'smooth', measure: { flour: '1c 1c 1c', powder: '1t 1t', sugar: '1c 1c', butter: '.5c .5c', egg: '2n 2n', milk: '1c' }, mystery: ['egg', 'powder'], extra: ['yeast', 'cocoa'], mix: [3, 4], temp: [350, 175], mins: [40, 50], step: 10, src: ["Land O'Lakes", 'https://www.landolakes.com/recipe/6236/becky-s-butter-cake/'] },
    { id: 'chipcookies', batter: 'light', mixKind: 'smooth', measure: { flour: '1c 2T', soda: '.25t', brownsugar: '.5c', butter: '.25c 2T', sugar: '.25c', egg: '1n', chips: '.5c .25c' }, mystery: ['soda'], extra: ['milk'], mix: [3, 4], temp: [325, 165], mins: [15, 20], step: 5, src: ["America's Test Kitchen Kids", 'https://www.americastestkitchen.com/recipes/15366-kids-chocolate-chip-cookies'] },
    { id: 'banana_bread', batter: 'light', mixKind: 'lumpy', measure: { flour: '1c 1c', powder: '1t 1t', butter: '.5c .25c', sugar: '1c', egg: '2n', banana: '1n 1n 1n' }, mystery: ['powder'], extra: ['yeast', 'salt'], mix: [2, 3], temp: [350, 175], mins: [60, 65], step: 15, grams: { flour: 250, butter: 175, sugar: 200 }, src: ['The Bake School', 'https://bakeschool.com/banana-bread-without-baking-soda/'] },
    { id: 'pretzels', batter: 'dough', mixKind: 'knead', measure: { yeast: '1T', water: '1c .5c', sugar: '1T', salt: '1T', flour: '1c 1c 1c 1c' }, mystery: ['yeast'], extra: ['powder', 'cocoa'], mix: [4, 6], temp: [425, 220], mins: [13, 15], step: 5, src: ['An Oregon Cottage', 'https://anoregoncottage.com/easy-no-knead-no-rise-soft-pretzels-kid/'] },
    { id: 'applecake', batter: 'light', mixKind: 'smooth', measure: { flour: '1c', powder: '1t', butter: '.5c', sugar: '.333c .333c', egg: '2n', apple: '1n 1n' }, mystery: ['sugar', 'egg'], extra: ['yeast', 'salt'], mix: [3, 4], temp: [350, 175], mins: [40, 40], step: 10, src: ['Once Upon a Chef', 'https://www.onceuponachef.com/recipes/french-apple-cake.html'] },
    { id: 'gingerbread', batter: 'ginger', mixKind: 'smooth', done: 'firm', measure: { butter: '.5c .5c', brownsugar: '1c 1c .5c', egg: '2n', ginger: '1T', cinnamon: '1t 1t', flour: '1c 1c 1c 1c' }, mystery: ['ginger'], extra: ['yeast', 'cocoa'], mix: [3, 4], temp: [350, 175], mins: [9, 12], step: 3, grams: { brownsugar: 500 }, src: ['Baker Bettie', 'https://bakerbettie.com/gingerbread-cookies-without-molasses/'] },
    { id: 'choccake', batter: 'choc', mixKind: 'smooth', done: 'firm', measure: { flour: '1c 1c', cocoa: '1c', powder: '1t 1t', soda: '1t', butter: '.5c .5c', sugar: '1c 1c', egg: '2n 2n', milk: '1c .333c' }, mystery: ['egg'], extra: [], mix: [3, 4], temp: [350, 175], mins: [40, 45], step: 10, src: ['Rich Chocolate Cake, on Food.com', 'https://www.food.com/recipe/rich-chocolate-cake-23389'] },
  ];
  // What one tap adds when a food is not on the card.
  const spare = { milk: '.5c', cocoa: '.25c', yeast: '1p', berries: '.5c', powder: '1t', egg: '1n', salt: '1t' };
  const parts = (text) => text.split(' ').map((p) => { const [, n, unit] = p.match(/^([\d.]+)(\w)$/); return { n: Number(n), unit }; });
  const tsp = ({ n, unit }) => Math.round(n * ({ c: 48, T: 3 }[unit] || 1) * 4) / 4;
  const TOOLS = ['1c', '.5c', '.333c', '.25c', '1T', '1t', '.5t', '.25t'];
  for (const r of recipes) {
    r.parts = Object.fromEntries(Object.entries(r.measure).map(([id, text]) => [id, parts(text)]));
    r.need = Object.fromEntries(Object.entries(r.parts).map(([id, p]) => [id, p.length]));
    r.tsp = Object.fromEntries(Object.entries(r.parts).map(([id, p]) => [id, p.reduce((n, x) => n + tsp(x), 0)]));
    r.tools = TOOLS.filter((x) => !/3|\.5t|\.25t/.test(x) || Object.values(r.measure).join(' ').split(' ').includes(x));
    r.bake = [Math.ceil(r.mins[0] / r.step), Math.floor(r.mins[1] / r.step)];
  }
  // The measure that tap number k (from 0) adds. Taps past the card repeat its last measure.
  const part = (r, id, k) => { const p = r.parts[id] || parts(spare[id]); return p[Math.min(k, p.length - 1)]; };
  // Adds up measures of the same unit: [1 cup, 1/4 cup] is one entry, [1 cup, 2 tablespoons] is two.
  const sum = (list) => list.reduce((out, p) => {
    const same = out.find((o) => o.unit === p.unit);
    if (same) same.n += p.n; else out.push({ ...p });
    return out;
  }, []);
  // Teaspoons as a cook would say them: 54 is 1 cup and 2 tablespoons.
  const spoons = (q) => {
    const rest = q % 48, cup = rest % 16 ? Math.floor(rest / 12) * 12 : rest, left = rest - cup;
    return [{ n: (q - left) / 48, unit: 'c' }, { n: Math.floor(left / 3), unit: 'T' }, { n: left % 3, unit: 't' }].filter((p) => p.n);
  };
  const need = (S) => (S.chef ? recipe(S).tsp : recipe(S).need);
  const whole = (r, id) => 'np'.includes(part(r, id, 0).unit);
  // What the next tap adds to the bowl.
  const size = (S, id) => (S.chef && !whole(recipe(S), id) ? tsp(parts(S.tool)[0]) : 1);
  const order = ['flour', 'sugar', 'brownsugar', 'butter', 'egg', 'milk', 'water', 'powder', 'soda', 'yeast', 'salt', 'cocoa', 'chips', 'berries', 'banana', 'apple', 'ginger', 'cinnamon'];
  const room = (S, id) => (S.bowl[id] || 0) < (need(S)[id] || 0) + 2;
  const recipe = (S) => recipes[S.level];
  const shelf = (r) => order.filter((id) => r.need[id] || r.extra.includes(id));
  const zone = (n, [lo, hi]) => (n < lo ? 'under' : n > hi ? 'over' : 'good');
  // Ingredients with the wrong number of scoops. Mystery ones come first because they teach most.
  const misses = (S) => {
    const r = recipe(S);
    return shelf(r).filter((id) => (S.bowl[id] || 0) !== (need(S)[id] || 0))
      .sort((a, b) => r.mystery.includes(b) - r.mystery.includes(a))
      .map((id) => ({ id, more: (S.bowl[id] || 0) < (need(S)[id] || 0) }));
  };
  const over = (S, id) => (S.bowl[id] || 0) + size(S, id) > (need(S)[id] || 0);

  window.GAME_RULES = {
    recipes, shelf, zone, misses, part, sum, parts, spoons, need, whole,
    init(seed) {
      const n = Math.max(1, Math.trunc(seed)) - 1, level = n % recipes.length;
      return { level, chef: Math.floor(n / recipes.length) % 2 === 1, tool: '1c', stage: 'add', bowl: {}, added: [], took: [], stirs: 0, waits: 0, result: null };
    },
    // `listen` is the harness idle action: it reads the step aloud and changes nothing.
    actions(S) {
      const listen = { id: 'listen', idle: true };
      if (S.stage === 'add') return [
        ...(S.chef ? recipe(S).tools.map((x) => ({ id: `pick-${x}`, tool: x })) : []),
        ...shelf(recipe(S)).filter((id) => room(S, id)).map((id) => ({ id: `add-${id}`, type: 'add', item: id })),
        ...(S.added.length ? [{ id: 'undo' }, { id: 'mix' }] : []), listen];
      if (S.stage === 'mix') return [...(S.stirs < 12 ? [{ id: 'stir' }] : []), ...(S.stirs ? [{ id: 'bake' }] : []), listen];
      return [...(S.waits < recipe(S).bake[1] + 4 ? [{ id: 'wait' }] : []), ...(S.waits ? [{ id: 'out' }] : []), listen];
    },
    apply(S, a) {
      if (a.tool) S.tool = a.tool;
      else if (a.item) { const n = size(S, a.item); S.bowl[a.item] = (S.bowl[a.item] || 0) + n; S.added.push(a.item); S.took.push(n); }
      else if (a.id === 'undo') S.bowl[S.added.pop()] -= S.took.pop();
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
      const r = recipe(S), total = Object.values(need(S)).reduce((a, b) => a + b, 0);
      const off = shelf(r).reduce((n, id) => n + Math.abs((S.bowl[id] || 0) - (need(S)[id] || 0)), 0);
      const near = (n, [lo, hi]) => (n > hi ? 0 : Math.min(1, n / lo));
      return 0.9 * (Math.max(0, 1 - off / total) + near(S.stirs, r.mix) + near(S.waits, r.bake)) / 3;
    },
    tags(S, a) {
      const r = recipe(S);
      if (a.item) {
        const rule = { powder: 'K2', soda: 'K2', yeast: 'K2', egg: 'K3' }[a.item] || 'K1';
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
