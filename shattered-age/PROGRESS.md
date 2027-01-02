# The Shattered Age: progress

A browser grand strategy game. Plain ES modules, no build step. Serve this folder and open `index.html`.
It is kept off the public games site until ESPY says that it is ready.

## Built
- `src/data`: everything with a name or a number in it (peoples, techs, buildings, goods, wonders, units). Change the lore here.
- `src/sim`: the whole game without any picture (maps, economy, war, diplomacy, missions, AI, battles). Runs in node.
- `src/view`: the 3D campaign map.

## Next
1. `index.html` and `src/ui`: title and civ builder, panels, menus, notices.
2. Battle screen on top of `src/sim/battle.js`.
3. Saves (autosave and text code).
4. Playtest in a browser, publish a private link.
