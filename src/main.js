const canvas = document.getElementById("pond");
const context = canvas.getContext("2d");
const state = { tick: 0, x: 200, y: 200, down: false };
addEventListener("pointermove", (e) => ((state.x = e.clientX), (state.y = e.clientY)));
addEventListener("pointerdown", () => (state.down = true));
addEventListener("pointerup", () => (state.down = false));
addEventListener("keydown", (e) => { if (e.code === "KeyB") throw new Error("deliberate test error"); });
function draw() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  context.fillStyle = "#14414a"; context.fillRect(0, 0, innerWidth, innerHeight);
  context.fillStyle = state.down ? "#f2b632" : "#f3e6c8";
  context.beginPath(); context.arc(state.x, state.y, 20, 0, 7); context.fill();
}
const tick = () => state.tick++;
if (new URLSearchParams(location.search).has("harness")) window.__harness = { step(n) { while (n--) tick(); }, draw, state: () => ({ ...state }), goto() {} };
else (function loop() { tick(); draw(); requestAnimationFrame(loop); })();
