// Cắt cảnh minh hoạ cho phim cốt truyện: mỗi câu thoại có thể gắn một "shot".
// Mọi thứ vẽ bằng canvas, chuyển động chậm theo thời gian t (giây).
import { W, H } from './config.js';
import { drawCharacter, CHARACTERS } from './render.js';
import { L } from './i18n.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// ---------- phông nền ----------
function sky(ctx, stops, h = H) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([k, c]) => g.addColorStop(k, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, h);
}
const NIGHT = [[0, '#05060f'], [0.6, '#141530'], [1, '#2a2040']];
const DAWN = [[0, '#2a2240'], [0.45, '#8a4a5a'], [0.75, '#e08a5a'], [1, '#ffc888']];
const DUSK = [[0, '#1a1428'], [0.5, '#5a2a3a'], [1, '#c0583a']];
const BLOOD = [[0, '#0e0408'], [0.6, '#3a0e14'], [1, '#6a1a1a']];

function stars(ctx, seed, n = 90, a = 1) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.2 + r() * 0.6) * a})`;
    ctx.fillRect(r() * W, r() * H * 0.6, 1.5, 1.5);
  }
}
function moon(ctx, x, y, r, col = '#f3e9c8') {
  const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 4);
  g.addColorStop(0, 'rgba(255,240,200,0.3)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function sun(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 5);
  g.addColorStop(0, 'rgba(255,220,150,0.7)'); g.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function mountains(ctx, seed, base, amp, col, step = 50) {
  const r = seeded(seed);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-20, H);
  for (let x = -20; x <= W + 60; x += step + r() * step) ctx.lineTo(x, base - r() * amp);
  ctx.lineTo(W + 60, H); ctx.fill();
}
function skyline(ctx, seed, base, col, lit = 0.05, minH = 40, maxH = 160, x0 = -10, x1 = W + 10) {
  const r = seeded(seed);
  let x = x0;
  while (x < x1) {
    const w = 26 + r() * 60, h = minH + r() * (maxH - minH);
    ctx.fillStyle = col; ctx.fillRect(x, base - h, w, h);
    for (let wy = base - h + 6; wy < base - 6; wy += 10) for (let wx = x + 4; wx < x + w - 4; wx += 8) {
      if (r() < lit) { ctx.fillStyle = 'rgba(255,200,110,0.75)'; ctx.fillRect(wx, wy, 3, 4); }
    }
    x += w + r() * 8;
  }
}
function sea(ctx, y, t, col = '#0f1428', glint = 'rgba(240,220,180,') {
  ctx.fillStyle = col; ctx.fillRect(0, y, W, H - y);
  for (let i = 0; i < 40; i++) {
    const yy = y + 6 + (i * 37) % (H - y - 6);
    const xx = ((i * 131 + t * (12 + (i % 5) * 4)) % (W + 80)) - 40;
    ctx.fillStyle = glint + (0.05 + (i % 4) * 0.03) + ')';
    ctx.fillRect(xx, yy, 18 + (i % 3) * 14, 1.5);
  }
}
function glow(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function fire(ctx, x, y, s, t) {
  glow(ctx, x, y - 10 * s, 70 * s, '255,120,40', 0.35 + Math.sin(t * 9 + x) * 0.06);
  for (let i = 0; i < 6; i++) {
    const k = ((t * 1.6 + i / 6) % 1);
    const fx = x + Math.sin(i * 2.3 + t * 3) * 8 * s, fy = y - k * 40 * s;
    ctx.fillStyle = `rgba(255,${Math.round(200 - k * 150)},40,${0.8 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(fx, fy, (8 - k * 5) * s, 0, TAU); ctx.fill();
  }
}
function smoke(ctx, x, y, s, t, col = '40,36,40') {
  for (let i = 0; i < 7; i++) {
    const k = ((t * 0.12 + i / 7) % 1);
    ctx.fillStyle = `rgba(${col},${0.35 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(x + k * 60 * s + Math.sin(i + t) * 6, y - k * 160 * s, (14 + k * 40) * s, 0, TAU); ctx.fill();
  }
}
function ground(ctx, y, top, bot) {
  const g = ctx.createLinearGradient(0, y, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, y, W, H - y);
}

// ---------- hình bóng ----------
function person(ctx, x, y, s, col = '#0a0a10', pose = 'stand', t = 0) {
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - 92 * s, 10 * s, 0, TAU); ctx.fill();
  ctx.fillRect(x - 10 * s, y - 80 * s, 20 * s, 44 * s);
  ctx.lineWidth = 8 * s;
  const sw = pose === 'walk' ? Math.sin(t * 5) * 8 * s : 0;
  ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 38 * s); ctx.lineTo(x - 5 * s + sw, y); ctx.moveTo(x + 4 * s, y - 38 * s); ctx.lineTo(x + 5 * s - sw, y); ctx.stroke();
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  if (pose === 'wave') { ctx.moveTo(x + 8 * s, y - 76 * s); ctx.lineTo(x + 18 * s, y - 108 * s + Math.sin(t * 6) * 6 * s); }
  else if (pose === 'push') { ctx.moveTo(x + 8 * s, y - 72 * s); ctx.lineTo(x + 30 * s, y - 70 * s); }
  else if (pose === 'gun') { ctx.moveTo(x + 8 * s, y - 74 * s); ctx.lineTo(x + 34 * s, y - 78 * s); }
  else { ctx.moveTo(x + 8 * s, y - 76 * s); ctx.lineTo(x + 12 * s, y - 44 * s); }
  ctx.stroke();
  if (pose === 'gun') ctx.fillRect(x + 26 * s, y - 82 * s, 26 * s, 5 * s);
}
function zombie(ctx, x, y, s, col = '#0c0a0c', t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.15 + Math.sin(t * 2 + x) * 0.04);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-14 * s, -86 * s, 10 * s, 0, TAU); ctx.fill();
  ctx.fillRect(-10 * s, -76 * s, 20 * s, 40 * s);
  ctx.lineWidth = 7 * s;
  ctx.beginPath(); ctx.moveTo(-2 * s, -38 * s); ctx.lineTo(-8 * s + Math.sin(t * 3 + x) * 6 * s, 0); ctx.moveTo(4 * s, -38 * s); ctx.lineTo(6 * s, 0); ctx.stroke();
  ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(-6 * s, -70 * s); ctx.lineTo(-34 * s, -60 * s); ctx.moveTo(0, -68 * s); ctx.lineTo(-30 * s, -52 * s); ctx.stroke();
  ctx.restore();
}
function heli(ctx, x, y, s, t, light = true) {
  if (light) {
    const g = ctx.createLinearGradient(x, y, x - 40 * s, y + 260 * s);
    g.addColorStop(0, 'rgba(255,245,210,0.35)'); g.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 14 * s, y + 12 * s); ctx.lineTo(x - 140 * s, y + 280 * s); ctx.lineTo(x + 60 * s, y + 280 * s); ctx.lineTo(x, y + 12 * s); ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.05);
  ctx.fillStyle = '#121118';
  ctx.beginPath(); ctx.ellipse(0, 0, 44, 17, 0, 0, TAU); ctx.fill();
  ctx.fillRect(30, -6, 70, 8); ctx.fillRect(94, -18, 8, 22);
  ctx.fillStyle = 'rgba(140,190,230,0.55)'; ctx.beginPath(); ctx.ellipse(-24, -3, 14, 9, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#121118'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-26, 22); ctx.lineTo(26, 22); ctx.moveTo(-14, 14); ctx.lineTo(-16, 22); ctx.moveTo(14, 14); ctx.lineTo(16, 22); ctx.stroke();
  const bl = 72 * Math.abs(Math.cos(t * 28));
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-bl, -21); ctx.lineTo(bl, -21); ctx.stroke();
  ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff3a2a' : '#3a0a0a'; ctx.beginPath(); ctx.arc(100, -18, 3, 0, TAU); ctx.fill();
  ctx.restore();
}
function ship(ctx, x, y, s, lit = true) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#13121a';
  ctx.beginPath(); ctx.moveTo(-170, -12); ctx.lineTo(160, -12); ctx.lineTo(136, 8); ctx.lineTo(-150, 8); ctx.fill();
  ctx.fillRect(-100, -34, 140, 22); ctx.fillRect(-70, -54, 80, 20); ctx.fillRect(-26, -88, 16, 34);
  ctx.fillStyle = '#8a2a22'; ctx.fillRect(-26, -88, 16, 8);
  if (lit) { ctx.fillStyle = 'rgba(255,220,140,0.85)'; for (let i = 0; i < 10; i++) ctx.fillRect(-94 + i * 13, -27, 6, 5); for (let i = 0; i < 5; i++) ctx.fillRect(-62 + i * 13, -47, 6, 5); }
  ctx.fillStyle = '#e8e8e8'; ctx.font = 'bold 9px sans-serif'; ctx.fillText(L("BÌNH MINH", "DAWNSTAR"), 40, -1);
  ctx.restore();
}
function truck(ctx, x, y, s, col = '#2a2a30') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col; ctx.fillRect(-90, -50, 120, 44);
  ctx.fillStyle = '#1a1a20'; ctx.fillRect(30, -40, 40, 34); ctx.fillRect(60, -26, 14, 20);
  ctx.fillStyle = 'rgba(160,200,230,0.4)'; ctx.fillRect(40, -36, 18, 12);
  ctx.fillStyle = '#0a0a0e'; for (const wx of [-70, -40, 50]) { ctx.beginPath(); ctx.arc(wx, -4, 11, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,240,180,0.9)'; ctx.fillRect(72, -18, 4, 5);
  ctx.restore();
}
function radioWaves(ctx, x, y, t, col = '255,230,160') {
  for (let k = 0; k < 5; k++) {
    const r = ((t * 80 + k * 60) % 300) + 8;
    ctx.strokeStyle = `rgba(${col},${0.55 * (1 - r / 310)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
}
function lattice(ctx, x, top, base, w, col) { // cột ăng-ten
  ctx.strokeStyle = col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - w, base); ctx.lineTo(x, top); ctx.lineTo(x + w, base); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let y = base; y > top + 10; y -= 16) { const k = (base - y) / (base - top); ctx.beginPath(); ctx.moveTo(x - w * (1 - k), y); ctx.lineTo(x + w * (1 - k), y - 16); ctx.stroke(); }
}
function bigFall(ctx, x, y, t, col) { // trùm đổ sập + bụi tung
  const k = ease(t / 2.2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(k * 1.4);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(-30, -250, 34, 0, TAU); ctx.fill();
  ctx.fillRect(-60, -220, 110, 130);
  ctx.fillRect(-50, -90, 34, 90); ctx.fillRect(10, -90, 34, 90);
  ctx.fillRect(-120, -210, 70, 26);
  ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(-44, -254, 5, 0, TAU); ctx.fill();
  ctx.restore();
  if (t > 1.6) for (let i = 0; i < 9; i++) {
    const d = Math.min(1, (t - 1.6) / 2);
    ctx.fillStyle = `rgba(120,100,90,${0.4 * (1 - d * 0.6)})`;
    ctx.beginPath(); ctx.arc(x + 120 + (i - 4) * 50 * d * 1.6, y - 10 - Math.abs(i - 4) * 4, 30 + d * 40, 0, TAU); ctx.fill();
  }
}

// ---------- các shot ----------
const SHOTS = {
  // Mở đầu: Bến Sương
  radioRoom(ctx, t) {
    ctx.fillStyle = '#16121a'; ctx.fillRect(0, 0, W, H);
    // cửa sổ: thị trấn cháy
    ctx.save(); ctx.beginPath(); ctx.rect(560, 80, 300, 220); ctx.clip();
    sky(ctx, NIGHT, 300); skyline(ctx, 7, 300, '#0a0a14', 0.02, 30, 120, 560, 860);
    fire(ctx, 640, 280, 1.2, t); fire(ctx, 790, 290, 0.9, t + 1); smoke(ctx, 640, 260, 0.8, t);
    ctx.restore();
    ctx.strokeStyle = '#2a2228'; ctx.lineWidth = 10; ctx.strokeRect(560, 80, 300, 220);
    ctx.beginPath(); ctx.moveTo(710, 80); ctx.lineTo(710, 300); ctx.moveTo(560, 190); ctx.lineTo(860, 190); ctx.stroke();
    // bàn + bộ đàm
    ctx.fillStyle = '#2a1e18'; ctx.fillRect(80, 360, 620, 24);
    ctx.fillStyle = '#3a3a40'; ctx.fillRect(330, 300, 170, 60);
    ctx.fillStyle = '#1a1a1e'; ctx.fillRect(340, 310, 80, 30);
    ctx.fillStyle = `rgba(120,255,140,${0.6 + Math.sin(t * 12) * 0.2})`; for (let i = 0; i < 10; i++) ctx.fillRect(344 + i * 7, 335 - Math.abs(Math.sin(t * 9 + i)) * 20, 4, Math.abs(Math.sin(t * 9 + i)) * 20 + 2);
    ctx.fillStyle = '#c9a24a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(445 + i * 18, 330, 6, 0, TAU); ctx.fill(); }
    // laptop với những dòng lệnh đang chạy
    ctx.fillStyle = '#1a1c22'; ctx.fillRect(540, 352, 120, 8);
    ctx.fillStyle = '#22252c'; ctx.beginPath(); ctx.moveTo(552, 352); ctx.lineTo(560, 280); ctx.lineTo(650, 280); ctx.lineTo(648, 352); ctx.fill();
    ctx.fillStyle = '#08120c'; ctx.beginPath(); ctx.moveTo(558, 346); ctx.lineTo(565, 286); ctx.lineTo(644, 286); ctx.lineTo(643, 346); ctx.fill();
    ctx.fillStyle = '#5adc8a';
    for (let i = 0; i < 7; i++) { const w = 20 + ((i * 37 + Math.floor(t * 3)) % 50); ctx.fillRect(568, 292 + i * 7.5, w, 2.2); }
    if (Math.sin(t * 6) > 0) ctx.fillRect(568, 344, 6, 2.2);
    glow(ctx, 604, 316, 90, '90,220,140', 0.12);
    ctx.strokeStyle = '#3a3a40'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(480, 300); ctx.lineTo(500, 220); ctx.stroke();
    glow(ctx, 380, 325, 180, '120,255,140', 0.12);
    glow(ctx, 710, 190, 260, '255,130,60', 0.12 + Math.sin(t * 7) * 0.03);
    ctx.save(); ctx.scale(2.2, 2.2); drawCharacter(ctx, 110, 196, 0.15, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
  },
  townBurning(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 3, 60, 0.6);
    ctx.save(); ctx.translate(-t * 6, 0);
    mountains(ctx, 2, 330, 60, '#0e1020');
    skyline(ctx, 11, 400, '#0a0a14', 0.03, 40, 150, -10, W + 200);
    fire(ctx, 260, 395, 1.6, t); fire(ctx, 560, 400, 1.2, t + 2); fire(ctx, 820, 392, 1.4, t + 4);
    smoke(ctx, 260, 360, 1.4, t); smoke(ctx, 820, 360, 1.2, t + 3);
    ctx.restore();
    ground(ctx, 400, '#1e1a18', '#0c0a0a');
    for (let i = 0; i < 9; i++) zombie(ctx, ((i * 120 + t * 14) % (W + 100)) - 50, 470 + (i % 3) * 18, 0.9 + (i % 2) * 0.2, '#070608', t);
  },
  grandpaHouse(ctx, t) {
    sky(ctx, [[0, '#0a0a1a'], [0.7, '#3a2440'], [1, '#7a3a3a']]);
    moon(ctx, 760, 110, 30);
    mountains(ctx, 5, 330, 120, '#141428', 80);
    ground(ctx, 400, '#2a2620', '#100e0c');
    ctx.fillStyle = '#1a1414'; ctx.fillRect(300, 280, 220, 130);
    ctx.beginPath(); ctx.moveTo(280, 284); ctx.lineTo(410, 200); ctx.lineTo(540, 284); ctx.fill();
    ctx.fillStyle = `rgba(255,190,90,${0.6 + Math.sin(t * 6) * 0.08})`; ctx.fillRect(340, 310, 34, 34); ctx.fillRect(440, 310, 34, 34);
    glow(ctx, 410, 330, 160, '255,170,80', 0.15);
    ctx.fillStyle = '#7c6e4d'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(560 + i * 26, 404 - (i % 2) * 14, 14, 8, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(552, 368, 190, 10);
    person(ctx, 620, 404, 0.75, '#0a0a10', 'gun', t);
  },
  // Hết chương 1
  titanFalls(ctx, t) {
    sky(ctx, BLOOD); moon(ctx, 760, 100, 40, '#d8432e');
    skyline(ctx, 21, 420, '#0e0608', 0.01);
    ground(ctx, 420, '#2a1a18', '#0e0808');
    glow(ctx, 600, 400, 260, '255,60,40', 0.12);
    bigFall(ctx, 560, 470, t, '#3a2a26');
    ctx.fillStyle = '#7c6e4d'; ctx.fillRect(160, 400, 80, 80);
    person(ctx, 120, 480, 0.8, '#08080c', 'gun', t);
  },
  heliLanding(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 200, 380, 30);
    mountains(ctx, 9, 360, 80, '#3a2a3a');
    ctx.fillStyle = '#1a1418'; ctx.beginPath(); ctx.moveTo(0, H); ctx.quadraticCurveTo(480, 300, W, H); ctx.fill();
    const k = ease(t / 4);
    heli(ctx, lerp(W + 100, 520, k), lerp(120, 300, k), 1.3, t);
    for (let i = 0; i < 3; i++) person(ctx, 300 + i * 40, 470 - i * 6, 0.7, '#0e0a0e', 'wave', t + i);
    for (let i = 0; i < 18; i++) { const a = (t * 3 + i) % 1; ctx.fillStyle = `rgba(200,180,160,${0.3 * (1 - a)})`; ctx.beginPath(); ctx.arc(520 + Math.cos(i) * a * 160, 400 + a * 30, 10 + a * 20, 0, TAU); ctx.fill(); }
  },
  heliDoor(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 820, 330, 26);
    mountains(ctx, 9, 360, 60, '#3a2a3a');
    ctx.fillStyle = '#1a1418'; ctx.fillRect(0, 420, W, H - 420);
    // thân trực thăng nhìn ngang
    ctx.fillStyle = '#1a1a22';
    roundRect(ctx, 300, 200, 360, 170, 60); ctx.fill();
    ctx.fillRect(640, 250, 300, 34); ctx.fillRect(920, 200, 24, 90);
    ctx.fillStyle = 'rgba(140,190,230,0.45)'; roundRect(ctx, 310, 220, 70, 70, 26); ctx.fill();
    ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(320, 410); ctx.lineTo(640, 410); ctx.moveTo(370, 370); ctx.lineTo(360, 410); ctx.moveTo(590, 370); ctx.lineTo(600, 410); ctx.stroke();
    const bl = 300 * Math.abs(Math.cos(t * 26));
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(480 - bl, 182); ctx.lineTo(480 + bl, 182); ctx.stroke();
    ctx.fillRect(472, 182, 16, 20);
    // khoang cửa mở có đèn bên trong
    ctx.fillStyle = 'rgba(255,220,160,0.35)'; ctx.fillRect(420, 230, 170, 140);
    ctx.save(); ctx.scale(1.5, 1.5); drawCharacter(ctx, 330, 246, -0.4, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
    // Lan và Ông Tư ở lại dưới đất
    ctx.save(); ctx.scale(1.5, 1.5); if (metHas('lan')) drawCharacter(ctx, 200, 280, 0.9, 'pistol', 22, 0, t, CHARACTERS.lan); if (metHas('tu')) drawCharacter(ctx, 160, 282, 0.7, 'rifle', 38, 0, t + 1, CHARACTERS.tu); ctx.restore();
    const close = ease((t - 4) / 2);
    ctx.fillStyle = '#24242c'; ctx.fillRect(420, 230, 170 * close, 140);
    for (let i = 0; i < 14; i++) { const a = (t * 2.5 + i / 14) % 1; ctx.fillStyle = `rgba(200,180,160,${0.25 * (1 - a)})`; ctx.beginPath(); ctx.arc(480 + Math.cos(i * 2) * a * 260, 425 + a * 20, 10 + a * 20, 0, TAU); ctx.fill(); }
  },
  heliOverSea(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 760, 330, 34);
    sea(ctx, 340, t, '#2a2a40', 'rgba(255,200,150,');
    heli(ctx, 300 + Math.sin(t * 0.5) * 30, 180 + Math.sin(t) * 6, 1.1, t, false);
    ctx.fillStyle = '#1a1626'; ctx.beginPath(); ctx.moveTo(W - 220, 340); ctx.lineTo(W - 120, 300); ctx.lineTo(W, 330); ctx.lineTo(W, 340); ctx.fill();
  },
  harborDrop(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 13, 70); moon(ctx, 760, 90, 30);
    sea(ctx, 330, t);
    ctx.fillStyle = '#191a2c';
    for (const cx of [460, 680]) { ctx.fillRect(cx, 200, 5, 140); ctx.fillRect(cx + 40, 200, 5, 140); ctx.fillRect(cx - 90, 190, 200, 10); }
    ctx.fillStyle = '#26282e'; ctx.fillRect(0, 380, W, H - 380);
    const k = ease(t / 5);
    heli(ctx, lerp(380, -200, k), lerp(260, 80, k), 0.9, t);
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 250, 340, 0.3, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
  },
  // Hết màn 1
  shipArrives(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 300, 320, 30);
    sea(ctx, 330, t, '#3a2a40', 'rgba(255,200,150,');
    const k = ease(t / 6);
    ship(ctx, lerp(W + 200, 600, k), 334, 1.4);
    if (t > 2 && t < 4) for (let i = 0; i < 3; i++) { ctx.strokeStyle = `rgba(255,240,200,${0.4 - i * 0.1})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lerp(W + 200, 600, k) - 20, 210, 20 + i * 18 + (t % 1) * 20, -0.8, 0.2); ctx.stroke(); }
    ctx.fillStyle = '#2a2830'; ctx.fillRect(0, 400, 380, H - 400);
    person(ctx, 280, 400, 0.7, '#0e0a10', 'wave', t);
  },
  shipDeck(ctx, t) {
    sky(ctx, DAWN);
    sea(ctx, 360, t, '#3a2a40', 'rgba(255,200,150,');
    ship(ctx, 560, 380, 2.0);
    ctx.save(); ctx.scale(1.25, 1.25); if (metHas('bao')) drawCharacter(ctx, 420, 254, -0.6, 'smg', 30, 0, t, CHARACTERS.bao); if (metHas('mai')) drawCharacter(ctx, 460, 254, -0.5, 'shotgun', 34, 0, t + 1, CHARACTERS.mai); ctx.restore();
    ctx.fillStyle = '#2a2830'; ctx.fillRect(0, 430, 260, H - 430);
    person(ctx, 180, 430, 0.7, '#0e0a10', 'stand', t);
  },
  // Màn 2
  radioSignal(ctx, t) {
    ctx.fillStyle = '#0e1418'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,200,160,0.12)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(120,200,160,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(120, 420); ctx.bezierCurveTo(300, 380, 420, 300, 620, 200); ctx.stroke();
    ctx.fillStyle = '#7ad0a0'; ctx.font = '600 14px "Roboto Mono", monospace';
    ctx.fillText(L("VỌNG HẢI", "VONG HAI"), 90, 446); ctx.fillText(L("HỒNG SƠN", "HONG SON"), 630, 196);
    radioWaves(ctx, 620, 200, t, '120,240,160');
    ctx.fillStyle = `rgba(255,80,60,${0.6 + Math.sin(t * 6) * 0.4})`; ctx.beginPath(); ctx.arc(620, 200, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7ad0a0'; ctx.font = '500 12px "Roboto Mono", monospace';
    ctx.fillText(`${L('TẦN SỐ', 'FREQ')} 144.${String(Math.floor(t * 7) % 100).padStart(2, '0')} MHz · ${L('TÍN HIỆU CẦU CỨU', 'DISTRESS SIGNAL')}`, 40, 50);
  },
  riverBoat(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 17, 80); moon(ctx, 220, 90, 26);
    mountains(ctx, 19, 300, 140, '#10142a', 70);
    mountains(ctx, 23, 360, 90, '#0c1020', 60);
    sea(ctx, 380, t, '#0a0e1c', 'rgba(220,220,240,');
    for (let i = 0; i < 22; i++) { ctx.fillStyle = `rgba(240,230,200,${0.06 + (i % 3) * 0.04})`; ctx.fillRect(200 + Math.sin(i + t) * 20, 386 + i * 7, 40 + (i % 4) * 14, 2); } // ánh trăng trên sông
    const bx = 300 + t * 16;
    glow(ctx, bx, 390, 120, '255,230,160', 0.12);
    ctx.fillStyle = '#3a3440'; ctx.beginPath(); ctx.moveTo(bx - 60, 390); ctx.lineTo(bx + 70, 390); ctx.lineTo(bx + 54, 406); ctx.lineTo(bx - 52, 406); ctx.fill();
    ctx.fillStyle = '#5a5060'; ctx.fillRect(bx - 56, 388, 124, 3);
    ctx.save(); ctx.scale(0.9, 0.9); drawCharacter(ctx, bx / 0.9, 392 / 0.9, 0.2, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
    ctx.strokeStyle = 'rgba(220,220,240,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx - 50, 400); ctx.lineTo(bx - 200, 410); ctx.stroke();
    glow(ctx, bx + 58, 394, 40, '255,230,160', 0.4);
  },
  damGate(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 29, 60);
    mountains(ctx, 31, 250, 100, '#141a2c');
    ctx.fillStyle = '#2a2d36'; ctx.beginPath(); ctx.moveTo(100, H); ctx.lineTo(200, 220); ctx.lineTo(W, 220); ctx.lineTo(W, H); ctx.fill();
    for (let x = 240; x < W; x += 70) { ctx.fillStyle = 'rgba(255,210,120,0.85)'; ctx.fillRect(x, 206, 6, 4); glow(ctx, x + 3, 210, 30, '255,210,120', 0.2); }
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#14161c'; ctx.fillRect(330 + i * 150, 260, 60, 40); for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(150,180,220,0.2)'; ctx.fillRect(334 + i * 150 + k * 9, 300, 2, 240); } }
    ctx.save(); ctx.scale(1.5, 1.5); drawCharacter(ctx, 100, 340, 0, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
  },
  damCrack(ctx, t) {
    sky(ctx, DAWN);
    ctx.fillStyle = '#2a2d36'; ctx.fillRect(0, 160, W, H - 160);
    ctx.strokeStyle = '#0a0a0e'; ctx.lineWidth = 4;
    const k = Math.min(1, t / 2.5);
    ctx.beginPath(); ctx.moveTo(480, 160);
    const pts = [[470, 220], [500, 270], [460, 330], [510, 400], [480, 470], [520, 540]];
    pts.slice(0, Math.ceil(k * pts.length)).forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke();
    if (t > 2) for (let i = 0; i < 30; i++) {
      const a = ((t * 2 + i / 30) % 1);
      ctx.fillStyle = `rgba(160,190,230,${0.6 * (1 - a)})`;
      ctx.beginPath(); ctx.arc(490 + Math.sin(i * 3) * 30 + a * (i % 2 ? 140 : -140), 300 + a * 260, 6 + a * 14, 0, TAU); ctx.fill();
    }
    bigFall(ctx, 760, 540, t, '#141410');
  },
  steelGate(ctx, t) {
    ctx.fillStyle = '#0e1016'; ctx.fillRect(0, 0, W, H);
    const k = ease((t - 2) / 5);
    const gap = lerp(380, 0, k);
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - gap / 2, 80, gap, 400); ctx.clip();
    sky(ctx, DAWN);
    mountains(ctx, 33, 380, 80, '#2a2030');
    for (const [px, ph, id] of [[420, 0, 'hung'], [540, 1.3, 'linh']]) {
      if (!metHas(id)) continue;
      person(ctx, px, 470, 0.9, '#0a080c', 'gun', t);
      if (Math.sin(t * 22 + ph) > 0.4) glow(ctx, px + 52, 396, 40, '255,200,100', 0.8);
    }
    for (let i = 0; i < 8; i++) zombie(ctx, 640 + i * 40 - (t * 10) % 40, 480, 0.9, '#080608', t + i);
    ctx.restore();
    ctx.fillStyle = '#3a3e48';
    ctx.fillRect(0, 60, W / 2 - gap / 2, 440); ctx.fillRect(W / 2 + gap / 2, 60, W / 2, 440);
    ctx.fillStyle = '#e8c040'; for (let x = 0; x < W; x += 60) { if (Math.abs(x - W / 2) > gap / 2) { ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x + 30, 470); ctx.lineTo(x + 50, 500); ctx.lineTo(x + 20, 500); ctx.fill(); } }
  },
  baseInterior(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 37, 50);
    mountains(ctx, 39, 280, 80, '#141a2a');
    ctx.fillStyle = '#1b1f2c'; ctx.fillRect(420, 240, 380, 180);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 11; c++) { ctx.fillStyle = (r + c) % 3 ? 'rgba(140,220,230,0.5)' : 'rgba(255,210,120,0.55)'; ctx.fillRect(434 + c * 33, 256 + r * 30, 18, 12); }
    lattice(ctx, 860, 90, 420, 22, '#1a1d28');
    const a = Math.sin(t * 0.7) * 0.5 + 0.7;
    const g = ctx.createLinearGradient(260, 220, 260 + Math.cos(a) * 600, 220 + Math.sin(a) * 300);
    g.addColorStop(0, 'rgba(255,245,210,0.3)'); g.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(260, 220); ctx.lineTo(260 + Math.cos(a) * 600 - 60, 220 + Math.sin(a) * 300 + 60); ctx.lineTo(260 + Math.cos(a) * 600 + 60, 220 + Math.sin(a) * 300 - 60); ctx.fill();
    ground(ctx, 420, '#2c2e33', '#141518');
    ctx.save(); ctx.scale(1.4, 1.4); if (metHas('khoa')) drawCharacter(ctx, 170, 330, 0.2, 'pistol', 22, 0, t, CHARACTERS.khoa); if (metHas('vy')) drawCharacter(ctx, 205, 332, 0.4, 'smg', 30, 0, t + 1, CHARACTERS.vy); drawCharacter(ctx, 110, 334, 0, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
  },
  // Hết màn 2
  zeroFalls(ctx, t) {
    sky(ctx, BLOOD); moon(ctx, 760, 100, 40, '#d8432e');
    ctx.fillStyle = '#3a3e48'; ctx.fillRect(0, 200, 160, 300);
    ground(ctx, 440, '#2c2a2a', '#100e0e');
    bigFall(ctx, 560, 480, t, '#d8d0c4');
  },
  broadcastTower(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 160, 400, 30);
    mountains(ctx, 41, 400, 80, '#3a2a3a');
    lattice(ctx, 560, 60, 470, 40, '#1a1418');
    radioWaves(ctx, 560, 64, t);
    radioWaves(ctx, 560, 64, t + 1.5, '255,200,140');
    ground(ctx, 470, '#2a2228', '#100c10');
    person(ctx, 520, 470, 0.6, '#0e0a10', 'stand', t);
  },
  coolerBox(ctx, t) {
    ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, W, H);
    glow(ctx, W / 2, 260, 340, '140,220,230', 0.12);
    ctx.fillStyle = '#d8dce0'; ctx.fillRect(360, 250, 240, 140);
    ctx.fillStyle = '#b8bcc0'; ctx.fillRect(360, 250, 240, 26);
    ctx.fillStyle = '#c03030'; ctx.fillRect(470, 300, 20, 60); ctx.fillRect(450, 320, 60, 20);
    ctx.fillStyle = `rgba(80,255,120,${0.6 + Math.sin(t * 4) * 0.3})`; ctx.beginPath(); ctx.arc(580, 290, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1c20'; ctx.font = 'bold 11px "Roboto Mono", monospace'; ctx.fillText(L("CHỦNG GỐC · -80°C", "ORIGINAL STRAIN · -80°C"), 380, 380);
    for (let i = 0; i < 8; i++) { const a = (t * 0.4 + i / 8) % 1; ctx.fillStyle = `rgba(220,240,255,${0.2 * (1 - a)})`; ctx.beginPath(); ctx.arc(380 + i * 28, 250 - a * 60, 10 + a * 12, 0, TAU); ctx.fill(); }
  },
  // Màn 3
  highwayRoad(ctx, t) {
    sky(ctx, DUSK); sun(ctx, 480, 330, 26);
    ctx.fillStyle = '#2a1e28'; ctx.fillRect(0, 330, W, 30);
    ctx.fillStyle = '#1c1a1e'; ctx.beginPath(); ctx.moveTo(430, 340); ctx.lineTo(530, 340); ctx.lineTo(W + 200, H); ctx.lineTo(-200, H); ctx.fill();
    for (let i = 0; i < 8; i++) { const k = ((t * 0.5 + i / 8) % 1); const y = 340 + k * k * 200; ctx.fillStyle = `rgba(240,240,240,${0.6 * k})`; ctx.fillRect(478 - k * 4, y, 4 + k * 8, 6 + k * 18); }
    ctx.fillStyle = '#1e5a3a'; ctx.fillRect(640, 200, 140, 50); ctx.strokeStyle = '#d8e8d8'; ctx.strokeRect(644, 204, 132, 42);
    ctx.fillStyle = '#e8f0e8'; ctx.font = 'bold 12px sans-serif'; ctx.fillText(L("THỦ ĐÔ", "CAPITAL"), 656, 222); ctx.fillText('300 km ↑', 656, 238);
    truck(ctx, 480, 500, 1.4, '#3a3428');
    for (const fx of [180, 820]) fire(ctx, fx, 420, 1, t + fx);
  },
  carWall(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 43, 50);
    ctx.fillStyle = '#1b1c26'; ctx.fillRect(0, 280, W, 16);
    ground(ctx, 400, '#2a2b2f', '#141417');
    const cols = ['#5a2a22', '#2a3a5a', '#4a4a44', '#3a2a1e'];
    for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[i % 4]; ctx.fillRect(140 + i * 110, 380 - (i % 2) * 20, 100, 50); ctx.fillStyle = '#0a0a0e'; ctx.beginPath(); ctx.arc(160 + i * 110, 432 - (i % 2) * 20, 10, 0, TAU); ctx.arc(220 + i * 110, 432 - (i % 2) * 20, 10, 0, TAU); ctx.fill(); }
    fire(ctx, 380, 380, 1, t); fire(ctx, 700, 370, 0.8, t + 2);
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 80, 350, -0.1, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
    for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i * 0.25) % 1; zombie(ctx, 900 - k * 200, 300 + Math.sin(k * Math.PI) * -100, 0.7, '#0a080a', t); }
  },
  juggernautFalls(ctx, t) {
    sky(ctx, BLOOD);
    ctx.fillStyle = '#1b1c26'; ctx.fillRect(0, 300, W, 16);
    ground(ctx, 420, '#2a2b2f', '#141417');
    bigFall(ctx, 560, 480, t, '#3a3a40');
  },
  tollGate(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 760, 360, 30);
    ground(ctx, 400, '#2a2628', '#121012');
    ctx.fillStyle = '#2a2a34'; ctx.fillRect(200, 220, 560, 30);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = '#1e1e26'; ctx.fillRect(230 + i * 120, 250, 30, 150); ctx.fillStyle = 'rgba(255,220,140,0.6)'; ctx.fillRect(236 + i * 120, 270, 18, 12); }
    ctx.fillStyle = '#e8e8e8'; ctx.font = 'bold 14px sans-serif'; ctx.fillText(L("TRẠM THU PHÍ · CỬA NGÕ THỦ ĐÔ", "TOLL PLAZA · CAPITAL GATE"), 330, 242);
    truck(ctx, 420, 420, 1.2, '#4a3a28');
    if (metHas('tuan')) { ctx.save(); ctx.scale(1.3, 1.3); drawCharacter(ctx, 400, 324, 0.2, 'shotgun', 34, 0, t, CHARACTERS.tuan); ctx.restore(); }
    const k = (t * 0.08) % 1;
    ctx.save(); ctx.translate(lerp(-100, W + 100, k), 120); ctx.fillStyle = '#1a1620';
    ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.lineTo(50, -4); ctx.lineTo(-40, -6); ctx.fill(); ctx.fillRect(-8, -24, 14, 44); ctx.restore();
    person(ctx, 120, 470, 0.7, '#0e0a10', 'walk', t);
  },
  capitalSkyline(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 47, 50, 0.6);
    skyline(ctx, 51, 420, '#121428', 0.04, 120, 300);
    skyline(ctx, 53, 420, '#0c0e1e', 0.06, 60, 200);
    ctx.fillStyle = '#0a0c18'; ctx.beginPath(); ctx.moveTo(470, 420); ctx.lineTo(480, 80); ctx.lineTo(490, 420); ctx.fill();
    if (Math.sin(t * 3) > 0.4) glow(ctx, 480, 82, 24, '255,40,30', 0.8);
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(700, 250, 110, 170); ctx.fillStyle = '#c03030'; ctx.fillRect(744, 270, 22, 60); ctx.fillRect(725, 289, 60, 22);
    glow(ctx, 755, 300, 120, '255,80,80', 0.15);
    ground(ctx, 420, '#2e2c2c', '#151414');
    person(ctx, 200, 480, 0.8, '#0a0a10', 'walk', t);
  },
  metroMouth(ctx, t) {
    ctx.fillStyle = '#121218'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#05050a'; ctx.beginPath(); ctx.moveTo(300, 160); ctx.lineTo(660, 160); ctx.lineTo(760, 460); ctx.lineTo(200, 460); ctx.fill();
    for (let i = 0; i < 6; i++) { ctx.fillStyle = '#1e1e26'; ctx.fillRect(260 + i * 16, 300 + i * 26, 440 - i * 4, 8); }
    ctx.fillStyle = '#c03030'; ctx.beginPath(); ctx.arc(480, 120, 22, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.fillText('M', 468, 130);
    for (let i = 0; i < 12; i++) { const ex = 340 + (i * 53) % 280, ey = 200 + (i * 37) % 160; if (Math.sin(t * 2 + i * 1.7) > 0.2) { ctx.fillStyle = '#ff3b2f'; ctx.fillRect(ex, ey, 3, 2); ctx.fillRect(ex + 7, ey, 3, 2); } }
    for (let i = 0; i < 6; i++) { const a = (t * 0.3 + i / 6) % 1; ctx.fillStyle = `rgba(200,220,240,${0.12 * (1 - a)})`; ctx.beginPath(); ctx.arc(480 + Math.sin(i) * 60, 300 - a * 200, 30 + a * 60, 0, TAU); ctx.fill(); }
  },
  // Kết thúc
  queenFalls(ctx, t) {
    sky(ctx, BLOOD);
    skyline(ctx, 57, 430, '#0e0608', 0.01, 100, 260);
    ground(ctx, 430, '#2a1a1e', '#0e080a');
    bigFall(ctx, 560, 480, t, '#3a2440');
    for (let i = 0; i < 10; i++) { const k = Math.min(1, Math.max(0, (t - 1.5 - i * 0.08))); ctx.save(); ctx.translate(200 + i * 70, 490); ctx.rotate(k * 1.4); ctx.fillStyle = '#1a1020'; ctx.fillRect(-6, -40, 12, 40); ctx.beginPath(); ctx.arc(0, -46, 7, 0, TAU); ctx.fill(); ctx.restore(); }
  },
  hospitalRoof(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 200, 380, 32);
    skyline(ctx, 61, 470, '#2a1e2a', 0.02, 80, 220);
    ctx.fillStyle = '#d8d8d4'; ctx.fillRect(360, 300, 340, 240);
    ctx.fillStyle = '#c03030'; ctx.fillRect(510, 330, 40, 110); ctx.fillRect(475, 365, 110, 40);
    ctx.strokeStyle = 'rgba(230,200,60,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(530, 296, 110, 18, 0, 0, TAU); ctx.stroke();
    const k = ease(t / 4);
    heli(ctx, lerp(W + 120, 560, k), lerp(100, 250, k), 1.1, t, false);
    person(ctx, 420, 300, 0.55, '#0e0a10', 'wave', t);
  },
  heliSwarm(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 480, 380, 40);
    skyline(ctx, 63, 470, '#2a1e2a', 0.04, 100, 280);
    for (let i = 0; i < 6; i++) { const k = ((t * 0.07 + i * 0.17) % 1); heli(ctx, lerp(-120, W + 120, k), 90 + i * 34 + Math.sin(t + i) * 6, 0.45 + (i % 3) * 0.12, t + i, false); }
  },
  // ---------- Màn 4 · 5 ----------
  signalScope(ctx, t) { // màn hình laptop hiện sóng 19 hertz
    ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1a1c22'; ctx.fillRect(140, 70, 680, 400);
    ctx.fillStyle = '#04100a'; ctx.fillRect(160, 90, 640, 340);
    ctx.strokeStyle = 'rgba(90,220,140,0.15)'; ctx.lineWidth = 1;
    for (let x = 160; x < 800; x += 40) { ctx.beginPath(); ctx.moveTo(x, 90); ctx.lineTo(x, 430); ctx.stroke(); }
    for (let y = 90; y < 430; y += 40) { ctx.beginPath(); ctx.moveTo(160, y); ctx.lineTo(800, y); ctx.stroke(); }
    ctx.strokeStyle = '#5adc8a'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x < 640; x += 3) { const y = 260 + Math.sin((x + t * 120) * 0.05) * 30 * (0.5 + 0.5 * Math.sin(x * 0.01 + t)) + (Math.sin(x * 0.9 + t * 30) * 4); if (x === 0) ctx.moveTo(160 + x, y); else ctx.lineTo(160 + x, y); }
    ctx.stroke();
    ctx.fillStyle = '#5adc8a'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText(L("TẦN SỐ PHÁT HIỆN: 19.0 Hz", "DETECTED FREQUENCY: 19.0 Hz"), 190, 130);
    if (Math.sin(t * 5) > 0) { ctx.fillStyle = '#ff5a45'; ctx.fillText(L("● TÍN HIỆU LẶP LẠI", "● REPEATING SIGNAL"), 190, 410); }
    glow(ctx, 480, 260, 300, '90,220,140', 0.08);
  },
  factoryGate(ctx, t) {
    sky(ctx, DUSK);
    skyline(ctx, 71, 380, '#1a1420', 0.04, 60, 160, 200, W);
    for (const x of [300, 360, 640]) { ctx.fillStyle = '#120e14'; ctx.fillRect(x, 120, 26, 280); smoke(ctx, x + 13, 110, 1.2, t, '60,50,56'); }
    ground(ctx, 400, '#2a2624', '#121010');
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#3a5a8a' : '#c8b030'; ctx.fillRect(560 + i * 34, 360 - (i % 2) * 8, 30, 48); }
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 230, 296, 0.2, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
    for (let i = 0; i < 5; i++) zombie(ctx, 820 + i * 30 - (t * 12) % 30, 410, 0.8, '#0a0808', t + i);
  },
  furnaceFalls(ctx, t) {
    sky(ctx, BLOOD); moon(ctx, 760, 100, 40, '#d8432e');
    ground(ctx, 440, '#2a1e1a', '#100a08');
    bigFall(ctx, 560, 440, t, '#2a140c');
    for (let i = 0; i < 6; i++) fire(ctx, 470 + i * 50, 440, 1.1, t + i);
    glow(ctx, 560, 380, 260, '255,120,40', 0.25);
  },
  vaccineLab(ctx, t) {
    ctx.fillStyle = '#0e1418'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) {
      const x = 120 + i * 130;
      ctx.fillStyle = '#c8d4d8'; ctx.fillRect(x, 180, 70, 200);
      ctx.fillStyle = `rgba(90,200,220,${0.5 + Math.sin(t * 2 + i) * 0.15})`; ctx.fillRect(x + 8, 220 + Math.sin(t + i) * 6, 54, 150);
      ctx.fillStyle = '#5a6a70'; ctx.fillRect(x - 4, 170, 78, 12);
    }
    ctx.fillStyle = '#20282c'; ctx.fillRect(0, 380, W, H - 380);
    glow(ctx, 480, 280, 400, '90,200,220', 0.1);
    ctx.save(); ctx.scale(1.3, 1.3); drawCharacter(ctx, 360, 330, 0.1, 'pistol', 22, 0, t, CHARACTERS.phong);
    if (metHas('thao')) drawCharacter(ctx, 420, 332, -0.2, 'smg', 30, 0, t + 1, CHARACTERS.thao);
    if (metHas('son')) drawCharacter(ctx, 300, 334, 0.3, 'shotgun', 34, 0, t + 2, CHARACTERS.son);
    ctx.restore();
  },
  airportRunway(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 81, 80);
    ground(ctx, 380, '#22232a', '#0e0e12');
    for (let x = 0; x < W; x += 60) { ctx.fillStyle = Math.sin(t * 4 + x) > 0 ? 'rgba(120,200,255,0.9)' : 'rgba(255,220,120,0.9)'; ctx.fillRect(x + ((t * 40) % 60), 420, 8, 4); }
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; for (let x = 0; x < W; x += 120) ctx.fillRect(x + ((t * 40) % 120), 460, 60, 6);
    ctx.fillStyle = '#121219'; ctx.fillRect(760, 160, 30, 220);
    ctx.fillStyle = '#1a1c28'; ctx.fillRect(736, 140, 78, 30);
    ctx.fillStyle = 'rgba(140,220,255,0.4)'; ctx.fillRect(742, 146, 66, 16);
    glow(ctx, 775, 154, 120, '140,220,255', 0.2);
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 160, 300, 0.1, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
  },
  reaperFalls(ctx, t) {
    sky(ctx, BLOOD); moon(ctx, 200, 100, 40, '#d8432e');
    ground(ctx, 440, '#22232a', '#0e0e12');
    ctx.fillStyle = '#1a1c24'; ctx.beginPath(); ctx.ellipse(720, 410, 160, 26, 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(700, 410); ctx.lineTo(760, 470); ctx.lineTo(790, 470); ctx.lineTo(740, 410); ctx.fill();
    bigFall(ctx, 560, 440, t, '#14161a');
    fire(ctx, 760, 400, 1.4, t);
  },
  cargoPlane(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 760, 360, 30);
    mountains(ctx, 91, 380, 60, '#3a2a3a');
    const k = (t * 0.06) % 1;
    ctx.save(); ctx.translate(lerp(-160, W + 160, k), 220 - k * 80); ctx.rotate(-0.12);
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath(); ctx.ellipse(0, 0, 110, 18, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 56); ctx.lineTo(40, 56); ctx.lineTo(16, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, -50); ctx.lineTo(40, -50); ctx.lineTo(16, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-90, -6); ctx.lineTo(-116, -40); ctx.lineTo(-104, -40); ctx.lineTo(-80, -4); ctx.fill();
    ctx.fillStyle = 'rgba(255,90,60,0.9)'; ctx.beginPath(); ctx.arc(30, 56, 3, 0, TAU); ctx.fill();
    ctx.restore();
    ground(ctx, 440, '#2a1e28', '#120c12');
  },
  snowForest(ctx, t) {
    sky(ctx, [[0, '#0e1220'], [0.6, '#2a3248'], [1, '#6a7890']]);
    mountains(ctx, 101, 300, 100, '#2a3248'); mountains(ctx, 102, 360, 60, '#1e2638');
    for (let x = -10; x < W; x += 36) { ctx.fillStyle = '#0c1416'; const h = 80 + ((x * 37) % 60); ctx.beginPath(); ctx.moveTo(x - 20, 420); ctx.lineTo(x, 420 - h); ctx.lineTo(x + 20, 420); ctx.fill(); }
    ground(ctx, 410, '#c8d2de', '#7c8898');
    ctx.fillStyle = '#5a5e66'; ctx.beginPath(); ctx.moveTo(520, 430); ctx.lineTo(760, 400); ctx.lineTo(800, 380); ctx.lineTo(540, 390); ctx.fill();
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 200, 304, 0.2, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
    ctx.fillStyle = 'rgba(240,245,255,0.8)';
    for (let i = 0; i < 120; i++) { const x = (i * 97 + t * 30) % W, y = (i * 53 + t * 40 * (1 + (i % 3) * 0.3)) % H; ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 3), 0, TAU); ctx.fill(); }
  },
  wendigoFalls(ctx, t) {
    sky(ctx, [[0, '#0e0a14'], [0.6, '#2a1a2a'], [1, '#5a2a30']]); moon(ctx, 760, 100, 40, '#d8432e');
    ground(ctx, 440, '#a8b4c4', '#5a6474');
    ctx.strokeStyle = '#1a2230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(300, 470); ctx.lineTo(420, 450); ctx.lineTo(520, 480); ctx.lineTo(680, 455); ctx.stroke();
    bigFall(ctx, 560, 440, t, '#c8d8e0');
    if (t > 2) { ctx.fillStyle = 'rgba(10,20,40,0.85)'; ctx.beginPath(); ctx.ellipse(600, 470, 120 * Math.min(1, (t - 2) / 1.5), 18, 0, 0, TAU); ctx.fill(); }
  },
  frozenShore(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 480, 360, 34);
    ctx.fillStyle = '#9aa8b8'; ctx.fillRect(0, 360, W, H - 360);
    ctx.strokeStyle = 'rgba(40,60,80,0.4)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(i * 90, 380 + (i % 3) * 30); ctx.lineTo(i * 90 + 70, 400 + (i % 2) * 40); ctx.stroke(); }
    ctx.fillStyle = '#141820'; ctx.beginPath(); ctx.moveTo(620, 360); ctx.lineTo(680, 320); ctx.lineTo(820, 316); ctx.lineTo(900, 360); ctx.fill();
    ctx.fillStyle = '#d8d4cc'; ctx.fillRect(730, 230, 14, 90);
    lattice(ctx, 790, 170, 320, 12, '#141820');
    const k = Math.min(1, t * 0.08);
    person(ctx, lerp(160, 420, k), 450, 0.7, '#0a0a10', 'walk', t);
    if (metHas('tuyet')) person(ctx, lerp(130, 390, k), 452, 0.66, '#1a0a10', 'walk', t + 0.5);
  },
  lighthouse(ctx, t) {
    sky(ctx, NIGHT); stars(ctx, 111, 90);
    sea(ctx, 380, t, '#0a1020');
    ctx.fillStyle = '#10141c'; ctx.beginPath(); ctx.moveTo(380, 390); ctx.lineTo(460, 320); ctx.lineTo(700, 310); ctx.lineTo(820, 390); ctx.fill();
    ctx.fillStyle = '#d8d4cc'; ctx.beginPath(); ctx.moveTo(520, 320); ctx.lineTo(532, 130); ctx.lineTo(556, 130); ctx.lineTo(568, 320); ctx.fill();
    ctx.fillStyle = '#9a2a22'; ctx.fillRect(526, 200, 38, 16); ctx.fillRect(529, 250, 33, 14);
    ctx.fillStyle = '#2a2a30'; ctx.fillRect(526, 112, 38, 20);
    const a = t * 0.8;
    const g = ctx.createLinearGradient(544, 122, 544 + Math.cos(a) * 600, 122 + Math.sin(a) * 120);
    g.addColorStop(0, 'rgba(255,240,180,0.45)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(544, 122); ctx.lineTo(544 + Math.cos(a) * 600, 122 + Math.sin(a) * 120 - 40); ctx.lineTo(544 + Math.cos(a) * 600, 122 + Math.sin(a) * 120 + 40); ctx.fill();
    lattice(ctx, 660, 40, 316, 20, '#161a26');
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff3a2a' : '#4a1010'; ctx.beginPath(); ctx.arc(660, 38, 5, 0, TAU); ctx.fill();
    radioWaves(ctx, 660, 60, t, '120,255,140');
  },
  transmitterRoom(ctx, t) {
    ctx.fillStyle = '#080a0e'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const x = 40 + i * 130; ctx.fillStyle = '#161a20'; ctx.fillRect(x, 80, 100, 300); for (let k = 0; k < 14; k++) { ctx.fillStyle = Math.sin(t * 5 + i * 3 + k) > 0.3 ? 'rgba(90,220,140,0.9)' : 'rgba(255,90,60,0.6)'; ctx.fillRect(x + 10 + (k % 3) * 28, 96 + Math.floor(k / 3) * 30, 6, 4); } }
    ctx.fillStyle = '#1a1c22'; ctx.fillRect(300, 300, 360, 160);
    ctx.fillStyle = '#04100a'; ctx.fillRect(316, 316, 328, 120);
    ctx.fillStyle = '#5adc8a';
    for (let i = 0; i < 10; i++) { const w = 40 + ((i * 53 + Math.floor(t * 4)) % 200); ctx.fillRect(330, 326 + i * 10.5, w, 3); }
    if (Math.sin(t * 6) > 0) ctx.fillRect(330, 430, 10, 3);
    glow(ctx, 480, 380, 260, '90,220,140', 0.12);
    ctx.save(); ctx.scale(1.4, 1.4); drawCharacter(ctx, 190, 340, 0.1, 'pistol', 22, 0, t, CHARACTERS.phong);
    if (metHas('minh')) drawCharacter(ctx, 470, 342, -0.3, 'smg', 30, 0, t + 1, CHARACTERS.minh);
    ctx.restore();
  },
  callerFalls(ctx, t) {
    ctx.fillStyle = '#0a0c10'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) { ctx.strokeStyle = `rgba(120,255,140,${0.25 + Math.sin(t * 8 + i) * 0.2})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(560 + i * 8, 200); ctx.quadraticCurveTo(700, 60 + i * 10, 900, 40 + i * 20); ctx.stroke(); }
    ground(ctx, 440, '#22242a', '#0c0d10');
    bigFall(ctx, 560, 440, t, '#1e2a24');
    glow(ctx, 560, 300, 300, '120,255,140', 0.12 * Math.max(0, 1 - t / 4));
  },
  sleepWave(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 480, 380, 40);
    skyline(ctx, 121, 450, '#2a1e2a', 0.03, 60, 200);
    const r = (t * 160) % 900;
    for (let k = 0; k < 3; k++) { const rr = r + k * 120; ctx.strokeStyle = `rgba(160,255,190,${Math.max(0, 0.5 - rr / 1600)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(480, 400, rr, rr * 0.35, 0, Math.PI, TAU); ctx.stroke(); }
    ground(ctx, 450, '#2a1e28', '#120c12');
    for (let i = 0; i < 9; i++) {
      const x = 80 + i * 100, fall = Math.min(1, Math.max(0, (t - 0.6 - Math.abs(i - 4) * 0.4) / 0.8));
      ctx.save(); ctx.translate(x, 470); ctx.rotate(fall * 1.45); zombie(ctx, 0, 0, 0.7, '#0c0a0c', t + i); ctx.restore();
    }
  },
  homecoming(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 760, 330, 34);
    mountains(ctx, 131, 360, 80, '#4a3040');
    ctx.fillStyle = '#2a1e22'; ctx.beginPath(); ctx.moveTo(0, 420); ctx.quadraticCurveTo(300, 300, 620, 420); ctx.fill();
    ctx.fillStyle = '#1e1418'; ctx.fillRect(120, 330, 120, 90); ctx.beginPath(); ctx.moveTo(110, 330); ctx.lineTo(180, 290); ctx.lineTo(250, 330); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,140,0.7)'; ctx.fillRect(150, 350, 20, 18);
    ground(ctx, 420, '#3a2a2a', '#1a1214');
    ctx.save(); ctx.scale(1.3, 1.3); drawCharacter(ctx, 470, 340, -0.2, 'pistol', 22, 0, t, CHARACTERS.phong);
    if (metHas('lan')) drawCharacter(ctx, 300, 342, 0.4, 'pistol', 22, 0, t + 1, CHARACTERS.lan);
    if (metHas('tu')) drawCharacter(ctx, 260, 344, 0.3, 'rifle', 38, 0, t + 2, CHARACTERS.tu);
    ctx.restore();
  },
  graves(ctx, t) { // hai nấm mộ dưới chân đồi lúc hoàng hôn
    sky(ctx, DUSK); sun(ctx, 720, 360, 30);
    mountains(ctx, 131, 360, 80, '#3a2232');
    ctx.fillStyle = '#20141a'; ctx.beginPath(); ctx.moveTo(0, 430); ctx.quadraticCurveTo(320, 300, 640, 430); ctx.fill();
    ground(ctx, 425, '#2a1c20', '#0e080a');
    for (const [x, s] of [[360, 1], [450, 0.9]]) {
      ctx.fillStyle = '#1a1012'; ctx.beginPath(); ctx.ellipse(x, 436, 44 * s, 12, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = '#3a2a22'; ctx.fillRect(x - 3, 380 * s + 420 * (1 - s), 6, 56); ctx.fillRect(x - 16, 394 * s + 420 * (1 - s), 32, 6);
    }
    ctx.save(); ctx.scale(1.3, 1.3); drawCharacter(ctx, 560, 336, 1.15, 'pistol', 22, 0, t, CHARACTERS.phong); ctx.restore();
    for (let i = 0; i < 30; i++) { const x = (i * 97 + t * 14) % W, y = 300 + ((i * 53) % 140); ctx.fillStyle = 'rgba(200,180,170,0.25)'; ctx.fillRect(x, y, 2, 2); }
  },
  handoffScreen(ctx, t) { // màn hình máy phát tự chuyển quyền sang trạm 02
    ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1a1c22'; ctx.fillRect(140, 70, 680, 400);
    ctx.fillStyle = '#100406'; ctx.fillRect(160, 90, 640, 340);
    ctx.font = 'bold 18px monospace'; ctx.fillStyle = '#5adc8a';
    const lines = [L('> dao_tan_so --toan_quoc', '> invert_freq --nationwide'), L('  hoàn tất. bầy đàn: NGỦ', '  done. horde status: ASLEEP'), '', L('TRẠM 01 NGỪNG PHÁT.', 'STATION 01 OFFLINE.'), L('CHUYỂN QUYỀN ĐIỀU KHIỂN → TRẠM 02', 'TRANSFERRING CONTROL → STATION 02')];
    const shown = Math.min(lines.length, Math.floor(t * 1.6) + 1);
    for (let i = 0; i < shown; i++) { if (i >= 3) ctx.fillStyle = '#ff5a45'; ctx.fillText(lines[i], 190, 140 + i * 34); }
    const p = Math.min(1, Math.max(0, (t - 3) / 2.5));
    ctx.strokeStyle = '#ff5a45'; ctx.lineWidth = 2; ctx.strokeRect(190, 330, 580, 26);
    ctx.fillStyle = '#ff5a45'; ctx.fillRect(194, 334, 572 * p, 18);
    ctx.fillText(Math.round(p * 100) + '%', 190, 390);
    if (Math.sin(t * 6) > 0) ctx.fillRect(190 + ctx.measureText(lines[Math.max(0, shown - 1)] || '').width + 6, 126 + (shown - 1) * 34, 12, 18);
    glow(ctx, 480, 260, 320, '255,60,50', 0.07);
  },
  deepSignal(ctx, t) { // ăng-ten đỏ phía bên kia biển, sóng 19 hertz lan tới
    sky(ctx, NIGHT); stars(ctx, 141, 70, 0.6);
    sea(ctx, 330, t, '#060a16', 'rgba(255,90,70,');
    ctx.fillStyle = '#1a1e2c'; ctx.beginPath(); ctx.moveTo(620, 334); ctx.lineTo(690, 318); ctx.lineTo(780, 322); ctx.lineTo(860, 334); ctx.fill();
    ctx.strokeStyle = '#3a4058'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(740, 322); ctx.lineTo(740, 200); ctx.moveTo(726, 322); ctx.lineTo(740, 220); ctx.lineTo(754, 322); ctx.stroke();
    const on = Math.sin(t * 2.4) > 0.3;
    ctx.fillStyle = on ? '#ff3a2a' : '#4a1010'; ctx.beginPath(); ctx.arc(740, 198, 4, 0, TAU); ctx.fill();
    if (on) glow(ctx, 740, 198, 40, '255,60,40', 0.5);
    for (let k = 0; k < 4; k++) { const r = ((t * 70) + k * 90) % 360; ctx.strokeStyle = `rgba(255,70,60,${Math.max(0, 0.4 - r / 900)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(740, 200, r, r * 0.3, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = '#05060a'; ctx.fillRect(0, 420, W, H - 420);
    ctx.save(); ctx.scale(1.6, 1.6); drawCharacter(ctx, 150, 300, 1.1, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
    glow(ctx, 740, 260, 380, '255,40,40', 0.06 + Math.max(0, Math.sin(t * 2.4)) * 0.05);
  },
  phongHeadphones(ctx, t) {
    sky(ctx, DAWN); sun(ctx, 700, 300, 50 + t);
    ctx.fillStyle = '#2a1e28'; ctx.fillRect(0, 440, W, H - 440);
    ctx.save(); ctx.translate(-120, -520); ctx.scale(3.6, 3.6); drawCharacter(ctx, 110, 260, 0.9, 'rifle', 44, 0, t, CHARACTERS.phong); ctx.restore();
    radioWaves(ctx, 300, 220, t, '255,230,180');
  },
};

// đồng đội đã từng gặp: chỉ những người này mới xuất hiện trong cắt cảnh
let MET = new Set();
export function setMet(list) { MET = new Set(list || []); }
const metHas = (id) => MET.has(id);

export function hasShot(id) { return !!SHOTS[id]; }

// Vẽ một shot toàn màn hình, có viền tối và hạt nhiễu phim
export function drawShot(ctx, id, t) {
  const f = SHOTS[id];
  if (!f) return false;
  ctx.save();
  // máy quay trôi rất chậm
  const z = 1 + Math.min(t, 12) * 0.006;
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  f(ctx, t);
  ctx.restore();
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (t < 0.6) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.6})`; ctx.fillRect(0, 0, W, H); } // mờ dần khi đổi cảnh
  return true;
}
