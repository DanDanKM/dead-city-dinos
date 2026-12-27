# Dead City Dinos

Ride Blaze. Save the city. Find out what happened! Felix's 3D dinosaur shooter and mystery, set in 2076: six worlds and one story. Built on the Croc Crossing engine with its own small 3D renderer. Play it at https://dandankm.github.io/dead-city-dinos/ The public page is `about.html`. The design is in `DESIGN.md`.

## Play it on this PC
```powershell
powershell -ExecutionPolicy Bypass -File tools\Serve-Local.ps1 -Port 8771
```
Then open http://localhost:8771/ in Chrome or Edge.

| | PC | iPad (hold it sideways) |
|---|---|---|
| Ride | arrow keys or WASD | left thumb |
| Look and aim up or down | mouse up or down (or I and K) | slide on the right side |
| Shoot | space bar | tap a baddie, or hold a finger on it to keep shooting. From age 7: hold 🎯 and slide to aim. Remi: the big 🎯 aims by itself |
| Spin round | X | tap the red button that shows who is behind you, or pull the left thumb right back |
| Fly | hold F | hold 🚀 |
| Climb | ride straight at the thick green vines | the same |
| Swim and dive | ride into the lake, hold C to dive | hold 🤿 |
| Open a door | E | ✋ |
| Change gun | 1, 2, 3 | tap the gun |
| Quick run | Q | 💨 |
| Torch | L | 🔦 |
| Mega roar (after the secret room) | R | 📢 |

## Files
| File | What |
|---|---|
| `modes/coach.js` | fits the game to each player: how hard it is, which tips they already know, quiet moments before something big, tap or stick aiming |
| `modes/brains.js` | the door puzzles, each with five levels |
| `content.js` | game data and every spoken line (strict JSON) |
| `gl.js` | the 3D renderer and shape builder |
| `models.js` | dinosaurs, people, slimes, spiders, guns, things to find |
| `comms.js` | the headset screen: faces of Tex Turbo, Doctor Priya Pixel, Kingston Volt and Sarge McThunder (who says what is `who` in `content.js`) |
| `scenes.js` | places, drawn as text maps: move a letter to move a building, relic or fire |
| `sound.js` | made-up sound effects and music |
| `modes/world.js` | the game: numbers for guns and baddies are at the top |
| `modes/map.js` | the world picker |
| `modes/beyond.js`, `modes/brains.js`, `modes/shop.js` | worlds 4 to 6, the door puzzles, the shop and museum |
| `sky.js`, `scenes2.js`, `models2.js` | day and night, the newer places and creatures |
| `about.html`, `press/` | the public game page and its pictures |
| `tools/Make-Release.ps1` | makes the download packages in `release\` |
| `engine.js` | shared engine: voices, profiles, settings, share, offline, levels |
| `test/bot.js` | robot player: open `?test=1`, run `G.botStart({ who: 'Felix' })`, read `window.__bot`; `G.moves('Felix')` checks climbing, swimming, flying and doors |

After changing `content.js` run `tools\Build-Lines.ps1`. Before publishing run `tools\Preflight.ps1` and bump `SHELL` in `sw.js`.

## Voices
Every line is voiced with ElevenLabs. `tools\Generate-Voices.ps1` makes only new or changed lines (costs credits; add `-DryRun` to see how many first, `-Only nova` for one character). Each character's voice is set in `tools\voices.json`; `tools\Make-Samples.ps1` makes samples to pick from.
