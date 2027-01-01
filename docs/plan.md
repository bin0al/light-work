# Plan: Light Work

The `## Now` section is loaded into every session. Keep it accurate and under about 40 lines.

## Now

**Milestone 2: the heap**

Question it answers: does being buried in profitable chores feel funny and absorbing, and is there enough to compose?

Before starting, read the player's reaction to milestone 1 and fix the cause of it first. No person had played it when this was written.

Checks:

- [ ] At least three new contraptions, each with a gesture not used before. Each changes how goods behave, not only what they're worth, and the best layout differs from "more of the same"
- [ ] A spare hand can be put on the rod. It repeats the player's own cast, and the player can always take the rod back
- [ ] By the fifth works, a `sim` bot that only builds five-part works falls well behind one that builds bigger ones
- [ ] A screenshot of a bot's pond at its busiest shows handles covering most of the castable water, and every handle can still be told apart and pressed at 360x640
- [ ] Sunken works look different according to what they're made of, and stay readable under a busy surface
- [ ] Fishing still plays and pays exactly as it did
- [ ] A day-one save loads, with everything in it still working

State: not started.

Next step: ask how milestone 1 felt, then design the new contraptions against the existing ones.

Useful: `play goto` takes start, shop, saved, chores, hands, ready, sunk, deep or crowd. `play start --size 360x640` sets the window. A checkpoint name in `playtest/begin` opens every session there, for blind testers. Two agents can't share one folder's session, so give one of them a clone. `node tools/check-real.mjs` plays in real time with touch and keys; `node tools/check-live.mjs` checks the published page. Bots: angler, holder, steady, small, big.

Known: sound has never been heard by anyone, and it hasn't run on a real phone. At 360x640 a two-line hint can cover the top row.

## Next

- **Milestone 3: hands for the hands.** Copying whole works, automating the teaching, the shop and the sinking itself
- **Milestone 4: open water.** The escalation tuned past duodecillions, the last handle, taking the rod back
- **Milestone 5: polish.** Sound, journal secrets, pacing from real play

## Done

- **Milestone 1: first playable.** Fishing, three contraptions, spare hands that copy you, and sinking. Passed on the second review; first sinking takes bots about 6.5 minutes
- **Milestone 0: the harness.** Repeatable, loud on errors, and the live page loads clean
