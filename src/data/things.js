// Everything in the tackle box, and the numbers that shape the economy.
export const RULES = {
  flow: 165, // how far goods will swim to the next contraption
  reach: 125, // a spare hand's arm
  lampReach: 190, // and how far it stretches for a lamp, which hangs in the middle of things
  tape: 240, // ticks a spare hand can remember
  rodTape: 1200, // and when it's shown the rod, which takes patience
  springMax: 24, // seconds a full spring runs
  springPerTurn: 3, // seconds added by one turn of a key
  springNew: 15, // seconds on the spring right after a lesson
  washes: 2, // how often one minnow can be laundered
  stroke: 20, // how far the brush goes before a change of direction counts
  sweep: 50, // ticks the lid is held for one round of copies
  flownPer: 70, // every this far flown adds a minnow's price again
  throw: [70, 340], // the shortest and longest throw
  catch: 64, // how near a throw has to land to be caught
  fits: 55, // how far off its old place a contraption can be for a hand to teach it by itself
  carry: 44, // how far a drawer or a stylus has to be pulled before letting go counts
  savor: 5400, // ticks a finished works is left afloat before a hand may sink it
  // The nth works to sink makes the tackle box this many times dearer. Works have
  // to keep getting bigger to stay ahead of it.
  priceStep: (n) => 5.5 + 0.5 * n,
  // A works that was bought or copied whole has been built before. It makes things dearer only
  // until the next one costs this many seconds of what the sunken works earn, so hands that
  // repeat one settle into a steady pace, whatever its size, and never run away with it.
  pace: 120,
  most: 1e250, // numbers stop here, well short of where a computer loses count
};

// value: what one action adds. tray: how many minnows wait there.
// half: half the width and height of a square tin, whose corners stick out past its radius.
// wants: which minnows it takes. They swim to the nearest contraption that wants
// them, and to one marked `last` only when nothing else does.
// tool: works on the pond itself, so it stays up, and so does the hand that works it.
// after: how many works have to sink before the tackle box offers it.
export const THINGS = {
  mill: { name: "Minnow Mill", price: 40, growth: 1.7, radius: 42, half: [43, 31], handle: { type: "crank", x: 15, y: 0, r: 31 }, value: 0.8, does: "Turn the crank. Every turn presses one tin minnow, and somebody always buys it.", gesture: "circle" },
  stamp: { name: "Certifier", price: 90, growth: 1.7, radius: 39, handle: { type: "press", x: 0, y: -10, r: 27 }, times: 5, tray: 8, wants: (good) => !good.stamped, does: "Press to certify every minnow on its tray as FRESH. They're worth 5 times as much.", gesture: "press" },
  hand: { name: "Spare Hand", price: 150, growth: 1.35, radius: 31, handle: { type: "key", x: 14, y: 0, r: 20 }, does: "Show it something once. It keeps doing exactly that until its spring runs down.", gesture: "circle" },
  horn: { name: "Auctioneer", price: 900, growth: 1.7, radius: 42, half: [42, 32], handle: { type: "pull", x: 0, y: 24, r: 26 }, tray: 10, wants: () => true, last: true, does: "Pull the cord and let go to sell the whole tray as one lot. Each minnow sells for its price times the size of the lot.", gesture: "pull" },
  laundry: { name: "Launderette", price: 1500, growth: 1.7, radius: 39, handle: { type: "scrub", x: 0, y: -4, r: 27 }, tray: 8, wants: (good) => good.stamped && good.washes < RULES.washes, does: "Scrub up and down. Each stroke washes the certificate off one minnow, so it can be certified all over again. Tin survives two washes.", gesture: "scrub" },
  exporter: { name: "Exporter", price: 5000, growth: 1.7, radius: 40, half: [39, 37], handle: { type: "flick", x: 0, y: 4, r: 27 }, tray: 8, wants: (good) => !good.flown, does: "Flick it toward something far away. The whole tray flies there, and the further a minnow has flown, the more it's worth.", gesture: "flick" },
  copier: { name: "Photocopier", price: 60000, growth: 1.7, radius: 39, half: [37, 38], handle: { type: "hold", x: 0, y: -6, r: 27 }, tray: 4, wants: (good) => !good.copied, does: "Hold the lid down. Each flash makes a paper copy of every minnow on the glass, at the same price but blank. Paper can be certified, never washed.", gesture: "hold" },
  box: { name: "Floating Tackle Box", price: 200, growth: 3, radius: 40, half: [40, 33], handle: { type: "carry", x: 0, y: 11, r: 27 }, tool: true, after: 1, does: "Pull the drawer and let go where you want it. It buys the last works you sank all over again, one piece at a time." },
  school: { name: "Night School", price: 150, growth: 3, radius: 38, half: [37, 34], handle: { type: "scrub", x: 0, y: -4, r: 27 }, tool: true, after: 1, does: "Swing the bell from side to side. Each swing teaches one blank hand a lesson you gave another, if it can reach the same kinds of things." },
  ditto: { name: "Ditto Machine", price: 900, growth: 3, radius: 40, half: [39, 35], handle: { type: "carry", x: 0, y: -3, r: 27 }, tool: true, after: 2, does: "Drag the pen onto a works and let go. It makes the whole works again, lessons and all, for what the parts cost." },
};
export const SHOP_ORDER = ["mill", "stamp", "hand", "horn", "laundry", "exporter", "copier"];
export const TOOL_ORDER = ["box", "school", "ditto"];
