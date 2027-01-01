# Engine notes: Light Work

Read this before writing engine code. Check anything uncertain against the documentation for the exact versions below, not from memory.

## Versions

- Plain ES modules in the browser, with no build step and no libraries in the game
- Playwright 1.66.1, development only, for `tools/harness/play`
- Node 26.14 on the development machine
- Documentation: https://developer.mozilla.org/docs/Web/API and https://playwright.dev/docs/api/class-page

## How this project does things

- `src/sim/` is pure logic: no DOM, no clock, no `Math.random`. It runs at 60 fixed ticks a second, in Node or the browser. All randomness comes from the seeded source in `src/sim/rng.js`.
- `src/sim/works.js` knows contraptions and hands, but not money or lamps. Tools that spend money leave an order in `works.orders`, and `src/sim/crew.js` carries it out the same tick. `src/sim/room.js` finds water for a whole works.
- `src/data/` holds fish, things to buy, and the numbers.
- `src/render/` draws the state and never changes it. `src/ui.js` is the HTML layer: money, tackle box, journal, hints.
- `src/main.js` owns the loop. Input events are queued and applied at the next tick.
- The pond is always 400x720 units, scaled to fit, with spare water or bank drawn beyond it.
- With `?harness` in the address the loop doesn't run by itself; the harness steps it through `window.__harness`. Nothing is saved or loaded in that mode unless asked.

## Gotchas

Add one line each time something behaves differently than expected: what happened, and what to do instead.

- Headless Chromium paints in software, so a frame time that includes a readback says little about a phone. Profile the script time instead; it was under 1 ms a frame in the `crowd` checkpoint.
- HTML buttons fire between ticks, and `game.events` is cleared at the start of each tick. Anything a button causes goes in `game.queued`, or sound and effects never see it.
- Glowing works are too slow to draw every frame. `view.js` paints the deep to its own canvas every third tick and copies it. Anything new down there belongs on that canvas.
- Timings depend heavily on whether there's a GPU. With the processor slowed 4x, the `heap` checkpoint took about 74 ms a frame in software painting and about 16.5 ms with a GPU. `main.js` lowers the sharpness when frames stay slow, but nobody has seen that happen on a real device.
- Two overlapping holes cut with one even-odd fill cancel out where they meet. Cut one from the clip and the other from the fill, as the lesson's spotlights do in `view.js`.
- Measure a scrub by the distance between successive points, not from where it started: a stroke that begins in the middle of the board otherwise never counts.
- A lamp's place is worked out again every ten ticks and can jump to the other side of a works when a neighbour moves. Anything that has to reach it goes by where it is now, never by where it was. `lampFor` leans toward hands that hold lamps.
- Floating things are spaced by `apart` in `works.js`: bodies may overlap by a few units, handles never. Anything that places things has to ask it, or the nudge in `settle` moves them out of a hand's reach a second later.
- A group can look finished while part of its order is still to come. `groups` joins things with the same `set` and waits for orders still open on a box.
- The wait before a hand sinks something starts over when the game is loaded, because groups aren't saved.
- `view.tick` counts game ticks, and a slow phone runs two or more for each picture. Anything in drawing code that should happen "every so many ticks" has to compare against when it last happened, never use `% n`.
- `layOut` in `src/sim/room.js` must give the same yes or no wherever it's asked from, because a "no" is remembered until something on the pond moves.
- After any change to where things are placed, run `play sim --bot crew --runs 6`. Each seed sets the crew up differently, and a jam only shows up after ten minutes or more.
