# Plan: Light Work

The `## Now` section is loaded into every session. Keep it accurate and under about 40 lines.

## Now

**Milestone 1: first playable**

Question it answers: is the fishing a pleasure on its own, and does closing the circle and watching it sink land?

Checks:

- [ ] Fishing: cast by touch, nibbles, bite, a fight with visible tension, a landing card. Fish can be lost. At least six species with differing fights
- [ ] Three contraptions worked by three gestures (circle, press, pull) that pass goods to each other, and all pay more per minute than fishing
- [ ] A spare hand replays the player's recorded stroke, runs down, and can be wound by the player or by another hand
- [ ] A group with no brass left can be sunk. It stays visible under the water, keeps paying, and multiplies what floats above
- [ ] Fishing pays the same before and after
- [ ] Progress survives a reload. Fishing and handles work by keyboard alone. Fits 360x640, 390x844 and a desktop window
- [ ] `sim` bots reach the first sinking without getting stuck

State: built, being checked.

Useful: `play goto` takes start, shop, saved, chores, hands, ready, sunk, deep or crowd. `play start --size 360x640` sets the window. `node tools/check-real.mjs` plays in real time with touch and keys. `node tools/check-live.mjs` checks the published page. Bots: angler, holder, steady, small, big.

## Next

- **Milestone 2: the heap.** More handles and stranger goods; a hand on the rod; the pond gets truly crowded
- **Milestone 3: hands for the hands.** Copying whole works, automating the teaching, the shop and the sinking itself
- **Milestone 4: open water.** The escalation tuned past duodecillions, the last handle, taking the rod back
- **Milestone 5: polish.** Sound, journal secrets, pacing from real play

## Done

- **Milestone 0: the harness.** Repeatable, loud on errors, and the live page loads clean
