// Công cụ vẽ giao diện bằng canvas cho bản máy cầm tay (màn hình nhỏ 640×480, không có HTML).
// Toạ độ logic 960×540 giống phần game; chữ to để đọc được trên màn hình 3,5–4 inch.

export const DF = 'Oswald, "Liberation Sans Narrow", sans-serif'; // chữ tiêu đề
export const BF = '"Be Vietnam Pro", "Liberation Sans", sans-serif'; // chữ nội dung

export const C = {
  panel: 'rgba(14,10,16,0.92)',
  panelEdge: 'rgba(232,190,120,0.28)',
  text: '#efe4cc',
  dim: '#b8a990',
  faint: '#8a7d6a',
  gold: '#ffd27a',
  red: '#ff6b5a',
  green: '#9fe07a',
  btn: 'rgba(52,40,44,0.95)',
  btnOff: 'rgba(36,30,32,0.75)',
  primary: '#a8322a',
  focus: '#ffd27a',
};

// HTML trong chuỗi cũ → chữ thường; bỏ emoji và ký hiệu mà phông chữ không có
export function plain(html) {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2900}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export const font = (w, px, fam = BF) => `${w} ${px}px ${fam}`;

const wrapCache = new Map();
// cắt chữ thành các dòng vừa chiều rộng (giữ xuống dòng có sẵn)
export function wrap(ctx, text, maxW, f) {
  const key = f + '|' + maxW + '|' + text;
  const hit = wrapCache.get(key);
  if (hit) return hit;
  ctx.font = f;
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !line) line = t;
      else { out.push(line); line = w; }
    }
    out.push(line);
  }
  if (wrapCache.size > 600) wrapCache.clear();
  wrapCache.set(key, out);
  return out;
}

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = C.panel;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}

// nút tay cầm tròn nhỏ (A, B, Start…) dùng trong dòng gợi ý
export function badge(ctx, x, y, label, color = '#5a4a40') {
  ctx.font = font(700, 16, DF);
  const w = Math.max(26, ctx.measureText(label).width + 14);
  ctx.fillStyle = color;
  rr(ctx, x, y - 13, w, 26, 13); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 6);
  ctx.textAlign = 'left';
  return w;
}

// dòng gợi ý nút: [['A', 'Chọn'], ['B', 'Quay lại']]
export function hints(ctx, list, x, y, align = 'right') {
  ctx.font = font(500, 17);
  const parts = list.map(([b, t]) => {
    ctx.font = font(700, 16, DF);
    const bw = Math.max(26, ctx.measureText(b).width + 14);
    ctx.font = font(500, 17);
    return { b, t, bw, tw: ctx.measureText(t).width };
  });
  const total = parts.reduce((s, p) => s + p.bw + 6 + p.tw + 18, -18);
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  for (const p of parts) {
    badge(ctx, cx, y, p.b);
    cx += p.bw + 6;
    ctx.font = font(500, 17); ctx.fillStyle = C.dim; ctx.textAlign = 'left';
    ctx.fillText(p.t, cx, y + 6);
    cx += p.tw + 18;
  }
}

// tam giác chỉ hướng (phông chữ không có ký tự mũi tên)
export function tri(ctx, x, y, dir, s = 7, color = C.gold) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (dir === 'left') { ctx.moveTo(x - s, y); ctx.lineTo(x + s * 0.6, y - s); ctx.lineTo(x + s * 0.6, y + s); }
  else if (dir === 'right') { ctx.moveTo(x + s, y); ctx.lineTo(x - s * 0.6, y - s); ctx.lineTo(x - s * 0.6, y + s); }
  else if (dir === 'up') { ctx.moveTo(x, y - s); ctx.lineTo(x - s, y + s * 0.6); ctx.lineTo(x + s, y + s * 0.6); }
  else { ctx.moveTo(x, y + s); ctx.lineTo(x - s, y - s * 0.6); ctx.lineTo(x + s, y - s * 0.6); }
  ctx.closePath(); ctx.fill();
}
