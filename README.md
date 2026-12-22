# Candy Bakery

A baking game for children, made to be easy to read and easy to focus on.
Scoop, mix and bake twelve treats. Two of three stars open the next recipe.

## Play

With Node.js installed, run this in this folder and open the address it prints:

    npx serve game

Opening `index.html` by double-clicking does not work, because the browser blocks its text file.
Add `?seed=1` to `?seed=12` to the address to open a recipe directly.
Stars and settings are saved in the browser.

## Check the rules

    node --test rules.test.mjs

## Credits

- Built with [Game-Anything](https://github.com/HKUDS/Game-Anything). `game/ga-kernel.js` is theirs, under the MIT License in `game/ga-kernel.LICENSE.txt`.
- Lexend font, SIL Open Font License, in `game/fonts/LICENSE.txt`.
- Pictures made with Z-Image-Turbo in a local ComfyUI. Prompts and seeds are in `game/assets/manifest.json`.
