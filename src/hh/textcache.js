// Bộ nhớ đệm chữ cho bản máy cầm tay (Powerboat).
// Trong Powerboat, mỗi lệnh fillText/strokeText bắt luồng JS chờ luồng vẽ làm xong mọi thứ đang xếp hàng
// (phông chữ chỉ có ở luồng chính). Vẽ ~20 dòng chữ mỗi khung làm Powerboat tắt hẳn chế độ vẽ song song.
// Ở đây mỗi dòng chữ được vẽ một lần vào một canvas nhỏ rồi dán lại bằng drawImage (không phải chờ).
// Powerboat không có getTransform nên ma trận biến đổi được theo dõi ngay trong JS.

const MAX = 500;

export function installTextCache(Ctx) {
  const P = Ctx.prototype;
  if (P.__textCache) return;
  P.__textCache = true;
  const orig = {
    save: P.save, restore: P.restore, setTransform: P.setTransform, resetTransform: P.resetTransform,
    transform: P.transform, translate: P.translate, scale: P.scale, rotate: P.rotate,
    fillText: P.fillText, strokeText: P.strokeText,
  };
  const M = (c) => c.__m || (c.__m = [1, 0, 0, 1, 0, 0]);
  const mul = (m, a, b, c, d, e, f) => {
    const [ma, mb, mc, md, me, mf] = m;
    m[0] = ma * a + mc * b; m[1] = mb * a + md * b;
    m[2] = ma * c + mc * d; m[3] = mb * c + md * d;
    m[4] = ma * e + mc * f + me; m[5] = mb * e + md * f + mf;
  };
  P.save = function () { (this.__ms || (this.__ms = [])).push(M(this).slice()); return orig.save.call(this); };
  P.restore = function () { const s = this.__ms && this.__ms.pop(); if (s) this.__m = s; return orig.restore.call(this); };
  P.setTransform = function (a, b, c, d, e, f) {
    if (typeof a === 'object' && a) ({ a, b, c, d, e, f } = a);
    this.__m = [+a, +b, +c, +d, +e, +f];
    return orig.setTransform.call(this, a, b, c, d, e, f);
  };
  P.resetTransform = function () { this.__m = [1, 0, 0, 1, 0, 0]; return orig.resetTransform.call(this); };
  P.transform = function (a, b, c, d, e, f) { mul(M(this), +a, +b, +c, +d, +e, +f); return orig.transform.call(this, a, b, c, d, e, f); };
  P.translate = function (x, y) { mul(M(this), 1, 0, 0, 1, +x, +y); return orig.translate.call(this, x, y); };
  P.scale = function (x, y) { mul(M(this), +x, 0, 0, +y, 0, 0); return orig.scale.call(this, x, y); };
  P.rotate = function (r) { const c = Math.cos(r), s = Math.sin(r); mul(M(this), c, s, -s, c, 0, 0); return orig.rotate.call(this, r); };

  const cache = new Map();
  let scratch = null;

  function sprite(ctx, text, stroke, s) {
    const font = ctx.font, style = stroke ? ctx.strokeStyle : ctx.fillStyle, lw = stroke ? ctx.lineWidth : 0;
    const base = ctx.textBaseline || 'alphabetic';
    const key = `${stroke ? 'S' : 'F'}|${font}|${style}|${lw}|${base}|${s.toFixed(3)}|${text}`;
    let e = cache.get(key);
    if (e) { cache.delete(key); cache.set(key, e); return e; } // giữ món vừa dùng ở cuối (LRU)
    const px = parseFloat((/(\d+(?:\.\d+)?)px/.exec(font) || [0, 16])[1]) * s;
    const sf = font.replace(/(\d+(?:\.\d+)?)px/, `${px}px`);
    if (!scratch) scratch = document.createElement('canvas').getContext('2d');
    scratch.font = sf;
    const pad = Math.ceil(lw * s) + 2;
    const w = Math.ceil(scratch.measureText(text).width) + pad * 2;
    const h = Math.ceil(px * 1.6) + pad * 2;
    const by = base === 'top' || base === 'hanging' ? pad : base === 'middle' ? h / 2 : base === 'bottom' || base === 'ideographic' ? h - pad : Math.round(pad + px * 1.15);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.font = sf; g.textAlign = 'left'; g.textBaseline = base;
    if (stroke) {
      g.strokeStyle = style; g.lineWidth = lw * s; g.lineJoin = ctx.lineJoin || 'miter';
      orig.strokeText.call(g, text, pad, by);
    } else {
      g.fillStyle = style;
      orig.fillText.call(g, text, pad, by);
    }
    e = { c, w, h, pad, by, tw: w - pad * 2 };
    cache.set(key, e);
    if (cache.size > MAX) cache.delete(cache.keys().next().value);
    return e;
  }

  function draw(ctx, text, x, y, maxWidth, stroke) {
    const m = M(ctx);
    const style = stroke ? ctx.strokeStyle : ctx.fillStyle;
    // xoay/nghiêng, kiểu tô không phải màu, hay có giới hạn chiều rộng: vẽ như thường
    if (Math.abs(m[1]) > 1e-6 || Math.abs(m[2]) > 1e-6 || typeof style !== 'string' || maxWidth > 0 || !(m[0] > 0) || !(m[3] > 0)) {
      return stroke ? orig.strokeText.call(ctx, text, x, y, maxWidth) : orig.fillText.call(ctx, text, x, y, maxWidth);
    }
    text = String(text);
    if (!text) return;
    const s = m[0];
    const e = sprite(ctx, text, stroke, s);
    const al = ctx.textAlign;
    const ax = al === 'center' ? e.tw / 2 : al === 'right' || al === 'end' ? e.tw : 0;
    // đặt đúng lưới điểm ảnh của màn hình để chữ không bị nhoè
    const X = Math.round(m[0] * x + m[4] - ax - e.pad), Y = Math.round(m[3] * y + m[5] - e.by);
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(e.c, (X - m[4]) / m[0], (Y - m[5]) / m[3], e.w / m[0], e.h / m[3]);
    ctx.imageSmoothingEnabled = sm;
  }
  P.fillText = function (text, x, y, maxWidth) { draw(this, text, x, y, maxWidth, false); };
  P.strokeText = function (text, x, y, maxWidth) { draw(this, text, x, y, maxWidth, true); };
}
