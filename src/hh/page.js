// Trang giao diện dạng danh sách cho bản máy cầm tay: chữ, nút, bộ chỉnh giờ…
// Mọi nút xếp theo một cột, lên/xuống để chọn, trang tự cuộn theo nút đang chọn.
import { C, DF, BF, font, wrap, rr, tri } from './draw.js';

const PAD = 14;
const BTN_LABEL = (b) => font(b.primary ? 700 : 600, 23, b.primary ? DF : BF);
const SUB = font(400, 18);
const RIGHT = font(700, 22, DF);

export const focusable = (b) => !!(b && (b.act || b.t === 'step'));
export const keyOf = (b) => b.key || `${b.act || b.t}|${b.arg ?? ''}`;

export function makePage(o) {
  return { blocks: [], footer: [], scroll: 0, focusKey: null, ...o, laid: false };
}

// tính vị trí từng khối; gọi lại khi trang đổi nội dung
export function layout(ctx, p) {
  const w = p.w - PAD * 2;
  let y = PAD;
  for (const b of p.blocks) {
    b._y = y;
    if (b.t === 'h') { b._f = font(700, b.size || 32, DF); b._lh = (b.size || 32) * 1.2; b._lines = wrap(ctx, b.text, w, b._f); b._h = b._lines.length * b._lh + 6; }
    else if (b.t === 'eyebrow') { b._f = font(600, 17, DF); b._lh = 22; b._lines = wrap(ctx, b.text.toUpperCase(), w, b._f); b._h = b._lines.length * b._lh + 2; }
    else if (b.t === 'p' || b.t === 'warn') {
      const size = b.size || 21;
      b._f = font(b.bold ? 600 : 400, size, BF);
      const inset = b.t === 'warn' ? 14 : 0;
      b._lh = size * 1.38;
      b._lines = wrap(ctx, b.text, w - inset * 2 - (b.indent || 0), b._f);
      b._h = b._lines.length * b._lh + (b.t === 'warn' ? 16 : 4);
    } else if (b.t === 'gap') b._h = b.h || 10;
    else if (b.t === 'dots') b._h = 22;
    else if (b.t === 'card') {
      const tw = w - (b.size || 120) - 18;
      b._tl = wrap(ctx, b.title, tw, font(700, 28, DF));
      b._sl = b.sub ? wrap(ctx, b.sub, tw, font(600, 17, DF)) : [];
      b._pl = wrap(ctx, b.text, tw, font(400, 20));
      b._h = Math.max((b.size || 120) + 4, b._sl.length * 22 + b._tl.length * 34 + b._pl.length * 27 + 8);
    } else if (b.t === 'btn' || b.t === 'step') {
      const iconW = b.icon ? (b.iconW || 74) + 14 : 0;
      ctx.font = RIGHT;
      const rw = b.t === 'step' ? 150 : b.right ? Math.max(ctx.measureText(b.right).width, b.tag ? 60 : 0) + 18 : 0;
      const tw = w - 28 - iconW - rw;
      b._ll = wrap(ctx, b.label, tw, BTN_LABEL(b));
      // more: chữ mô tả chỉ hiện khi nút đang được chọn (danh sách gọn, đỡ rối)
      const sub = [b.sub, b.more && keyOf(b) === p.focusKey ? b.more : ''].filter(Boolean).join('\n');
      b._sl = sub ? wrap(ctx, sub, tw, SUB) : [];
      b._iconW = iconW; b._rw = rw;
      b._h = Math.max(b.icon ? (b.iconH || 34) + 22 : 0, 18 + b._ll.length * 29 + b._sl.length * 23);
      b._h = Math.max(b._h, 52);
    } else b._h = 0;
    y += b._h + (b.t === 'btn' || b.t === 'step' ? 8 : 6);
  }
  p.contentH = y + PAD;
  p.laid = true;
  p._lf = p.focusKey;
}

export function focusList(p) {
  return [...p.blocks.filter(focusable), ...p.footer];
}

export function focused(p) {
  const list = focusList(p);
  return list.find((b) => keyOf(b) === p.focusKey) || null;
}

export function ensureFocus(p) {
  if (focused(p)) return;
  const list = focusList(p);
  const pick = list.find((b) => b.primary && !b.disabled) || list.find((b) => !b.disabled) || list[0];
  p.focusKey = pick ? keyOf(pick) : null;
}

// cuộn để nút đang chọn nằm trong khung nhìn
export function scrollToFocus(p) {
  const b = focused(p);
  const viewH = p.h - (p.footer.length ? 64 : 0);
  const maxS = Math.max(0, p.contentH - viewH);
  if (b && p.blocks.includes(b)) {
    const list = p.blocks.filter(focusable);
    if (list[0] === b) p.scroll = Math.min(p.scroll, 0); // nút đầu: hiện cả phần chữ phía trên
    if (b._y - 8 < p.scroll) p.scroll = b._y - 8;
    if (b._y + b._h + 8 > p.scroll + viewH) p.scroll = b._y + b._h + 8 - viewH;
    if (list[0] === b && b._y + b._h + 8 <= viewH) p.scroll = 0;
  }
  p.scroll = Math.max(0, Math.min(maxS, p.scroll));
}

// lên / xuống / trái / phải; trả về true nếu đã xử lý
export function navigate(p, dir) {
  const list = focusList(p);
  const inList = p.blocks.filter(focusable);
  const cur = focused(p);
  const viewH = p.h - (p.footer.length ? 64 : 0);
  const maxS = Math.max(0, p.contentH - viewH);
  if (!cur) { ensureFocus(p); scrollToFocus(p); return true; }
  const inFooter = p.footer.includes(cur);
  if (dir === 'left' || dir === 'right') {
    if (inFooter) {
      const i = p.footer.indexOf(cur) + (dir === 'right' ? 1 : -1);
      if (p.footer[i]) { p.focusKey = keyOf(p.footer[i]); return true; }
    }
    return false;
  }
  if (dir === 'down') {
    if (inFooter) return true;
    const i = inList.indexOf(cur);
    // còn chữ phía dưới nút cuối cùng: cuộn trước
    const last = i === inList.length - 1;
    if (last && p.scroll < maxS && cur._y + cur._h < p.contentH - 10) { p.scroll = Math.min(maxS, p.scroll + 90); return true; }
    const next = inList[i + 1] || p.footer.find((b) => b.primary) || p.footer[0];
    if (next) p.focusKey = keyOf(next);
  } else if (dir === 'up') {
    if (inFooter) { const prev = inList[inList.length - 1]; if (prev) p.focusKey = keyOf(prev); }
    else {
      const i = inList.indexOf(cur);
      if (i === 0 && p.scroll > 0) { p.scroll = Math.max(0, p.scroll - 90); return true; }
      if (inList[i - 1]) p.focusKey = keyOf(inList[i - 1]);
    }
  }
  scrollToFocus(p);
  return list.length > 0;
}

// ---------- vẽ ----------
export function drawPage(ctx, p, time) {
  if (!p.laid) { layout(ctx, p); ensureFocus(p); if (p.startTop) p.scroll = 0; else scrollToFocus(p); }
  if (p._lf !== p.focusKey && p.blocks.some((b) => b.more)) { layout(ctx, p); scrollToFocus(p); } // nút chọn đổi: mở mô tả của nút mới
  const viewH = p.h - (p.footer.length ? 64 : 0);
  const cur = focused(p);
  ctx.save();
  ctx.beginPath(); ctx.rect(p.x, p.y, p.w, viewH); ctx.clip();
  ctx.translate(p.x + PAD, p.y - p.scroll);
  const w = p.w - PAD * 2;
  for (const b of p.blocks) {
    if (b._y + b._h < p.scroll - 10 || b._y > p.scroll + viewH + 10) continue;
    drawBlock(ctx, b, w, b === cur, time);
  }
  ctx.restore();
  // thanh cuộn
  if (p.contentH > viewH + 4) {
    const th = Math.max(30, (viewH * viewH) / p.contentH);
    const ty = p.y + ((viewH - th) * p.scroll) / (p.contentH - viewH);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(p.x + p.w - 6, p.y + 4, 4, viewH - 8);
    ctx.fillStyle = 'rgba(255,210,122,0.55)'; ctx.fillRect(p.x + p.w - 6, ty + 4, 4, th - 8);
    if (p.scroll < p.contentH - viewH - 2) tri(ctx, p.x + p.w / 2, p.y + viewH - 10, 'down', 8, 'rgba(255,210,122,0.7)');
    if (p.scroll > 2) tri(ctx, p.x + p.w / 2, p.y + 10, 'up', 8, 'rgba(255,210,122,0.7)');
  }
  // hàng nút cố định phía dưới
  if (p.footer.length) {
    const fy = p.y + p.h - 56;
    const gap = 12;
    const fw = (p.w - PAD * 2 - gap * (p.footer.length - 1)) / p.footer.length;
    p.footer.forEach((b, i) => {
      const x = p.x + PAD + i * (fw + gap);
      drawButtonBox(ctx, x, fy, fw, 50, b, b === cur, time);
      ctx.font = BTN_LABEL({ primary: true });
      ctx.fillStyle = b.disabled ? C.faint : '#fff';
      ctx.textAlign = 'center';
      let label = b.label;
      while (ctx.measureText(label).width > fw - 20 && label.length > 4) label = label.slice(0, -2) + '…';
      ctx.fillText(label, x + fw / 2, fy + 33);
      ctx.textAlign = 'left';
    });
  }
}

function drawButtonBox(ctx, x, y, w, h, b, isFocus, time) {
  ctx.fillStyle = b.disabled ? C.btnOff : b.primary ? C.primary : b.on ? 'rgba(70,92,52,0.95)' : C.btn;
  rr(ctx, x, y, w, h, 8); ctx.fill();
  if (isFocus) {
    ctx.strokeStyle = C.focus; ctx.lineWidth = 3 + Math.sin(time * 6) * 0.8;
    rr(ctx, x - 2, y - 2, w + 4, h + 4, 10); ctx.stroke();
  } else if (!b.disabled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    rr(ctx, x, y, w, h, 8); ctx.stroke();
  }
}

function drawBlock(ctx, b, w, isFocus, time) {
  ctx.textAlign = 'left';
  if (b.t === 'h' || b.t === 'eyebrow' || b.t === 'p') {
    ctx.font = b._f;
    ctx.fillStyle = b.color || (b.t === 'eyebrow' ? C.gold : b.t === 'h' ? C.text : C.dim);
    b._lines.forEach((l, i) => {
      const x = b.align === 'center' ? w / 2 : (b.indent || 0);
      ctx.textAlign = b.align === 'center' ? 'center' : 'left';
      ctx.fillText(l, x, b._y + (i + 1) * b._lh - b._lh * 0.25);
    });
    ctx.textAlign = 'left';
  } else if (b.t === 'warn') {
    ctx.fillStyle = b.soft ? 'rgba(120,100,60,0.22)' : 'rgba(170,50,40,0.25)';
    rr(ctx, 0, b._y, w, b._h - 4, 6); ctx.fill();
    ctx.fillStyle = b.soft ? '#d8c08a' : '#ff9a80';
    ctx.fillRect(0, b._y, 4, b._h - 4);
    ctx.font = b._f; ctx.fillStyle = b.soft ? '#e8dcc0' : '#ffd8cc';
    b._lines.forEach((l, i) => ctx.fillText(l, 14, b._y + 6 + (i + 1) * b._lh - b._lh * 0.25));
  } else if (b.t === 'dots') {
    const n = b.total, gw = Math.min(30, (w - (n - 1) * 5) / n);
    let k = 0;
    for (let i = 0; i < n; i++) {
      let col = 'rgba(255,255,255,0.12)';
      let acc = 0;
      for (const s of b.segs) { acc += s.n; if (i < acc) { col = s.color; break; } }
      ctx.fillStyle = col;
      rr(ctx, i * (gw + 5), b._y + 4, gw, 14, 3); ctx.fill();
      k++;
    }
  } else if (b.t === 'card') {
    const s = b.size || 120;
    if (b.canvas) { ctx.imageSmoothingEnabled = false; ctx.drawImage(b.canvas, 0, b._y, s, s * (b.canvas.height / b.canvas.width)); ctx.imageSmoothingEnabled = true; }
    const tx = s + 18;
    let y = b._y;
    ctx.font = font(600, 17, DF); ctx.fillStyle = C.gold;
    for (const l of b._sl) { y += 22; ctx.fillText(l.toUpperCase(), tx, y - 4); }
    ctx.font = font(700, 28, DF); ctx.fillStyle = C.text;
    for (const l of b._tl) { y += 34; ctx.fillText(l, tx, y - 6); }
    ctx.font = font(400, 20); ctx.fillStyle = C.dim;
    for (const l of b._pl) { y += 27; ctx.fillText(l, tx, y - 6); }
  } else if (b.t === 'btn' || b.t === 'step') {
    drawButtonBox(ctx, 0, b._y, w, b._h, b, isFocus, time);
    let x = 14;
    if (b.icon) {
      const iw = b.iconW || 74, ih = b.iconH || 30;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(b.icon, x, b._y + (b._h - ih) / 2, iw, ih);
      ctx.imageSmoothingEnabled = true;
      x += iw + 14;
    }
    let y = b._y + 10;
    ctx.font = BTN_LABEL(b); ctx.fillStyle = b.disabled ? C.faint : b.primary ? '#fff' : C.text;
    for (const l of b._ll) { y += 29; ctx.fillText(l, x, y - 7); }
    ctx.font = SUB; ctx.fillStyle = b.disabled ? '#6e6456' : b.subColor || C.dim;
    for (const l of b._sl) { y += 23; ctx.fillText(l, x, y - 5); }
    if (b.t === 'step') {
      const cx = w - 80, cy = b._y + b._h / 2;
      tri(ctx, cx - 48, cy, 'left', 9, b.canMinus ? C.gold : 'rgba(255,255,255,0.15)');
      tri(ctx, cx + 48, cy, 'right', 9, b.canPlus ? C.gold : 'rgba(255,255,255,0.15)');
      ctx.font = font(700, 30, DF); ctx.fillStyle = C.text; ctx.textAlign = 'center';
      ctx.fillText(`${b.value}h`, cx, cy + 11);
      ctx.textAlign = 'left';
    } else if (b.right) {
      ctx.font = RIGHT; ctx.textAlign = 'right';
      ctx.fillStyle = b.disabled ? C.faint : b.rightColor || C.gold;
      ctx.fillText(b.right, w - 14, b._y + (b.tag ? b._h / 2 + 2 : b._h / 2 + 8));
      if (b.tag) { ctx.font = font(700, 15, DF); ctx.fillStyle = C.green; ctx.fillText(b.tag, w - 14, b._y + b._h / 2 + 24); }
      ctx.textAlign = 'left';
    }
  }
}
