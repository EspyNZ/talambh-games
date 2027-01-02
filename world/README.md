# The World of Talambh

Read it at https://espynz.github.io/talambh-games/world/

Everything here is a **draft** and will change.

- `bible/`: the World Bible. Edit `world-bible.md`, then run `python3 world/build.py` to rebuild the page.
- `armies/`: the armies of each people. Edit `armies.md`, then run the same script.
- `map/`: the map. It has 349 places, eight ages, and layers for nations, cultures, roads and landmarks.
- `map/source/`: the scripts that draw the map. `places.py` holds every place and `data.py` the terrain and climate.

To redraw the map, copy `map/source/` to a working folder, make `view/t/` inside it, and run `render.py 3`, `compose.py`, `build_data.py`, `atlas.py` and `finish.py` in that order. They need numpy, scipy, numba, opencv-python, scikit-image and Pillow. Then copy the contents of `view/` over `map/`. Adding a place needs only the last three, unless it also needs a road or a clearing.

The map page uses Leaflet (BSD 2-Clause, see `map/leaflet-license.txt`). No licence has been set for the rest, so all rights are reserved.
