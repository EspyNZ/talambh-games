# The Shattered Age: progress

A browser grand strategy game. Plain ES modules, no build step.
Play it locally: `python3 -m http.server` in this folder, then open `http://localhost:8000`.
It is kept off the public games site until ESPY says that it is ready.

## Where things are
- `src/data`: everything with a name or a number in it (peoples, techs, buildings, goods, wonders, units, the Talambh map). Change the lore here.
- `src/sim`: the whole game without any picture (maps, economy, war, diplomacy, missions, AI, battles). Runs in node.
- `src/view`: the 3D campaign map (`map.js`), the battlefield (`field.js`), figures, ships and towns (`models.js`), trees and grass (`leaves.js`), shapes and shading (`kit.js`).
- `src/ui`: title and people builder, top bar, panels, menus, saves. Every button is `data-a="action:args"`.
- `src/main.js`: the clock, pointer and keys, orders on the map, saving.
- `vendor`: three.js 0.188 and its licence.

## Built
Sections 1 to 6 of the design in a first version: settlements and their network, market, technology from the Dark Age to electric light,
people builder, advisers, missions, spies, diplomacy, World Council, unit and ship design, sieges, land and sea battles that
you can lead or leave to the captains, peace treaties, autosave and text saves, phone layout.

## Checked
Starting, building, recruiting, settling, marching, all menus, land, siege, sea and late battles, peace, save and load (slot and text),
and long campaigns run by the computer alone. Nobody has yet played a whole campaign by hand.

## Next
1. Balance and pacing after ESPY has played.
2. Sound.
3. More mission paths, landmarks and wonders. Longer campaign once the short one feels right.
4. Later, from section 7: religion, several species in one settlement, multiplayer.
