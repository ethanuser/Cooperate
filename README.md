# Co-Op

A two-player co-op anthology for one keyboard. Each player is half of a circle: short games, each with its own music, that only work when you play together.

Open `index.html` in a browser, or serve the folder (`python3 -m http.server`) and open it.

## Controls

| | Player 1 | Player 2 |
| --- | --- | --- |
| Keys | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> (shown on screen as red arrows) | <kbd>↑</kbd> <kbd>←</kbd> <kbd>↓</kbd> <kbd>→</kbd> |
| Touch | left half of the screen | right half |

- **High-five:** both players press at the same moment. It is the only "OK" in the game: it starts, confirms, resumes and continues.
- **Pick a game:** move your half onto a tile. When both halves are on the same tile, push toward each other (<kbd>D</kbd> and <kbd>←</kbd>) together and they join into a circle to open it.
- <kbd>Esc</kbd> or <kbd>P</kbd>: pause, or back. <kbd>M</kbd>: mute. <kbd>R</kbd>: restart the level (or back to the last flag), or retry from the results.

## Games

Every game is built so it only works when you coordinate, and one person playing both sides has a harder time than two people working together. Movement games have levels: pick one on the title card by both standing on it and pushing toward each other. <kbd>R</kbd> gets you out of a stuck spot at any time (in Up & Over it takes you back to the last flag).

**Out and about**

- **Pivot.** Top-down moving day: each of you holds one end of a piece of furniture and walks it with your own keys. The piece is rigid, so pulling drags your partner and turning means one holds still while the other swings. Each piece goes onto its outline, and some levels bring several pieces in turn, so what you place first is in the way of the next. Eleven levels, some big enough to scroll: a bookshelf that only fits the elevator standing diagonally, the switchback stairwell from *Friends* ("Pivot!"), robot vacuums that bounce round the room until you kick them onto their docks, loading a van in the right order, a revolving door you walk the sofa round, and the notched sofa from the "moving sofa" puzzle and Romik's two-lobed sofa, which takes a left and a right turn back to back.
- **Up & Over.** A side-on platformer in big scrolling levels; the camera zooms out to keep you both in view, so you can work far apart. Each level is a real place built around its own gadget: a playground seesaw that flings whoever's on the low end, a building site where one works the crane from the ground while the other rides the hook, a museum heist with laser beams, plates that switch them off and a light sensor that opens the vault, a science fair with portals (crates go through too), a windy hill with updrafts the other one powers. Crates ride lifts and moving platforms, and plates that do the same job share a colour. Flags split each level into parts: a fall puts you back at the last flag and <kbd>R</kbd> winds the level back to it. Nine levels, ending in a theme park that uses every gadget.
- **Three Legs.** A three-legged race against three other tied-together pairs. Each of you works one leg (up runs it, down steps back): both running goes straight, one alone turns you. Press toward each other together to hop hurdles and puddles, away together to use what you picked up: a sprint, a balloon that floats you over walls and water, a lasso that swaps you with the pair just ahead, or a whistle that stops everyone else. The further back you are, the better the box. A lap is every numbered flag in order, then the line; an arrow points to the next flag and a minimap shows the course. Six courses with more than one way round: a sports day with steeplechase and long-jump shortcuts, a pumpkin patch, a ring-shaped corn maze, the boardwalk, an airport dash (hop the queue tapes, ride the walkways) and a city marathon past road works, a tram, a park and a station.
- **Lantern Lake.** The night of the lantern festival: paper lanterns drift across the lake and glooms come to snuff them. Red rows from the bow; blue's lantern faces backwards, so you row and shoot behind you. Popped glooms leave fireflies that only the boat can gather, and one relights a snuffed lantern. Shelled glooms turn slowly and only take hits from the side or back. Five nights, through fog and fireworks to the Moon gloom, which brings them all at once.
- **Campfire.** Survival out in the open, each of you roaming on your own: red gathers wood and stone, blue gathers food and fibre. Push into a tree, rock, bush or reeds to gather from it and carry it back to camp. The fire burns red's wood, you both eat blue's food, and every build takes some of each and both of you pushing on it at once. At night animals knock what you carry out of your hands unless you stay in the firelight. Five camps: a meadow, a desert island with tides (rock pools at low water), a snowed-in cabin where the cold freezes you and only your partner can thaw you, a river with a far-off ford or a bridge to build, and the far north, with everything.
- **Round Up.** A sheepdog trial with no dog: you're tied together by a rope and sweep the flock with it (sheep can't cross it). Drive them through the gate pairs in order, shed the marked sheep into their own pen, cross the bridge, keep the fox off them. Six fields.
- **Hoist.** The fairground rail game for two: each of you winds one end of the bar the ball rolls on. Drop it in the lit hole, or keep it on a winding track all the way up a tall board, past bumpers, gusts and sliding holes. The ball rolls fast and the holes are close together. Six boards: Carnival, Hairpin pass, Pinball, a metro map of narrow winding lines, Storm, and the Grand tour, which has every one of them in a single climb.

**Rhythm**

- **Molehills.** One row of six holes and two mallets that can't pass each other. Moles show two beats early; get your mallet there and whack (down) any time until the mole has ducked back, even on its way down. Swat hoppers (up), and gold moles fill two holes and need both of you at once. Hold left or right to slide along. Who takes which mole is up to you.

A press near a mole counts as your try at it, so the wrong key or a whack at an empty hole is a miss, and every stray press costs as much as a missed mole. Mashing scores close to zero.

## How it's built

Plain HTML canvas and JavaScript, no build step and no image or audio files.

- `js/core.js`: canvas, helpers, scenes with a circle-iris transition, effects.
- `js/audio.js`: Web Audio synth and a 16th-note sequencer. The audio clock is the game clock, so rhythm judging is not tied to frame rate and pausing suspends everything together.
- `js/input.js`: keyboard and touch, with each press stamped in audio time.
- `js/halves.js`: the two characters.
- `js/songs.js`: original music, synthesized at runtime.
- `js/scenes/`: title, game select, results. `js/games/`: one file per game, plus `common.js` for the title card, pausing and judging they share, and `rooms.js` for the movement games' level picker, level flow, clock, top bar and <kbd>R</kbd> to restart. Register a new game in `BM.games` in `js/scenes/select.js`.
- The name is drawn from `BM.TITLE` in `js/core.js` (one half per player) and the `<title>` in `index.html`.

The original co-op scroller, *Two Squares*, is kept in `legacy/` (its music is from Balatro, by LocalThunk).
