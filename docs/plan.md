# Plan: Light Work

The `## Now` section is loaded into every session. Keep it accurate and under about 40 lines.

## Now

**Milestone 3: hands for the hands**

Question it answers: when the chores of automating are themselves automated, does it feel like a joke that keeps getting better, and like something the player composed?

The player's reaction to milestone 2, on a phone: likes where it's at. What to keep and what to change:

- Splitting jobs between hands so they wind and work each other was what clicked, and the reason for rearranging. Build on that.
- Sunken works glowing under the surface were funny. A covered surface got no reaction, and their pond was never dense. A person who sinks small, tidy works never sees the heap, so the crowding has to come from the contraptions themselves, not from asking the player to place more.
- A hand fishing badly for almost no money was funny because it was so much trouble. Don't make it better at it.
- Machines were moved mostly to send minnows to the right place.
- Grabbing with a finger was frustrating. Fixed on 2027-01-01: holding still picks a thing up. Ask whether it feels right now.

Checks:

- [ ] The tackle box can be brought out onto the water as a contraption with its own handle, and a hand shown how to use it buys things with nobody touching the screen
- [ ] A hand can be shown how to teach: it repeats a lesson the player gave, and the hand it taught then works a handle by itself
- [ ] A whole works can be copied in one gesture, for what its parts cost, and the copy runs with the same strokes as the original
- [ ] A hand can hold a lamp, so a finished works sinks without the player. The player can always stop it, and nothing unfinished ever sinks
- [ ] From the `heap` checkpoint, a `sim` bot builds a pond that buys, teaches and sinks at least three works in a row with no input
- [ ] In that run, and in a pond that starts with one small works, the crowding comes from what the hands buy and copy: at least half the castable water gets covered with nobody placing anything
- [ ] Each of these is a brass handle on the water, with no new menu, and a blind playtester works out at least two of them unaided
- [ ] Fishing still plays and pays exactly as it did, and saves from milestones 1 and 2 load with everything in them still working

State: built, waiting for game-critic.

Blind playtest on 2027-01-01, starting from the `yard` checkpoint, 42 commands, alone in the session. Shots 0453 to 0552 in `playtest/shots/`.

- Floating Tackle Box: worked out and used four times, from the on-screen hint, the picture in its lid and the price.
- Ditto Machine: worked out and used twice on different targets, from trying it: "nothing there to copy" over open water, then the rings and price over a works.
- Night School: tried seven times, never worked. Two bugs, both fixed since; not played blind again.
- A hand holding a lamp: not tried.
- Caveat: testers are shown recent commit messages, so this one had already read the names "floating tackle box", "night school" and "ditto machine", and that hands can buy, teach, copy and sink. None of that says where the handles are or how they work. Two earlier runs shared one session by accident and don't count.

Useful: `play goto` takes start, shop, saved, chores, hands, counter (one of each new contraption, trays loaded), rod (two hands by the jetty), ready, sunk, deep, crowd, heap (24 parts, all running) or rich (everything affordable). `play goto abyss` opens a pond with many sunken works, and `play goto busiest` the fullest pond of the last `play sim` run. `play start --touch --size 360x640` plays with a real finger, which the game treats differently from a mouse, so use it for anything about feel. `play state` lists each thing's links and how much castable water is covered. A checkpoint name in `playtest/begin` opens every session there, for blind testers. Two agents can't share one folder's session, so give one of them a clone. `node tools/check-real.mjs` plays in real time with touch and keys; `node tools/check-live.mjs` checks the published page; `node tools/compose.mjs 3 --kinds mill,stamp,horn` searches for the best layout and shows what the rules reward. Bots: angler, holder, steady, small, big, five (the best five-part works), heap (grows to fill the pond). Real saves from milestone 1 are in `tests/fixtures/`.

Known: the player has it running on a phone, but hasn't said anything about sound or speed. The `heap` checkpoint takes about 80 ms a frame on a slowed processor without a GPU and about 16.5 ms with one; the picture softens when frames stay slow, which hasn't been seen happening. The "$ a second" figure swings after a big lot sells. With 24 things bought and never arranged, a dropped one can still partly cover another, though every handle responds.

Next step: start with the floating tackle box, because the other three need something to buy.

## Next

- **Milestone 4: open water.** The escalation tuned past duodecillions, the last handle, taking the rod back
- **Milestone 5: polish.** Sound, journal secrets, pacing from real play

## Done

- **Milestone 2: the heap.** The Launderette, Exporter and Photocopier, minnows that find their own way, a hand for the rod, and sunken works drawn as light. Passed all seven checks on the third review. Bots sink their fifth works after 15 to 24 minutes; the one that builds big earns hundreds of times more by then than the one that builds five-part works
- **Milestone 1: first playable.** Fishing, three contraptions, spare hands that copy you, and sinking. Passed on the second review; first sinking takes bots about 6.5 minutes
- **Milestone 0: the harness.** Repeatable, loud on errors, and the live page loads clean
