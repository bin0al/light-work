# Decisions: Light Work

Newest first. Log choices that shape the game or would be awkward to undo, not every small one. When a decision is replaced, leave the old entry and link the new one.

## 2026-12-31: Sinking is a held push, not a tap
Why: it's permanent, and the lamp sits among handles the player has just been working. Holding it also makes letting go something the hand does.
Rejected: a confirmation box (kills the moment); undo (the works has already changed every price).
To undo: `PUSH` in `src/sim/game.js`.

## 2026-12-31: Each sinking raises prices by more than the last
Why: with a fixed factor, seven-part works outran the prices forever, at 73 sinkings in a simulated hour. Now works have to keep growing. Replaces the fixed factor in "Bigger works must beat many small ones".
Rejected: lowering the multiplier, because "as many times as it has parts" is easy to see and count.
To undo: `priceStep` in `src/data/things.js`.

## 2026-12-31: The save format is versioned JSON in `localStorage` under `light-work/save`
Why: the address is shared with other games on the same account, and recordings are small lists of points.
Rejected: IndexedDB, which is more than this needs.
To undo: add a migration in `src/save.js`.

## 2026-12-31: Bigger works must beat many small ones
Why: if each sinking multiplied by its size alone, the smallest possible loop would always win and there'd be nothing to compose. So every sinking also raises prices by a fixed factor, whatever its size. Small loops barely break even; large ones pull ahead.
Rejected: a minimum size, which is a rule the player would have to be told.
To undo: change the numbers in `src/data/things.js`.

## 2026-12-31: A recording is bound to the handles it touched
Why: if a hand replayed raw positions, nudging a machine would break it. Strokes are stored relative to each handle, so tidying the pond is free as long as things stay within reach.
Rejected: raw positions (fiddly on a phone); abstract "assign hand to machine" buttons (loses the signature idea).
To undo: the recording format is in the save, so it needs a migration.

## 2026-12-31: Seen from above, with depth shown through clear water
Why: a portrait phone needs room for a dozen thumb-sized handles. A side view gives them only a thin waterline. From above, the whole screen is water, junk visibly hides it, and sunk works glow under the fish.
Rejected: a side view with a deep shaft to scroll down.
To undo: expensive. All layout and art assume it.

## 2026-12-31: Canvas 2D and plain ES modules, no libraries
Why: flat tin-litho shapes suit it, and there's no load time or build step. The logic is separate from drawing, so bots run it in Node at full speed.
Rejected: Three.js and PixiJS, which this style doesn't need.
To undo: replace `src/render/`; the logic stays.

## 2026-12-31: Concept: Light Work
Why: joins two of six proposals. "Needs a hand, floats; doesn't, sinks" carries the whole story in one rule, and hands that copy the player's real stroke make the automating itself the thing to compose.
Rejected:
- **Throw It Back:** business hauled up on the same line as fish, released to form a food web. Strong ending, but an ecology is hard to read on a phone.
- **Plop:** ripples as the automation signal. Beautiful, but dense ripples turn to noise. Kept: fish swim above finished work.
- **The Crease:** folding paperwork. More puzzle than cozy, and far from the water.
- **The Shady Side:** mirrors in a gorge. Lovely picture, fiddly aiming by thumb.
- **Spare Hands** and **Let It Sink** alone: the first had no sense of place, and the second's helpers were too easy to close into loops.
To undo: start over.
