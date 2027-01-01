# Plan: Light Work

The `## Now` section is loaded into every session. Keep it accurate and under about 40 lines.

## Now

**Milestone 4: open water**

Question it answers: when the last handle goes down and there's only a pond again, does it feel like getting something back?

Built so far, and what milestone 4 stands on: hands can buy (Floating Tackle Box), teach (Night School), copy (Ditto Machine) and hold lamps, always repeating the last works the player finished. Tools, and the hands that work them, never sink. That's the junk that's left at the end, and this milestone has to send it down.

What the player has said so far, all about milestones 1 and 2, on a phone:

- Splitting jobs between hands so they wind and work each other was what clicked.
- Sunken works glowing under the surface were funny. Small, tidy works never make a heap, so the rules have to do the piling.
- A hand fishing badly for almost no money was funny because it was so much trouble. Don't make it better at it.
- Grabbing with a finger was frustrating. Holding still now picks a thing up. Ask whether it feels right.

Nobody has asked them about milestone 3 yet. Read their answer before starting, because it may change this list.

Checks:

- [ ] There is a last handle. It's brass, it's on the water, only the player can work it, and it only shows up when nothing else there needs them
- [ ] Working it sends down everything still afloat, tools and their hands included, and leaves the jetty, the cat and the rod
- [ ] If a hand has the rod by then, the player takes it back with their own finger
- [ ] Afterwards the first cast plays and pays exactly as it did in a new game, and reloading doesn't bring anything back up
- [ ] A bot playing with sense gets from a new game to the last handle in two to five hours, and the longest wait with nothing to do but watch is under five minutes
- [ ] Every number on the way there reads properly on a 360-wide screen, in words
- [ ] Saves from milestones 1, 2 and 3 can reach it
- [ ] A blind playtester who starts ten minutes before the end can say what happened to the pond

State: not started.

Useful: `play goto` takes start, shop, saved, chores, hands, counter (one of each contraption, trays loaded), rod (two hands by the jetty), ready, sunk, deep, crowd, heap (24 parts, all running), rich (everything affordable), yard (one works sunk, one finished, all three tools, two blank hands) or crew (two hands that buy, teach and hold lamps). `play goto abyss` opens a pond with many sunken works, and `busiest` and `last` the fullest and the final pond of the last `play sim` run. `play start --touch --size 360x640` plays with a real finger, which the game treats differently from a mouse. A checkpoint name in `playtest/begin` opens every session there, for blind testers; delete it afterwards. One agent at a time per folder: they share a session, and testers can't leave this folder. They also see recent commit titles. `node tools/check-real.mjs` plays in real time, `node tools/check-live.mjs` checks the published page, and `node tools/check-live-saves.mjs` loads old saves on it. Bots: angler, holder, steady, small, big, five, heap, and two that set hands up and then let go for good: crew (90 minutes) and ditto (45). Real saves from milestones 1 to 3 are in `tests/fixtures/`.

Known: the player has it running on a phone, but hasn't said anything about sound or speed, and nobody has tried milestone 3 on a real phone. The `heap` checkpoint takes about 80 ms a frame on a slowed processor without a GPU and about 16.5 ms with one. A crew whose drawer is pulled high up the pond (`crew` bot, seed 2) floats one works at a time and covers only 36%. Moving a part out of its hand's reach can stop a crew; a hint says so. Long messages under a contraption can run into the one beside it. The far left rim of a blank hand's own key counts as its glove. The wait before a hand sinks something starts over on every load.

Next step: look at what a `crew` pond has left on the water after 90 minutes. That's what the last handle has to deal with.

## Next

- **Milestone 5: polish.** Sound, journal secrets, pacing from real play

## Done

- **Milestone 3: hands for the hands.** The Floating Tackle Box, Night School and Ditto Machine, and hands that hold lamps, so a pond can buy, teach, copy and sink by itself. Passed all eight checks on the fifth look; the critic took the blind half of check 7 from this plan, because it can't test that itself. Blind tester, 2027-01-01: knowing no names or controls, worked out the box, the school and the Ditto Machine from the hints, the ghost and what the contraptions say, and never tried a hand on a lamp. Left alone for 90 minutes from the `heap` checkpoint, six different setups sank 35 to 41 works each, still going at the end, and five of the six covered 60 to 62% of the water. From a new game, copies covered 69%
- **Milestone 2: the heap.** The Launderette, Exporter and Photocopier, minnows that find their own way, a hand for the rod, and sunken works drawn as light. Passed all seven checks on the third review. Bots sink their fifth works after 15 to 24 minutes; the one that builds big earns hundreds of times more by then than the one that builds five-part works
- **Milestone 1: first playable.** Fishing, three contraptions, spare hands that copy you, and sinking. Passed on the second review; first sinking takes bots about 6.5 minutes
- **Milestone 0: the harness.** Repeatable, loud on errors, and the live page loads clean
