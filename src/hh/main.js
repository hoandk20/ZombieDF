// Điểm khởi động bản máy cầm tay (chạy bằng Powerboat trên ROCKNIX, hoặc trình duyệt để thử).
// Không dùng HTML/CSS cho giao diện: mọi thứ vẽ trên một canvas 960×540.
import { W, H } from '../config.js';
import { Game } from '../game.js';
import { HandheldUI } from './ui.js';
import { initI18n } from '../i18n.js';
import { PadInput } from '../gamepad.js';
import { pixelStats } from '../pixel.js';
import { installTextCache } from './textcache.js';

// chữ vẽ một lần rồi dán lại: giữ được chế độ vẽ song song của Powerboat (xem textcache.js)
if (typeof CanvasRenderingContext2D !== 'undefined') installTextCache(CanvasRenderingContext2D);

initI18n();

let canvas = document.getElementById('game');
if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'game'; document.body.appendChild(canvas); }
// vẽ thẳng ở độ phân giải màn hình máy (mặc định 640×360, vừa khít 640×480 của X35H): đỡ tốn CPU,
// chữ nét hơn so với vẽ 960×540 rồi thu nhỏ. Đổi bằng ?res=960 (Powerboat: POWERBOAT_QUERY=res=960).
let res = 640;
try { res = Number(new URLSearchParams(location.search).get('res')) || 640; } catch { /* bỏ qua */ }
const S = res / W;
canvas.width = Math.round(W * S);
canvas.height = Math.round(H * S);

const game = new Game(canvas);
game.hudScale = 1.4; // khung thông tin ban đêm to hơn cho màn hình nhỏ
game.noGrain = true;
game.setLite(); // máy cầm tay yếu: bỏ bớt gradient toàn màn hình, dựng ít sprite mỗi khung
const ui = new HandheldUI(null, game);
const pad = new PadInput(game, ui);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  pad.update(dt);
  game.update(dt);
  ui.update(dt);
  game.ctx.setTransform(S, 0, 0, S, 0, 0);
  game.render();
  game.ctx.setTransform(S, 0, 0, S, 0, 0);
  ui.draw(game.ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__px = pixelStats;
window.__ui = ui;
