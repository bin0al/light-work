// Everything in the tackle box, and the numbers that shape the economy.
export const RULES = {
  flow: 165, // how far goods will swim to the next contraption
  reach: 125, // a spare hand's arm
  tape: 240, // ticks a spare hand can remember
  springMax: 24, // seconds a full spring runs
  springPerTurn: 3, // seconds added by one turn of a key
  springNew: 15, // seconds on the spring right after a lesson
  // The nth works to sink makes the tackle box this many times dearer. Works have
  // to keep getting bigger to stay ahead of it.
  priceStep: (n) => 5.5 + 0.5 * n,
};

// value: what one action adds. tray: how many minnows wait there.
// sendsTo: kinds the goods swim to next, the first one in range winning.
export const THINGS = {
  mill: { name: "Minnow Mill", price: 40, growth: 1.7, radius: 42, handle: { type: "crank", x: 15, y: 0, r: 31 }, value: 0.8, sendsTo: ["stamp", "horn"], does: "Turn the crank. Every turn presses one tin minnow, and somebody always buys it.", gesture: "circle" },
  stamp: { name: "Certifier", price: 90, growth: 1.7, radius: 39, handle: { type: "press", x: 0, y: -10, r: 27 }, times: 5, tray: 8, sendsTo: ["horn"], does: "Press to certify every minnow on its tray as FRESH. They're worth 5 times as much.", gesture: "press" },
  hand: { name: "Spare Hand", price: 150, growth: 1.35, radius: 31, handle: { type: "key", x: 14, y: 0, r: 20 }, does: "Show it something once. It keeps doing exactly that until its spring runs down.", gesture: "circle" },
  horn: { name: "Auctioneer", price: 900, growth: 1.7, radius: 42, handle: { type: "pull", x: 0, y: 24, r: 26 }, tray: 10, sendsTo: [], does: "Pull the cord and let go to sell the whole tray as one lot. Each minnow sells for its price times the size of the lot.", gesture: "pull" },
};
export const SHOP_ORDER = ["mill", "stamp", "hand", "horn"];
