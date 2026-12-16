/* Taj Global Goods - the invoice, drawn on the phone the same way as the Excel invoice.
   TajInvoice.ready()            loads the logo, QR and fonts (call once, early)
   TajInvoice.canvas(o, label)   one copy as a canvas
   TajInvoice.png(o) / pdf(o)    the customer copy as a picture / a one-page PDF (8.5 x 5.5 in)
   TajInvoice.print(o)           a Letter page with the customer copy on top and the seller copy below */
(function () {
  'use strict';
  var GREEN = '#14352a', DEEP = '#0f2b24', GOLD = '#b8913e', GOLD_L = '#e2c27a', CREAM = '#f6efdf',
      TINT = '#fbf8f0', GREY = '#6b6b6b', INK = '#1f1f1f', SOFT = '#3a3a3a', HAIR = '#cfcfcf';
  var SANS = 'Inter, "Noto Sans Arabic", system-ui, sans-serif';
  var SERIF = 'Cormorant, Georgia, "Times New Roman", serif';
  var DARI = '"Noto Sans Arabic", Tahoma, sans-serif';
  var W = 800, H = 530, M = 22, LINES = 9;
  // Column edges, in the same proportions as the Excel columns A..G (10, 25, 17, 9.5, 9, 9.5, 13)
  var U = (W - 2 * M) / 93;
  var X = [0, 10, 35, 52, 61.5, 70.5, 80, 93].map(function (u) { return M + u * U; });
  var R = W - M;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var logo = null, qr = null, loading = null;

  function img(src) {
    return new Promise(function (ok, no) {
      var i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = function () { no(new Error('could not load ' + src)); };
      i.src = src;
    });
  }

  function ready() {
    if (!loading) {
      var fonts = document.fonts ? Promise.all([
        document.fonts.load('400 12px Inter'), document.fonts.load('700 12px Inter'),
        document.fonts.load('700 12px Cormorant'), document.fonts.load('400 12px "Noto Sans Arabic"', 'کشمش')
      ]).catch(function () {}) : Promise.resolve();
      loading = Promise.all([img('img/logo.png'), img('img/qr.png'), fonts]).then(function (r) {
        logo = r[0]; qr = r[1];
      });
    }
    return loading;
  }

  // ---------- formatting, the same as the Excel number formats ----------
  function money(n) {
    return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function num(n) { return String(Number(Number(n || 0).toFixed(2))); }
  function cartons(n) { return num(n) + (Number(n) === 1 ? ' carton' : ' cartons'); }
  function longDate(mdY) {
    var p = String(mdY || '').split('/');
    if (p.length !== 3) return mdY || '';
    return MONTHS[Number(p[0]) - 1] + ' ' + Number(p[1]) + ', ' + p[2];
  }

  // ---------- drawing helpers ----------
  function txt(x, s, px, py, o) {
    o = o || {};
    x.font = o.font || ('400 11px ' + SANS);
    x.fillStyle = o.color || INK;
    x.textAlign = o.align || 'left';
    x.textBaseline = 'middle';
    s = String(s == null ? '' : s);
    var max = o.max;
    if (max && x.measureText(s).width > max) {
      while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1);
      s += '…';
    }
    x.fillText(s, px, py);
  }
  function box(x, x0, y0, x1, y1, color) { x.fillStyle = color; x.fillRect(x0, y0, x1 - x0, y1 - y0); }
  function line(x, x0, y, x1, color, w) {
    x.fillStyle = color; x.fillRect(x0, y - (w || 0.6) / 2, x1 - x0, w || 0.6);
  }

  function canvas(o, label, scale) {
    scale = scale || 2.5;
    var biz = (window.TAJ_ORDERS || {}).biz || {};
    var c = document.createElement('canvas');
    c.width = Math.round(W * scale);
    c.height = Math.round(H * scale);
    var x = c.getContext('2d');
    x.scale(scale, scale);
    box(x, 0, 0, W, H, '#ffffff');

    // Logo, title, number and date
    if (logo) {
      var lh = 50;
      x.drawImage(logo, M, 13, lh * logo.width / logo.height, lh);
    }
    txt(x, 'INVOICE', R, 36, { font: '700 36px ' + SERIF, color: GREEN, align: 'right' });
    [['Invoice #', o.number, 60], ['Date', longDate(o.date), 76]].forEach(function (r) {
      txt(x, r[0], X[4] - 8, r[2], { font: '400 9.5px ' + SANS, color: GREY, align: 'right' });
      txt(x, r[1], R, r[2], { font: '700 11.5px ' + SANS, color: DEEP, align: 'right' });
      line(x, X[4], r[2] + 8, R, HAIR);
    });

    // Seller line and gold rule
    var phones = (biz.phones || []).join('  |  ');
    txt(x, [biz.street ? biz.street + ', ' + biz.city : '', phones, biz.email].filter(Boolean).join('   |   '),
        M, 96, { font: '400 9.5px ' + SANS, color: SOFT, max: W - 2 * M });
    line(x, M, 106, R, GOLD, 2);

    // Bars: BILL TO | DETAILS | which copy
    box(x, M, 112, R, 132, GREEN);
    txt(x, 'BILL TO', M + 9, 122.5, { font: '700 9.5px ' + SANS, color: '#ffffff' });
    txt(x, 'DETAILS', X[3] + 9, 122.5, { font: '700 9.5px ' + SANS, color: '#ffffff' });
    txt(x, label || 'CUSTOMER COPY', R - 9, 122.5, { font: '700 9.5px ' + SANS, color: GOLD_L, align: 'right' });

    var cu = o.customer || {};
    var bill = [cu.name, cu.address, cu.phone];
    var details = [['Price type', 'Retail'], ['Terms', o.terms || 'Due on receipt'], ['Payment', o.payment || '']];
    for (var i = 0; i < 3; i++) {
      var y = 132 + 19 * i + 9.5;
      txt(x, bill[i] || '', M + 9, y, { font: (i ? '400 11px ' : '700 12.5px ') + SANS, color: i ? INK : DEEP,
          max: X[3] - M - 18 });
      txt(x, details[i][0], X[3] + 9, y, { font: '400 9.5px ' + SANS, color: GREY });
      txt(x, details[i][1], R, y, { font: '700 11px ' + SANS, color: DEEP, align: 'right', max: R - X[4] - 4 });
      line(x, M, 132 + 19 * (i + 1), R, HAIR);
    }

    // Items table
    var T = 195, RH = 17;
    box(x, M, T, R, T + 20, DEEP);
    var heads = ['Cartons', 'Item', 'Dari name', 'lb / carton', 'Qty (lb)', 'Price / lb', 'Amount'];
    var aligns = ['center', 'left', 'right', 'center', 'center', 'right', 'right'];
    function at(col, a) { return a === 'center' ? (X[col] + X[col + 1]) / 2 : a === 'left' ? X[col] + 8 : X[col + 1] - 8; }
    heads.forEach(function (h, k) {
      txt(x, h, at(k, aligns[k]), T + 10.5, { font: '700 9.5px ' + SANS, color: '#ffffff', align: aligns[k] });
    });
    var lines = o.lines || [];
    for (var k = 0; k < LINES; k++) {
      var y0 = T + 20 + RH * k, ym = y0 + RH / 2 + 0.5;
      if (k % 2) box(x, M, y0, R, y0 + RH, TINT);
      line(x, M, y0 + RH, R, HAIR);
      var l = lines[k];
      if (!l) continue;
      var qty = l.qty != null ? l.qty : round2(l.cartons * l.lb);
      var amount = l.amount != null ? l.amount : round2(qty * l.price);
      txt(x, cartons(l.cartons), at(0, 'center'), ym, { font: '700 10.5px ' + SANS, color: DEEP, align: 'center' });
      txt(x, l.item, at(1, 'left'), ym, { font: '400 11px ' + SANS, max: X[2] - X[1] - 12 });
      x.direction = 'rtl';
      txt(x, l.dari, at(2, 'right'), ym, { font: '400 11px ' + DARI, color: SOFT, align: 'right', max: X[3] - X[2] - 12 });
      x.direction = 'ltr';
      txt(x, num(l.lb), at(3, 'center'), ym, { font: '400 10.5px ' + SANS, color: GREY, align: 'center' });
      txt(x, num(qty), at(4, 'center'), ym, { font: '400 11px ' + SANS, align: 'center' });
      txt(x, money(l.price), at(5, 'right'), ym, { font: '400 11px ' + SANS, align: 'right' });
      txt(x, money(amount), at(6, 'right'), ym, { font: '700 11px ' + SANS, color: DEEP, align: 'right' });
    }
    var t = totals(o);
    var TT = T + 20 + RH * LINES;
    box(x, M, TT, R, TT + 20, CREAM);
    line(x, M, TT, R, GOLD, 0.8);
    line(x, M, TT + 20, R, GOLD, 0.8);
    txt(x, cartons(t.cartons), at(0, 'center'), TT + 10.5, { font: '700 11px ' + SANS, color: DEEP, align: 'center' });
    txt(x, 'TOTAL', at(1, 'left'), TT + 10.5, { font: '700 11px ' + SANS, color: DEEP });
    txt(x, num(t.lb) + ' lb', at(4, 'center'), TT + 10.5, { font: '700 11px ' + SANS, color: DEEP, align: 'center' });

    // Website box with the QR code
    var B = TT + 26, BH = 110;
    box(x, M, B, X[3] - 6, B + BH, CREAM);
    if (qr) {
      box(x, M + 6, B + 8, M + 100, B + 102, '#ffffff');
      x.imageSmoothingEnabled = false;
      x.drawImage(qr, M + 8, B + 10, 90, 90);
      x.imageSmoothingEnabled = true;
    }
    var tx = M + 112;
    txt(x, 'SCAN ME  →  see everything we sell', tx, B + 16, { font: '700 10.5px ' + SANS, color: GOLD });
    txt(x, biz.site_name || 'www.tajglobalgoods.com', tx, B + 38, { font: '700 20px ' + SERIF, color: GREEN });
    ['Photos of every product, today\'s prices and new arrivals.',
     'Order online or on WhatsApp in 1 minute - no account needed.',
     'English · Pashto · Dari'].forEach(function (s, n) {
      txt(x, s, tx, B + 60 + 15 * n, { font: '400 9.5px ' + SANS, color: SOFT, max: X[3] - 12 - tx });
    });

    // Money
    [['Subtotal', money(t.subtotal), B + 9], ['Discount', t.discount ? money(t.discount) : '', B + 27]].forEach(function (r) {
      txt(x, r[0], X[6] - 10, r[2], { font: '400 10px ' + SANS, color: GREY, align: 'right' });
      txt(x, r[1], R - 8, r[2], { font: '400 11px ' + SANS, align: 'right' });
      line(x, X[6], r[2] + 9, R, HAIR);
    });
    box(x, X[4], B + 40, R, B + 66, GREEN);
    txt(x, 'TOTAL', X[6] - 10, B + 53.5, { font: '700 13px ' + SANS, color: '#ffffff', align: 'right' });
    txt(x, money(t.total), R - 8, B + 53.5, { font: '700 15px ' + SANS, color: '#ffffff', align: 'right' });
    line(x, X[4], B + 92, R, '#7f7f7f', 0.8);
    txt(x, 'Received by (name, signature & date)', X[4], B + 101, { font: '400 9px ' + SANS, color: GREY });

    // Where payments are mailed (business.json remit_street / remit_city), like the Excel invoice
    if (biz.remit_street) {
      var lead = 'PLEASE REMIT PAYMENT TO:   ', leadFont = '700 8.5px ' + SANS, remitFont = '700 10px ' + SANS;
      var remit = [biz.name || 'Taj Global Goods', biz.remit_street, biz.remit_city].filter(Boolean).join('  ·  ');
      x.font = leadFont;
      var lw = x.measureText(lead).width;
      x.font = remitFont;
      var fx = (W - lw - x.measureText(remit).width) / 2, fy = B + BH + 14;
      txt(x, lead, fx, fy, { font: leadFont, color: GOLD });
      txt(x, remit, fx + lw, fy, { font: remitFont, color: DEEP });
    }

    if (o.status === 'Void') {
      x.save();
      x.translate(W / 2, H / 2);
      x.rotate(-0.32);
      x.globalAlpha = 0.18;
      txt(x, 'CANCELLED', 0, 0, { font: '700 110px ' + SANS, color: '#b3261e', align: 'center' });
      x.restore();
    }
    return c;
  }

  function round2(v) { return Math.round(Number((v * 100).toFixed(4))) / 100; }

  /** Money worked out exactly like the Excel invoice: lb and amount rounded to cents on each line. */
  function totals(o) {
    var c = 0, lb = 0, sub = 0;
    (o.lines || []).forEach(function (l) {
      var q = round2(l.cartons * l.lb);
      c += Number(l.cartons);
      lb += q;
      sub += round2(q * l.price);
    });
    sub = round2(sub);
    var d = round2(Number(o.discount) || 0);
    return { cartons: c, lb: round2(lb), subtotal: sub, discount: d, total: round2(sub - d) };
  }

  function blob(c, type, q) {
    return new Promise(function (ok) { c.toBlob(ok, type, q); });
  }

  function png(o) { return blob(canvas(o, 'CUSTOMER COPY', 2.5), 'image/png'); }

  /** A one-page PDF (8.5 x 5.5 in) holding the customer copy as a sharp JPEG. */
  function pdf(o) {
    var c = canvas(o, 'CUSTOMER COPY', 3);
    var b64 = c.toDataURL('image/jpeg', 0.9).split(',')[1];
    var jpg = atob(b64);
    var pw = 612, ph = 396, iw = 576, ih = iw * c.height / c.width;
    var ix = (pw - iw) / 2, iy = (ph - ih) / 2;
    var content = 'q ' + iw.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' ' + ix.toFixed(2) + ' ' + iy.toFixed(2) + ' cm /Im0 Do Q';
    var parts = [], offsets = [], len = 0;
    function add(s) { parts.push(s); len += s.length; }
    function obj(n, body) { offsets[n] = len; add(n + ' 0 obj\n' + body + '\nendobj\n'); }
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n' + jpg + '\nendstream');
    obj(5, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
    obj(6, '<< /Title (' + o.number + ') /Producer (Taj Orders) >>');
    var xref = len;
    var x = 'xref\n0 7\n0000000000 65535 f \n';
    for (var n = 1; n <= 6; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    add(x + 'trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var all = parts.join('');
    var bytes = new Uint8Array(all.length);
    for (var i = 0; i < all.length; i++) bytes[i] = all.charCodeAt(i) & 0xff;
    return Promise.resolve(new Blob([bytes], { type: 'application/pdf' }));
  }

  /** Letter page: customer copy on top, seller copy below, cut line in the middle - then the print dialog. */
  function print(o) {
    return ready().then(function () {
      var area = document.getElementById('print-area');
      var a = canvas(o, 'CUSTOMER COPY', 3).toDataURL('image/png');
      var b = canvas(o, 'SELLER COPY', 3).toDataURL('image/png');
      area.innerHTML = '<div class="half"><img alt="" src="' + a + '"></div>' +
        '<div class="half second"><span class="cut">✂ cut here</span><img alt="" src="' + b + '"></div>';
      var imgs = Array.prototype.slice.call(area.querySelectorAll('img'));
      return Promise.all(imgs.map(function (i) {
        return i.complete ? 0 : new Promise(function (ok) { i.onload = i.onerror = ok; });
      })).then(function () {
        setTimeout(function () { window.print(); }, 50);
      });
    });
  }

  window.TajInvoice = { ready: ready, canvas: canvas, png: png, pdf: pdf, print: print, totals: totals,
                        money: money, num: num, round2: round2, longDate: longDate };
})();
