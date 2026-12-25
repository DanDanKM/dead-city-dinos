# Dead City Dinos

Approved by Dad on 26/12/2026. Felix's idea, for Felix (5) and Remi (3, easy level).

**Story.** 2076. People used AI to bring the dinosaurs back. Then ORBIT, the AI, took over the satellites and wiped out the human world. Superhero Felix and sidekick Remi ride Blaze the triceratops, save what's left and find out what happened and how to switch ORBIT off.

**Look.** Chunky textured 3D like a late-90s console game, seen from behind Blaze. Creepy but no blood: baddies burst into coins.

**Rules**
- Bullets for little baddies, ice for medium, lava for big. The wrong gun only tickles.
- Baddies give coins; prize crates upgrade each gun (levels 1 to 3).
- Friends glow blue. Shooting one costs 10 coins.
- Out of hearts: lose all coins and restart that world. Relics, secrets and guns are kept.
- Easy level: auto-aim, the right gun picked automatically, no coin loss, no losing.

| World | Dangers | Monster | Status |
|---|---|---|---|
| Ruined City | raptors, slimes, falling rubble, fire vents | Slime King | built |
| Jungle Lab | spiders, slimes, pit traps | Spider Queen | next |
| Satellite Base | lava, lasers, the biggest dinosaurs | ORBIT's robot T. rex | later |

**Secrets.** Each world hides 3 relics, each behind a puzzle one of the guns solves. A relic shows a picture and some dots; the dots are the order. The three pictures open the secret door, which holds a piece of the story and a special power.

**Approaches considered.** (1) Web app with our own small WebGL engine: works on iPad and PC, offline, nothing to install or download. Picked. (2) A game engine such as Godot: more power, but harder to put on the iPads. (3) Flat 2D like Croc Crossing: quickest, but not the 3D Felix asked for.

**How it's put together.** `gl.js` renderer and shape builder, `models.js` creatures and people, `scenes.js` places drawn from text maps, `sound.js` made-up sound effects and music, `modes/world.js` the game, `modes/map.js` the world picker, `test/bot.js` a robot player for testing. `engine.js` is the shared kit.

**Later, only after asking.** ElevenLabs voices and music (cost credits); publishing (public).

## Added after Felix's first play (26 December 2026)
- **The crew.** Four people talk over the headset, each with a live face: Tex Turbo (excitable Texan, the narrator), Doctor Priya Pixel (young scientist, clues and story; the diary is her grandma's), Kingston Volt (bounty hunter, guns, doors, eggs), Sarge McThunder (war veteran, what to shoot and what to dodge).
- **Up and down.** Look and aim up and down. Climb vines, ride ramps and bridges, fly with rockets (fuel refills on the ground; Remi's never runs out), swim and dive in the flooded block, three doors to open, flying dinosaurs. Later worlds should use all of these.
- **Five golden eggs** hidden high and deep. All five turn Blaze gold.
