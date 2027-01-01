# Plan: Light Work

The `## Now` section is loaded into every session. Keep it accurate and under about 40 lines.

## Now

**Milestone 0: the harness**

Question it answers: can Claude play this game without help?

Checks:

- [ ] `tools/harness/play start`, `do` and `stop` work on the smallest scene
- [ ] A screenshot shows the real scene, not a blank frame
- [ ] The same seed and steps give the same `state` twice
- [ ] An error in the game makes the command fail and prints the error
- [ ] The live page loads with no failed requests or console errors

State: scaffolded.

Next step: build the harness against an empty pond with a pointer marker.

## Next

- **Milestone 1: first playable.** Fishing, three handles, spare hands that copy you, the first thing to sink. Question: is the fishing a pleasure on its own, and does closing the circle and watching it sink land?
  - [ ] Fishing: cast by touch, nibbles, bite, a fight with visible tension, landing card; fish can be lost; at least six species with differing fights
  - [ ] Three contraptions worked by three gestures (circle, press, pull), passing goods to each other, and all paying more per minute than fishing
  - [ ] A spare hand replays the player's recorded stroke, runs down, and can be wound by the player or by another hand
  - [ ] A group with no brass left can be sunk; it stays visible under the water, keeps paying, and multiplies what floats above
  - [ ] Fishing pays the same before and after
  - [ ] Progress survives a reload; fishing and handles work by keyboard alone; fits 360x640, 390x844 and a desktop window
  - [ ] `sim` bots reach the first sinking without getting stuck
- **Milestone 2: the heap.** More handles and stranger goods; a hand on the rod; the pond gets truly crowded
- **Milestone 3: hands for the hands.** Copying whole works, automating the teaching, the shop and the sinking itself
- **Milestone 4: open water.** The escalation tuned past duodecillions, the last handle, taking the rod back
- **Milestone 5: polish.** Sound, journal secrets, pacing from real play

## Done

Nothing yet.
