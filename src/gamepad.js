// Điều khiển bằng tay cầm (Gamepad API) và bàn phím mũi tên, cho máy cầm tay (vd. Powkiddy X35H chạy ROCKNIX),
// PC và điện thoại có tay cầm Bluetooth.
// Ban đêm: cần analog / D-pad di chuyển tâm ngắm, A hoặc R1 bắn, L1 ném lựu đạn, X nạp đạn, Y / R2 đổi súng tiếp, L2 súng trước, Start tạm dừng.
// Menu và cửa hàng: D-pad / cần trái chọn nút, A bấm, B quay lại, Start bỏ qua phim.
import { W, H } from './config.js';

// chỉ số nút theo bố cục "standard" của Gamepad API
const BTN = { A: 0, B: 1, X: 2, Y: 3, L1: 4, R1: 5, L2: 6, R2: 7, SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.22;
const AIM_SPEED = 620; // điểm logic mỗi giây khi đẩy hết cần

export class PadInput {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.prev = [];
    this.repeat = 0; // chống lặp khi giữ hướng trong menu
    this.lastDir = '';
    this.active = false; // đã từng dùng tay cầm hoặc phím mũi tên → hiện khung chọn
    this.padFiring = false;
    // bàn phím: mũi tên / Enter / Backspace dùng chung hệ chọn nút (máy chạy gptokeyb cũng ra phím)
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onKey(e) {
    const g = this.game;
    if (g.state === 'night') return; // ban đêm bàn phím do game.js xử lý
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (this.ui.handheld) { // bản máy cầm tay: giao diện vẽ bằng canvas
      const ui = this.ui;
      if (dir) { e.preventDefault(); ui.nav(dir); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'z') ui.press();
      else if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'x') { if (g.state === 'paused' && e.key === 'Escape') return; ui.back(); }
      else if (e.key === 'q' || e.key === 'PageUp') ui.tab(-1);
      else if (e.key === 'e' || e.key === 'PageDown') ui.tab(1);
      else if (e.key === 's') ui.start();
      return;
    }
    if (dir) { e.preventDefault(); this.active = true; this.move(dir); return; }
    if (e.key === 'Enter' && !this.ui.cut) { const f = this.focused(); if (f) { e.preventDefault(); f.click(); } }
    else if (e.key === 'Backspace' || e.key === 'Escape') this.back();
  }

  // ---------- vòng lặp ----------
  update(dt) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const p = pads[0];
    if (!p) return;
    const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const now = p.buttons.map((_, i) => b(i));
    const hit = (i) => now[i] && !this.prev[i];
    const ax = (i) => { const v = p.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD); };
    if (now.some(Boolean) || p.axes.some((v) => Math.abs(v) > 0.5)) this.active = true;

    const g = this.game;
    if (g.state === 'night') this.night(dt, now, hit, ax);
    else {
      if (this.padFiring) { g.firing = false; this.padFiring = false; }
      this.menu(dt, now, hit, ax);
    }
    this.prev = now;
  }

  night(dt, now, hit, ax) {
    const g = this.game;
    // cần trái hoặc cần phải đều ngắm được (máy một cần vẫn chơi được), cộng thêm D-pad
    let dx = ax(0) + ax(2), dy = ax(1) + ax(3);
    if (now[BTN.LEFT]) dx -= 1; if (now[BTN.RIGHT]) dx += 1;
    if (now[BTN.UP]) dy -= 1; if (now[BTN.DOWN]) dy += 1;
    const n = Math.hypot(dx, dy);
    if (n > 0) {
      const m = Math.min(1, n);
      // đẩy nhẹ thì ngắm chậm và chính xác, đẩy hết thì lia nhanh
      const step = AIM_SPEED * dt * m * (0.3 + 0.7 * m);
      g.aim = { x: Math.max(0, Math.min(W, g.aim.x + (dx / n) * step)), y: Math.max(0, Math.min(H, g.aim.y + (dy / n) * step)) };
    }
    const fire = now[BTN.A] || now[BTN.R1];
    if (fire && !this.padFiring) { g.firing = true; g.queuedAt = g.time; this.padFiring = true; }
    else if (!fire && this.padFiring) { g.firing = false; this.padFiring = false; }
    if (hit(BTN.L1)) g.throwGrenade();
    if (hit(BTN.X)) g.startReload();
    if (hit(BTN.Y) || hit(BTN.R2)) g.cycleWeapon(1);
    if (hit(BTN.L2)) g.cycleWeapon(-1);
    if (hit(BTN.START)) g.pause();
  }

  // giao diện vẽ lại (mua đồ, cộng giờ…) làm mất khung chọn: chọn lại đúng nút cũ
  restoreFocus() {
    if (this.ui.handheld || !this.active || this.focused()) return;
    const list = this.candidates();
    if (!list.length) return;
    const same = list.find((el) => `${el.dataset.act || 'link'}|${el.dataset.arg || ''}` === this.key);
    if (same) this.setFocus(same);
  }

  menu(dt, now, hit, ax) {
    const ui = this.ui;
    this.restoreFocus();
    if (ui.cut) { // phim: A tiếp, Start bỏ qua
      if (hit(BTN.A) || hit(BTN.B)) ui.advanceCut();
      if (hit(BTN.START)) ui.finishCut();
      return;
    }
    if (this.game.state === 'paused' && hit(BTN.START)) { this.game.resume(); return; }
    if (ui.handheld) { this.menuHandheld(dt, now, hit, ax); return; }
    let dir = '';
    const sx = ax(0), sy = ax(1);
    if (now[BTN.UP] || sy < -0.5) dir = 'up';
    else if (now[BTN.DOWN] || sy > 0.5) dir = 'down';
    else if (now[BTN.LEFT] || sx < -0.5) dir = 'left';
    else if (now[BTN.RIGHT] || sx > 0.5) dir = 'right';
    if (dir) {
      this.repeat -= dt;
      if (dir !== this.lastDir || this.repeat <= 0) { this.move(dir); this.repeat = dir === this.lastDir ? 0.11 : 0.32; }
    }
    this.lastDir = dir;
    if (hit(BTN.A)) { const f = this.focused(); if (f) f.click(); else this.move('down'); }
    if (hit(BTN.B)) this.back();
    // L1 / R1: đổi tab cửa hàng
    if (hit(BTN.L1) || hit(BTN.R1)) {
      const tabs = this.candidates().filter((el) => el.dataset.act === 'tab');
      const i = tabs.findIndex((el) => el.classList.contains('active') || el.classList.contains('on'));
      const t = tabs[(Math.max(0, i) + (hit(BTN.R1) ? 1 : -1) + tabs.length) % tabs.length];
      if (t) t.click();
    }
  }

  // bản máy cầm tay: giao diện canvas tự lo việc chọn nút
  menuHandheld(dt, now, hit, ax) {
    const ui = this.ui;
    const dir = this.heldDir(now, ax);
    if (dir) {
      this.repeat -= dt;
      if (dir !== this.lastDir || this.repeat <= 0) { ui.nav(dir); this.repeat = dir === this.lastDir ? 0.11 : 0.32; }
    }
    this.lastDir = dir;
    if (hit(BTN.A)) ui.press();
    if (hit(BTN.B)) ui.back();
    if (hit(BTN.L1)) ui.tab(-1);
    if (hit(BTN.R1)) ui.tab(1);
    if (hit(BTN.START)) ui.start();
  }

  heldDir(now, ax) {
    const sx = ax(0), sy = ax(1);
    if (now[BTN.UP] || sy < -0.5) return 'up';
    if (now[BTN.DOWN] || sy > 0.5) return 'down';
    if (now[BTN.LEFT] || sx < -0.5) return 'left';
    if (now[BTN.RIGHT] || sx > 0.5) return 'right';
    return '';
  }

  // ---------- chọn nút trên giao diện HTML ----------
  candidates() {
    const root = this.ui.root;
    const modal = root.querySelector('.modal-wrap');
    const scope = modal || root;
    return [...scope.querySelectorAll('[data-act], a.privacy-link')].filter((el) => {
      if (el.disabled || el.closest('[hidden]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden';
    });
  }

  focused() {
    const f = this.ui.root.querySelector('.pad-focus');
    return f && this.candidates().includes(f) ? f : null;
  }

  setFocus(el) {
    this.ui.root.querySelectorAll('.pad-focus').forEach((n) => n.classList.remove('pad-focus'));
    if (!el) return;
    this.key = `${el.dataset.act || 'link'}|${el.dataset.arg || ''}`;
    el.classList.add('pad-focus');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  move(dir) {
    this.restoreFocus();
    const list = this.candidates();
    if (!list.length) return;
    const cur = this.focused();
    if (!cur) { this.setFocus(list.find((el) => el.classList.contains('primary')) || list[0]); return; }
    const c = cur.getBoundingClientRect();
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bd = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const ddx = x - cx, ddy = y - cy;
      const along = dir === 'up' ? -ddy : dir === 'down' ? ddy : dir === 'left' ? -ddx : ddx;
      const side = dir === 'up' || dir === 'down' ? Math.abs(ddx) : Math.abs(ddy);
      if (along <= 2) continue;
      const d = along + side * 2.2;
      if (d < bd) { bd = d; best = el; }
    }
    if (best) this.setFocus(best);
  }

  // B: đóng hộp thoại, quay lại menu tạm dừng
  back() {
    const root = this.ui.root;
    const pick = (sel) => root.querySelector(sel);
    const el = pick('.modal-wrap [data-act="closeModal"]') || pick('[data-act="resume"]');
    if (el) el.click();
  }
}
