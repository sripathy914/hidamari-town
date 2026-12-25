# Hidamari 陽だまり町

A hand-painted Japanese town to explore in the browser: a small open-world adventure with people, traffic, buses and trains that all really work.
The Great Sky Koi fell asleep and it has been summer ever since. The player glides over the roofs with a paper umbrella, gathers 100 lights and rings four bells that bring the seasons back.
The town, textures, faces and people are made by code in `src/`. From elsewhere, all listed in `CREDITS.md`: the music and nature recordings (`assets/music`, `assets/sfx`) and the deer, stag and fox (`assets/model`, made by `tools/animals.mjs`).

- **Play:** open `dist/hidamari.html` in Chrome or Edge (double-click it). It is one file and works offline.
- **Build:** `node tools/build.mjs` writes `dist/hidamari.html`; add `--dev` for `dist/dev.html`, the version the test tools use.

## Where things are

| Folder | What |
|---|---|
| `src/paint` | brushes and the 38 painted surfaces (roofs, walls, signs, grass…) |
| `src/render` | engine and shaders: ink lines, shadows, sky, water, night light |
| `src/world` | the town: `plan.js` is the street plan with all places, stops and timetables; the rest builds it |
| `src/life` | people (rig, poses, looks, what they say), traffic, trains, animals, moving things |
| `src/game` | player, controls, what you can do, sound, the frame loop |
| `src/world/grand.js` | the great sights: mountain, pagoda, thousand-year cherry, river gate, festival, bells |
| `src/life/wonders.js` | Sky Koi, Suzu, Ferris wheel, balloons, deer, rising winds, lights, rings, sky lanterns |
| `src/game/story.js` | the story step by step (`s.step` 0 to 8), little films, the bells, the finale, where the lights lie |
| `src/game/quests.js` | the people who need something: kittens, races, letters, fishing, photos, deer, fireworks, Sada's lantern, Kayal's seasons |
| `src/trips` | the Adventure Club: `friends.js` (five friends and Mochi, how they follow, leap and glide), `club.js` (meeting them, going away, coming home, one trip from film to photo), `kit.js` (land, water, rocks, trees for far-away places), `places.js` (the list, in the order of the page and its umbrella colours) and one file for each place |
| `src/ui` | title, map, notebook, settings, photo mode |

## Rules the code follows

- x is east, z is south, y is up, in metres. Yaw 0 looks south and grows to the left. For people and vehicles local +x is their left.
- Traffic keeps left. Buses and trains open their doors on the left.
- Frames are shown on every 1st, 2nd or 3rd screen refresh, never in between, so movement stays even. The refresh rate is measured behind the loading screen and followed when the window moves to another monitor (`run`, `rate` and `pace` in `src/game/game.js`). "Auto" picture quality lowers the sharpness first, then the detail (`LEVELS`), and only then the frame rate.
- `node tools/serve.mjs` serves the finished file at http://localhost:5178.
- The map only takes you to places you have been to (setting `roam`, default off). After the story it takes you anywhere.
- Lights: 61 lie in the town (ids 0-20 climbs, trails and secrets, 28-67 roofs, tops and sky), 39 come from people. Secrets are never drawn on the map. Trails (`TRAILS` in `story.js`) are five tested ways over roofs; if houses move, run `tools/trails.json` again. Bells need 8, 18, 30 and 42 lights.
- Climbing: hold jump at a wall. `gripMax()` in `player.js` is 1 m plus 0.13 m for each light. Roofs are solid from the side and from below (`ground.eaves`); shop awnings are roofs marked `soft` (no camera collision, no lights on them).
- Jumps: 0.15 s of grace after a ledge, 0.17 s before landing. A dive stores height in `en` and the swoop gives less of it back than it cost, so gliding never gains height without wind.
- After the ending `story.year()` turns the season every morning at 5:00, and `quests.festival()` brings the friends to the river in the evening.

- Seasons are weights in the shaders (`uSeasA`, `uSeasB`); `E.turn(season, x, z, r)` lets a new one spread as a ring, `E.settle(season)` finishes it.
- Heights: `ground.floor(x, z, feet)` knows roofs and the lower river bank. Pass the real feet height, never a big number, or people land on roofs.

- A far-away place is one object: `land`, `build`, `props`, `setup`, `arrive` (the film), `stages` (each with `goal`, `on`, `each`, `offers`, `hint`, `chat`), `draw`, `photo`, `after`. `over` replaces sky and light colours; only names of existing uniforms work there. The town waits in memory and comes back at once.
- Menu pictures lie in `assets/pics` (`<place>.jpg`, `f-<friend>.jpg`) and are photographs of the game: `tools/thumbs.sh`.

## Checking a change

- `node tools/look.mjs <place> '[["a",[eye],[target],fov]]'` photographs a far-away place; `--play` lets a test player finish it (`tools/play/<place>.js`), `town1` to `town3` test the friends in town. `tools/tbench.json` measures the frame time of every place, `tools/recT0..2.json` record their sound.
- `node tools/unbound.mjs` lists names that are used but never made. Only browser names may be left.
- `node tools/shot.mjs views.json --prefix a_` photographs places without the game; `--game` runs the real game.
- `tools/jam0..3.json` run the town for ten minutes and report the longest wait of any car and any walker.
- `tools/gbench.json` measures frame times, `tools/rtA.json` and `rtB.json` count late frames in real time, the sound is recorded with `tools/rec*.json` (`recE` to `recH` without music) and judged with `python tools/listen.py out.jpg shots/*.wav`.
- The town must stay peaceful. The first version had cicadas, crickets, frogs, engine drones and an electronic shop tune, and the player rightly complained about the buzzing. So: no insects, no engines, no steady tones, no deep rumble. Without music the constant level is -51 to -60 dB(A), and `listen.py` should report no buzz above about -60 dB.
- `tools/helper.js` has `sim(seconds)`, which plays without drawing, so tests are fast. `story2`, `finale`, `race`, `quests` and `moves` play the whole story; `climb`, `trails`, `feel` and `people2` test climbing, spark trails, jumps and swoop, and Sada and Kayal's scenes; `recFly` records the gliding wind (about -47 dB(A) gliding, -43 in a dive); `real.json` counts frames in real time. Older tests need `--query "debug=1&skip=1"` (starts after the umbrella, in first person).
- `tools/film1.json` and `film2.json` make film strips of the player's movement.
