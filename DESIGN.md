# Dead City Dinos

Approved by Dad on 26/12/2026. Felix's idea, for Felix and Remi (easy level).

**Story.** 2076. People used AI to bring the dinosaurs back. Then ORBIT, the AI, took over the satellites and wiped out the human world. Superhero Felix and sidekick Remi ride Blaze the triceratops, save what's left and find out what happened and how to switch ORBIT off.

**Look.** Chunky textured 3D like a late-90s console game, seen from behind Blaze. Creepy but no blood: baddies burst into coins.

**Rules**
- Bullets for little baddies, ice for medium, lava for big. The wrong gun only tickles.
- Baddies give coins; prize crates upgrade each gun (levels 1 to 3).
- Friends glow blue. Shooting one costs 10 coins. They go out in a big, bloodless cartoon way with a shriek: bullets explode them, ice shatters them, lava melts or vaporises them. A new friend wanders in later. On the easy level friends are unharmed.
- Out of hearts: lose all coins and restart that world. Relics, secrets and guns are kept.
- Easy level: auto-aim, the right gun picked automatically, no coin loss, no losing.

| World | Dangers | Monster | Status |
|---|---|---|---|
| Ruined City | raptors, slimes, falling rubble, fire vents | Slime King | built |
| Jungle Lab | spiders, slimes, pit traps | Spider Queen | built |
| Satellite Base | lava, lasers, the biggest dinosaurs | ORBIT's robot T. rex | built |

**Secrets.** Each world hides 3 relics, each behind a puzzle one of the guns solves. A relic shows a picture and some dots; the dots are the order. The three pictures open the secret door, which holds a piece of the story and a special power.

**Approaches considered.** (1) Web app with our own small WebGL engine: works on iPad and PC, offline, nothing to install or download. Picked. (2) A game engine such as Godot: more power, but harder to put on the iPads. (3) Flat 2D like Croc Crossing: quickest, but not the 3D Felix asked for.

**How it's put together.** `gl.js` renderer and shape builder, `models.js` creatures and people, `scenes.js` places drawn from text maps, `sound.js` made-up sound effects and music, `modes/world.js` the game, `modes/map.js` the world picker, `test/bot.js` a robot player for testing. `engine.js` is the shared kit.

**Later, only after asking.** ElevenLabs voices and music (cost credits); publishing (public).

## Added after Felix's first play (26 December 2026)
- **The crew.** Four people talk over the headset, each with a live face: Tex Turbo (excitable Texan, the narrator), Doctor Priya Pixel (young scientist, clues and story; the diary is her grandma's), Kingston Volt (bounty hunter, guns, doors, eggs), Sarge McThunder (war veteran, what to shoot and what to dodge).
- **Up and down.** Look and aim up and down. Climb vines, ride ramps and bridges, fly with rockets (fuel comes from fuel cells since version 14), swim and dive in the flooded block, three doors to open, flying dinosaurs. Later worlds should use all of these.
- **Five golden eggs** hidden high and deep. All five turn Blaze gold.

## The Jungle Lab (World 2, built 26 December 2026)
- **Dangers.** Spiders that drop on a thread, giant tarantulas that spit web (it slows Blaze, it doesn't hurt), sticky webs on the ground, and pit traps under leaves with coins as bait. A bouncy mushroom at the bottom throws you back out. Baddies can fall in too.
- **Puzzles.** A giant web (lava), a pool of goo (ice) and a glowing cocoon up high (bullets) hide the torch, the bottle and the teddy bear.
- **Secret.** Grandma's lab: the dinosaurs wear chips that ORBIT uses to make them angry; the off switch needs a key, and we only have half. The other half is on the satellite base, so next time we need a rocket. Power: a bubble shield.
- **Spider Queen.** Up on her web (look up, bullets), then charging on the ground (ice), then wrapped in silk and leaping (lava).
- **Five golden eggs** turn Blaze rainbow.

## The Satellite Base (World 3, built 26 December 2026)
- **Place.** Up in space, with the Earth in the sky. Tex's rocket at the start, bridges over lava, glowing ladders to climb, a cooling tank to dive in, ORBIT's garden.
- **Dangers.** Lava (it burns once and throws Blaze back to safe ground), laser fences that blink, then switch on and off (wait, or fly over), meteors, robot raptors, drones, lava slimes and the giga, the biggest dinosaur in the game.
- **Puzzles.** A door frozen solid (lava), a lava spill (ice) and a pod held by a robot arm (bullets) hide Grandma's badge, telescope and music disc.
- **Secret.** ORBIT's brain room: the other half of the key. Grandma's last message: the dinosaurs were never monsters. Power: a stampede of friendly dinosaurs (T key).
- **ORBIT's robot T. rex.** Armour open (bullets), red hot (ice), frozen up (lava). Laser eyes (leave the red line), rockets (leave the crosses), stomps (fly over the wave).
- **Ending.** With the key, the crew switches ORBIT off and the dinosaurs turn friendly; they then stand with Blaze on the menu. Without the key ORBIT stays awake and Jax sends you back to look. On the easy level the ending always plays.
- **Five golden eggs** turn Blaze galaxy purple.

## iPad controls and earned skills (26 December 2026)
- **Two thumbs.** Left thumb rides, right thumb looks. Tap a baddie (anywhere) or hold the target to shoot. One gun button that cycles and shows the better gun, one power button that shows a ready power (shield first when hearts are low), the rocket, and a down arrow in water. Tap the hand on a door to open it.
- An iPad always gets finger controls, even with a keyboard case, trackpad or mouse. On a PC, add `?pad=1` to see them.
- **Skills are earned in World 1.** Climbing after 5 baddies (3 on the easy level), diving after 10 (6), flying for beating the Slime King. The badge beside the question marks fills up. Anyone who has finished World 1 has them all; skills are never lost. The roar, shield and stampede still come from the secret rooms.
- `test/touch.js`: `G.touchTest()` checks every control with pretend fingers.

## Smoother, rounder, easier to find your way (26 December 2026)
- **Camera.** It follows on springs timed by the clock, not by the frame. Nothing may hide the rider: anything between the camera and Blaze (walls, props, ramps, hills) turns see-through (`uCut`, `uHero`, `uIn` in gl.js). `test/view.js`: `G.viewTest(who, level)` stands Blaze at walls facing eight ways and counts how much of Blaze can be seen.
- **Sharpness.** The 3D picture is 1344 wide (was 896) and `R.pace` lowers it only on a device that can't keep up.
- **Finder** (replaces the small square map). It turns with the rider, so up is always straight ahead, and a picture of the goal sits on its edge. Remi's is bigger, shows less, and tapping it makes Blaze walk there by himself until a thumb takes over. Felix's opens the whole map and the game waits.
- **Footprints.** Golden dinosaur prints on the road lead to the goal: always for Remi, and for Felix when he hasn't got any nearer for a while.
- **Remi's buttons** are about a third bigger.
- **Style.** Film-poster title cards for chapters and bosses, a tiny freeze on each hit that counts, streak words (WILD! RADICAL! DINO-MITE!) with bonus coins, and a secret: tap the game's name on the menu five times for an old video tape look.
- **Ideas borrowed from:** Astro Bot (few, simple controls), Ghost of Tsushima (the world shows the way, not a menu).
- Before Blaze learns to fly, the jet pack isn't there; it appears when it is earned.

## Clearer, easier to steer (26 December 2026)
- **Steering.** Turns sharper while moving, a quick run in short bursts (Q or the puff button), and the view pulls back when Blaze goes backwards. The target button works like a controller: hold it to shoot and slide to aim. (27 December: this is now for age 7 and up only, see the first iPad playtest below.)
- **Busy fights.** Baddies wait their turn, stand out from the background and show who is about to attack.
- **Never stuck.** Roof edges and wall gaps push Blaze free. `test/stuck.js` and `test/drive.js` look for places to get stuck.
- **Slower rewards.** Crates open the guns more slowly; levels are bought with coins in the shop (upgrades, armour, hats, museum). Treasure behind doors pops out and waits before Blaze picks it up.

## Day, night and three more worlds (26 December 2026)
- **Sky.** Days and nights, stars, planets and three moons. The torch is found in World 1, a brighter one is bought, and night goggles come in the sewers. Some creatures sleep at night and others hunt then.
- **The plot.** A figure in a silver suit watches from World 1 on. World 4 (sewers): a time capsule from 2026. World 5 (glowing wasteland): the "aliens" are people, the dinosaurs are evolving fast, and the blue moon is Earth. World 6 (the starship): people and AI became one in 2026, the moons are made of old space junk, and we were the aliens. It ends with a question, then the way home.
- **Dangers.** Falling space junk (with things from 50 years ago for the museum), green rain to shelter from, red barrels, warp pads, hiding gators, baddies that change shape.
- **Puzzles.** Each new door has a thinking puzzle (`modes/brains.js`): pipes, putting creatures in order, and programming a robot. Bonus coins for no mistakes.
- **Monsters.** King Croc, the Shape Shifter, and Shadow Blaze, who copies whatever you do until you surprise him.
- **Powers.** Slow time (Y), a saucer beam (U) and a supernova (N).
- **Where it lives.** `sky.js`, `scenes2.js`, `models2.js`, `modes/beyond.js`, `modes/brains.js`, `modes/shop.js`. They hook into `modes/world.js` through `G.X` and use its helpers through `G.K`.
- **First monster made easier.** The Slime King throws fewer, slower blobs and sends one weak little slime at a time in his last stage.

## After the first iPad playtest (27 December 2026)
What we learned: the aim stick is too much for younger players, turning round when attacked from behind was hard, tips repeated too much, there was too much treasure and falling stuff, and the code door was confusing. The aim is a game that is intuitive, challenging, suspenseful and growing with the player.
- **Tap to aim** for everyone under 7: tap a baddie for one shot, hold to keep shooting. The aim stick is for 7 and up. Grown-ups can choose in the settings. Remi keeps her big button.
- **Spin.** A red button with the baddie's picture shows who is out of sight (left, right or behind). Tap it and Blaze whips round in a third of a second, safe while he turns, and his tail knocks small baddies back. Pulling the left thumb right back does the same when nobody is in front. Remi spins by herself.
- **Tips are learned.** `modes/coach.js` remembers what each player has been told. Most tips are said two or three times ever, then never again.
- **Quiet, then something big.** One big moment at a time. The music fades, a heart beats and the edges go dark first. Far fewer rocks, space junk, chests and loose coins.
- **It grows.** Difficulty goes up a little after each win and down after each loss (`G.prog.grit`), and with each world. Later, small baddies run round behind and a pack comes once per world. The easy level stays gentle.
- **Puzzles** (`modes/brains.js`): the code door keeps the clues found on screen, lights up the next one and keeps right answers after a miss. New: odd one out, copy the tune, feed the dinosaur, what comes next. Each has five levels that go up by world and by how the player does; Remi stays on the first two. A hand shows what to do when they are stuck. Treasure doors now open with one of these.

## Play time (28 December 2026)
- **30 minutes, then a rest.** One clock for the whole device, whoever plays. A little hourglass appears for the last five minutes. When time is up, play stops at the next quiet moment (at most 75 seconds later, or three minutes to finish a boss).
- **Their place is kept:** which part of the world and how many baddies are done, along with coins, clues and guns.
- **A 30-minute rest starts a fresh 30 minutes.** Grown-ups can give 10 more minutes, change the time or turn it off, behind the sum. `test/limit.js` checks all of it.

## Fuel, silly secrets and the mystery board (28 December 2026)
- **Quick taps.** Every tap fires a shot, however fast they come; taps that arrive too quickly wait their turn. Holding still works.
- **Rocket fuel.** A full tank is about 8 seconds of flying and no longer fills itself. Fuel cells do that: each is half a tank. Six are laid out in every world, four on the streets and two on the roofs, and they come back after a while, sooner when the tank is nearly dry and none are left. The ring round the rocket button is the gauge. When it runs low the finder points at the nearest cell. An empty rocket still hops high enough to clear a stomp, so nobody is ever stuck. On the easy level the tank lasts three times as long and never runs quite dry. The shop sells two bigger tanks.
- **18 silly secrets** (`modes/secrets.js`), three in every world: Nugget the chicken in six different outfits, giant ducks, a golden toilet, a mushroom choir, a sleeping baby dinosaur, a snack machine, an arcade game, a washing machine full of socks, a microwave, a gnome that only moves when nobody is looking, a button marked with nothing at all, and Dusty the robot vacuum. Each makes its own noise when Blaze is near. They are never needed to win, and the finder doesn't give them away. Prizes: a duck hat for 6, a Nugget hat for all six Nuggets, a detective hat for all 18.
- **The mystery board** (`modes/board.js`), on the map: twelve cards joined with red string. Playing raises a question (why do dinosaurs drop coins? who made them? why is there a chicken on the moon?) and playing on answers it. This is how coins, eggs, barrels, fuel cells, doors, monsters and the silly secrets all belong to the one story. Questions come at quiet moments only, at least 70 seconds apart, and each is said once.
- **Satellite Base ladders.** The glowing ladders were planned but never built. Now they are there.
- `test/extras.js` checks all of this: `G.fuelTest()`, `G.secretTest(level, who)` and `G.boardTest()`.

## Going public (26 December 2026)
- `about.html` is the public game page, `press/` holds its pictures. `tools\Make-Release.ps1` makes the two downloads in `release\` (not in git): one for itch.io, one that runs from a folder on a PC with its voices packed in `voice-pack.js`.
- First names only, no ages next to them, no location, no accounts for the children.
