# Candy Bakery

A baking game for children, made to be easy to read and easy to focus on.
Measure, mix and bake twelve treats with real kitchen amounts. Two of three stars open the next recipe and win its real recipe card, to bake from at home with a grown-up.

## Play

With Node.js installed, run this in this folder and open the address it prints:

    npx serve game

Opening `index.html` by double-clicking does not work, because the browser blocks its text file.
Add `?seed=1` to `?seed=12` to the address to open a recipe directly.
Won recipes also offer "Measure it myself", where the player picks each cup and spoon. That is `?seed=13` to `?seed=24`.
Stars, crowns and settings are saved in the browser.

## Check the rules

    node --test rules.test.mjs

## Recipes

Amounts, oven heat and baking times come from published recipes. Each one is named and linked in `game/rules.js` and on its card. A test checks the amounts.
Gram weights use the [King Arthur Baking chart](https://www.kingarthurbaking.com/learn/ingredient-weight-chart), unless the recipe gives its own.

## Credits

- Built with [Game-Anything](https://github.com/HKUDS/Game-Anything). `game/ga-kernel.js` is theirs, under the MIT License in `game/ga-kernel.LICENSE.txt`.
- Lexend font, SIL Open Font License, in `game/fonts/LICENSE.txt`.
- Pictures made with Z-Image-Turbo in a local ComfyUI. Prompts and seeds are in `game/assets/manifest.json`.
