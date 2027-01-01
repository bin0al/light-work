// Everything that lives in the pond.
//   cm: size range. price: dollars at middle size. weight: how common.
//   speed: wandering, units a tick. wary: most nibbles before a bite. window: ticks to react.
//   pull: strength of a run, where about 0.75 and up will snap the line if you never let go.
//   run / rest: how long each lasts. stamina: ticks of running before it tires.
//   jumps: chance that a run starts with a leap. weave: how much it zigzags.
//   easy: may appear before the player has caught two fish. needs: what must be true first.
export const FISH = {
  bleak: { name: "Bleak", cm: [8, 16], price: 2, weight: 26, easy: true, speed: 0.75, wary: 1, window: 70, pull: 0.3, run: [20, 34], rest: [30, 50], stamina: 50, back: "#7f9ba3", belly: "#e9efe6", fin: "#9db4b5", shape: [0.15, 1] , note: "Small, silver, in a hurry."},
  rudd: { name: "Rudd", cm: [14, 28], price: 3.5, weight: 24, easy: true, speed: 0.6, wary: 2, window: 64, pull: 0.48, run: [26, 44], rest: [30, 50], stamina: 90, back: "#8a7a4a", belly: "#e6d6a2", fin: "#c4553b", shape: [0.27, 1], note: "Comes up red-finned and offended." },
  perch: { name: "Perch", cm: [14, 34], price: 4.5, weight: 20, easy: true, speed: 0.55, wary: 2, window: 58, pull: 0.62, run: [18, 30], rest: [18, 34], stamina: 120, stripes: true, back: "#5d7045", belly: "#dfd9ae", fin: "#c0583a", shape: [0.26, 1.02], note: "Bites like it has read about biting." },
  tench: { name: "Tench", cm: [25, 50], price: 7, weight: 11, speed: 0.32, wary: 3, window: 62, pull: 0.78, run: [60, 100], rest: [40, 60], stamina: 210, back: "#4b5a33", belly: "#a9a562", fin: "#3b4629", shape: [0.3, 1], note: "Slow. Certain." },
  eel: { name: "Eel", cm: [40, 80], price: 7.5, weight: 7, speed: 0.5, wary: 3, window: 50, pull: 0.72, run: [30, 50], rest: [14, 26], stamina: 200, weave: 1.6, back: "#3d4438", belly: "#9a9873", fin: "#3d4438", shape: [0.08, 1.5], note: "Has somewhere to be, and it's everywhere." },
  pike: { name: "Pike", cm: [45, 95], price: 12, weight: 6, speed: 0.4, wary: 1, window: 50, pull: 0.98, run: [36, 64], rest: [34, 60], stamina: 240, jumps: 0.55, spots: true, back: "#4f6146", belly: "#d5d3a5", fin: "#8c6a3c", shape: [0.16, 1.3], note: "Waits all day for one good second." },
  carp: { name: "Carp", cm: [40, 85], price: 15, weight: 4, speed: 0.28, wary: 4, window: 56, pull: 0.92, run: [90, 150], rest: [50, 80], stamina: 380, scales: true, back: "#7d5f36", belly: "#e0c489", fin: "#8b4f35", shape: [0.34, 1.05], note: "Older than the jetty." },
  tin: { name: "Tin Minnow", cm: [6, 6], price: 1, weight: 5, needs: "mill", speed: 0.5, wary: 0, window: 90, pull: 0.2, run: [30, 30], rest: [30, 30], stamina: 60, back: "#8aa0a8", belly: "#f3e6c8", fin: "#8a4a40", shape: [0.24, 1], note: "Got away. It's ticking." },
  lampern: { name: "Lampern", cm: [20, 44], price: 3, weight: 16, needs: "works", speed: 0.45, wary: 2, window: 60, pull: 0.7, run: [24, 50], rest: [26, 44], stamina: 150, weave: 0.8, glows: true, back: "#2c4a4c", belly: "#c9f2c0", fin: "#7fae94", shape: [0.18, 1.2], note: "Came up to see where the light was from." },
};

export const midSize = (kind) => (FISH[kind].cm[0] + FISH[kind].cm[1]) / 2;
