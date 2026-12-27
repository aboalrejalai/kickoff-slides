/* ==========================================================================
   nm-pptx.js - native, editable PowerPoint from the live page.
   Walks every slide at 1:1 and writes real PowerPoint objects: text boxes,
   shapes, vector drawings, tables, pictures and equations, plus Morph / fade
   transitions and click-to-reveal steps. Runs in the page, so the download
   always has the text as it is now, edits included. Classic script, no
   dependencies. API: NM.pptx.build() -> Promise<Uint8Array>, NM.pptx.download().
   The equation shape wrapper, the right-to-left rules and the embedded-font
   slots follow PPT Master and dom-to-pptx (MIT, see THIRD_PARTY_NOTICES.md).
   ========================================================================== */
(function () {
  'use strict';
  var NM = window.NM = window.NM || {};
  var NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  var MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
  var A14 = 'http://schemas.microsoft.com/office/drawing/2010/main';
  var MATH = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  var K = 6350; // EMU per stage pixel

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function emu(px) { return Math.round(px * K); }
  function ext(px) { return Math.max(1, Math.round(px * K)); }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  var probe, colors = {};
  function ctx2d() {
    if (!probe) { var c = document.createElement('canvas'); c.width = c.height = 1; probe = c.getContext('2d', { willReadFrequently: true }); }
    return probe;
  }
  function color(str) {
    if (!str || str === 'none' || str === 'transparent') return null;
    if (colors[str] !== undefined) return colors[str];
    var m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(str), c;
    if (m) c = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    else {
      var g = ctx2d();
      g.clearRect(0, 0, 1, 1); g.fillStyle = 'rgba(0,0,0,0)'; g.fillStyle = str; g.fillRect(0, 0, 1, 1);
      var d = g.getImageData(0, 0, 1, 1).data;
      c = [d[0], d[1], d[2], d[3] / 255];
    }
    c = c[3] < 0.004 ? null : { hex: c.slice(0, 3).map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('').toUpperCase(), a: c[3] };
    return (colors[str] = c);
  }
  var theme = null; // { hex: schemeName }
  function clr(c, op) {
    var a = c.a * (op == null ? 1 : op), alpha = a < 0.995 ? '<a:alpha val="' + Math.round(a * 100000) + '"/>' : '';
    var s = theme.map[c.hex];
    return s ? '<a:schemeClr val="' + s + '">' + alpha + '</a:schemeClr>' : '<a:srgbClr val="' + c.hex + '">' + alpha + '</a:srgbClr>';
  }
  function solid(c, op) { return c ? '<a:solidFill>' + clr(c, op) + '</a:solidFill>' : '<a:noFill/>'; }

  /* ---------- gradients ---------- */
  function splitTop(s) {
    var out = [], d = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '(') d++; else if (ch === ')') d--;
      if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function gradient(bg, w, h, op) {
    var first = splitTop(bg)[0], m = /^(linear|radial)-gradient\((.*)\)$/.exec(first);
    if (!m) return '';
    var parts = splitTop(m[2]), ang = 180;
    if (m[1] === 'linear') {
      var t = /^(-?[\d.]+)deg$/.exec(parts[0]), to = /^to (.+)$/.exec(parts[0]);
      if (t) { ang = +t[1]; parts.shift(); }
      else if (to) {
        var x = /right/.test(to[1]) ? 1 : /left/.test(to[1]) ? -1 : 0, y = /bottom/.test(to[1]) ? 1 : /top/.test(to[1]) ? -1 : 0;
        ang = Math.atan2(x * (y ? h : 1), -y * (x ? w : 1)) * 180 / Math.PI;
        parts.shift();
      }
    } else if (!/rgb|#|color\(|oklch|lab/.test(parts[0])) parts.shift();
    var stops = parts.map(function (p) {
      var q = /^(.*?)(?:\s+(-?[\d.]+)%)?(?:\s+-?[\d.]+%)?$/.exec(p);
      return { c: color(q[1].trim()) || { hex: 'FFFFFF', a: 0 }, p: q[2] === undefined ? null : +q[2] };
    });
    if (stops.length < 2) return '';
    if (stops[0].p == null) stops[0].p = 0;
    if (stops[stops.length - 1].p == null) stops[stops.length - 1].p = 100;
    for (var i = 1; i < stops.length; i++) if (stops[i].p == null) {
      var j = i; while (stops[j].p == null) j++;
      stops[i].p = stops[i - 1].p + (stops[j].p - stops[i - 1].p) / (j - i + 1);
    }
    var gs = stops.map(function (s) { return '<a:gs pos="' + Math.round(Math.min(100, Math.max(0, s.p)) * 1000) + '">' + clr(s.c, op) + '</a:gs>'; }).join('');
    return '<a:gradFill rotWithShape="1"><a:gsLst>' + gs + '</a:gsLst>' +
      (m[1] === 'linear' ? '<a:lin ang="' + (Math.round((((ang - 90) % 360) + 360) % 360 * 60000)) + '" scaled="0"/>'
        : '<a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path>') + '</a:gradFill>';
  }

  /* ---------- ZIP (deflate when the browser can, stored otherwise) ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function deflate(b) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    return new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
      .then(function (a) { return new Uint8Array(a); }, function () { return null; });
  }
  function zip(files, plain) { // plain: no compression and no browser streams, for headless checks
    var enc = new TextEncoder();
    return Promise.all(files.map(function (f) {
      var raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      return (plain || /\.(png|jpe?g)$/.test(f.name) ? Promise.resolve(null) : deflate(raw)).then(function (z) {
        var packed = z && z.length < raw.length;
        return { name: enc.encode(f.name), crc: crc32(raw), size: raw.length, data: packed ? z : raw, method: packed ? 8 : 0 };
      });
    })).then(function (list) {
      var parts = [], dir = [], off = 0, dirSize = 0;
      list.forEach(function (f) {
        var h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, f.method, true);
        h.setUint16(12, 33, true); h.setUint32(14, f.crc, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.size, true); h.setUint16(26, f.name.length, true);
        parts.push(new Uint8Array(h.buffer), f.name, f.data);
        var c = new DataView(new ArrayBuffer(46));
        c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(10, f.method, true);
        c.setUint16(14, 33, true); c.setUint32(16, f.crc, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.size, true); c.setUint16(28, f.name.length, true); c.setUint32(42, off, true);
        dir.push(new Uint8Array(c.buffer), f.name);
        off += 30 + f.name.length + f.data.length; dirSize += 46 + f.name.length;
      });
      var e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, dirSize, true); e.setUint32(16, off, true);
      var all = parts.concat(dir, [new Uint8Array(e.buffer)]), out = new Uint8Array(all.reduce(function (n, b) { return n + b.length; }, 0)), at = 0;
      all.forEach(function (b) { out.set(b, at); at += b.length; });
      return out;
    });
  }

  /* ---------- embedded fonts: the page's own TTF files in an EOT wrapper ---------- */
  function bytesOf(dataUri) {
    var i = dataUri.indexOf(','), bin;
    if (!/;base64$/i.test(dataUri.slice(0, i))) return new TextEncoder().encode(decodeURIComponent(dataUri.slice(i + 1)));
    bin = atob(dataUri.slice(i + 1).replace(/\s/g, ''));
    var b = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) b[k] = bin.charCodeAt(k);
    return b;
  }
  function eot(ttf) {
    var v = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength), t = {}, n = v.getUint16(4);
    if (v.getUint32(0) !== 0x00010000) return null; // TrueType outlines only
    for (var i = 0; i < n; i++) { var o = 12 + i * 16; t[String.fromCharCode(ttf[o], ttf[o + 1], ttf[o + 2], ttf[o + 3])] = v.getUint32(o + 8); }
    if (!t['OS/2'] || !t.head || !t.name) return null;
    var os = t['OS/2'], fsType = v.getUint16(os + 8);
    if ((fsType & 0xf) === 2) return null; // the licence forbids embedding
    var names = {}, cnt = v.getUint16(t.name + 2), so = t.name + v.getUint16(t.name + 4);
    for (i = 0; i < cnt; i++) {
      var r = t.name + 6 + i * 12, id = v.getUint16(r + 6);
      if (v.getUint16(r) !== 3 || v.getUint16(r + 4) !== 0x409 || [1, 2, 4, 5].indexOf(id) < 0) continue;
      var len = v.getUint16(r + 8), at = so + v.getUint16(r + 10), le = [];
      for (var k = 0; k < len; k += 2) le.push(ttf[at + k + 1], ttf[at + k]);
      names[id] = le;
    }
    var out = [], u16 = function (x) { out.push(x & 255, x >> 8 & 255); }, u32 = function (x) { u16(x & 0xffff); u16(x >>> 16); };
    u32(0); u32(ttf.length); u32(0x00020001); u32(0);
    for (i = 0; i < 10; i++) out.push(ttf[os + 32 + i]);
    out.push(1, v.getUint16(os + 62) & 1); u32(v.getUint16(os + 4)); u16(fsType); u16(0x504c);
    for (i = 0; i < 4; i++) u32(v.getUint32(os + 42 + i * 4));
    for (i = 0; i < 2; i++) u32(v.getUint16(os) >= 1 ? v.getUint32(os + 78 + i * 4) : 0);
    u32(v.getUint32(t.head + 8)); for (i = 0; i < 4; i++) u32(0);
    u16(0);
    [1, 2, 5, 4].forEach(function (id) { var s = names[id] || []; u16(s.length); s.forEach(function (b) { out.push(b); }); u16(0); });
    u16(0);
    var res = new Uint8Array(out.length + ttf.length);
    res.set(out); res.set(ttf, out.length);
    new DataView(res.buffer).setUint32(0, res.length, true);
    var text = function (le) { return String.fromCharCode.apply(null, (le || []).reduce(function (a, b, i) { if (i % 2) a[a.length - 1] |= b << 8; else a.push(b); return a; }, [])); };
    return { data: res, name: text(names[1]), bold: /bold/i.test(text(names[2])) };
  }
  function fontFaces(fn) {
    [].forEach.call(document.styleSheets, function (sh) {
      var rules; try { rules = sh.cssRules; } catch (e) { return; }
      [].forEach.call(rules || [], function (r) {
        if (r.type !== 5) return;
        var fam = r.style.getPropertyValue('font-family').replace(/["']/g, '').trim();
        var raw = (r.style.getPropertyValue('font-weight') || '400').trim();
        var parts = raw.split(/\s+/).map(function (x) { return x === 'bold' ? 700 : x === 'normal' ? 400 : (parseInt(x, 10) || 400); });
        var lo = parts[0] || 400, hi = parts[1] || lo;
        fn(fam, lo, hi, r.style.getPropertyValue('src'));
      });
    });
  }
  function pageFonts(used) {
    var list = {};
    Object.keys(faces).forEach(function (k) {
      var f = faces[k];
      if (used[f.name]) (list[f.name] = list[f.name] || {})[f.bold ? 'bold' : 'regular'] = f.data;
    });
    return list;
  }

  /* ---------- equations: MathML to Office Math ---------- */
  function omml(el, st) {
    var rpr = '<a:rPr lang="en-US" sz="' + st.sz + '" dirty="0">' + solid(st.color, st.op) + '<a:latin typeface="Cambria Math"/><a:ea typeface="Cambria Math"/><a:cs typeface="Cambria Math"/></a:rPr>';
    var ctrl = '<m:ctrlPr>' + rpr + '</m:ctrlPr>';
    function run(t, plain) { return t ? '<m:r>' + (plain ? '<m:rPr><m:nor/></m:rPr>' : '') + rpr + '<m:t xml:space="preserve">' + esc(t) + '</m:t></m:r>' : ''; }
    function kids(e) { return [].slice.call(e.children); }
    function arg(tag, e) { return '<m:' + tag + '>' + (e ? conv(e) : '') + '</m:' + tag + '>'; }
    function seq(list) {
      var first = list[0], last = list[list.length - 1], pair = { '(': ')', '[': ']', '{': '}', '|': '|' };
      var a = first && first.localName === 'mo' && first.textContent.trim(), b = last && last.localName === 'mo' && last.textContent.trim();
      if (list.length > 2 && pair[a] === b) return '<m:d><m:dPr><m:begChr m:val="' + a + '"/><m:endChr m:val="' + b + '"/>' + ctrl + '</m:dPr><m:e>' + list.slice(1, -1).map(conv).join('') + '</m:e></m:d>';
      return list.map(conv).join('');
    }
    function conv(e) {
      var k = kids(e), t = e.textContent.replace(/\s+/g, ' ').trim();
      switch (e.localName) {
        case 'mi': case 'mn': case 'mo':
          return run(t, e.localName === 'mi' && (t.length > 1 || e.getAttribute('mathvariant') === 'normal'));
        case 'mtext': return run(e.textContent.replace(/\s+/g, ' '), true);
        case 'mspace':
          var gap = /^([\d.]+)em$/.exec(e.getAttribute('width') || ''), w = gap ? +gap[1] : 0.25;
          return w < 0.12 ? '' : run(w < 0.22 ? '\u2009' : w < 0.7 ? ' ' : '\u2003', true);
        case 'mfrac': return '<m:f><m:fPr>' + ctrl + '</m:fPr>' + arg('num', k[0]) + arg('den', k[1]) + '</m:f>';
        case 'msqrt': return '<m:rad><m:radPr><m:degHide m:val="1"/>' + ctrl + '</m:radPr><m:deg/><m:e>' + seq(k) + '</m:e></m:rad>';
        case 'mroot': return '<m:rad><m:radPr>' + ctrl + '</m:radPr>' + arg('deg', k[1]) + arg('e', k[0]) + '</m:rad>';
        case 'msup': return '<m:sSup><m:sSupPr>' + ctrl + '</m:sSupPr>' + arg('e', k[0]) + arg('sup', k[1]) + '</m:sSup>';
        case 'msub': return '<m:sSub><m:sSubPr>' + ctrl + '</m:sSubPr>' + arg('e', k[0]) + arg('sub', k[1]) + '</m:sSub>';
        case 'msubsup': return '<m:sSubSup><m:sSubSupPr>' + ctrl + '</m:sSubSupPr>' + arg('e', k[0]) + arg('sub', k[1]) + arg('sup', k[2]) + '</m:sSubSup>';
        case 'mover':
          var acc = k[1] ? k[1].textContent.trim() : '', map = { '^': '̂', 'ˆ': '̂', '~': '̃', '→': '⃗', '˙': '̇', '.': '̇' };
          if (/^[¯‾―—–_̅−-]$/.test(acc)) return '<m:bar><m:barPr><m:pos m:val="top"/>' + ctrl + '</m:barPr>' + arg('e', k[0]) + '</m:bar>';
          if (map[acc]) return '<m:acc><m:accPr><m:chr m:val="' + map[acc] + '"/>' + ctrl + '</m:accPr>' + arg('e', k[0]) + '</m:acc>';
          return '<m:limUpp><m:limUppPr>' + ctrl + '</m:limUppPr>' + arg('e', k[0]) + arg('lim', k[1]) + '</m:limUpp>';
        case 'munder': return '<m:limLow><m:limLowPr>' + ctrl + '</m:limLowPr>' + arg('e', k[0]) + arg('lim', k[1]) + '</m:limLow>';
        case 'munderover': return '<m:limUpp><m:limUppPr>' + ctrl + '</m:limUppPr><m:e><m:limLow><m:limLowPr>' + ctrl + '</m:limLowPr>' + arg('e', k[0]) + arg('lim', k[1]) + '</m:limLow></m:e>' + arg('lim', k[2]) + '</m:limUpp>';
        case 'mtable':
          var cols = Math.max.apply(null, k.map(function (r) { return r.children.length; }));
          return '<m:m><m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="' + cols + '"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs>' + ctrl + '</m:mPr>' +
            k.map(function (r) { return '<m:mr>' + kids(r).map(function (c) { return '<m:e>' + seq(kids(c)) + '</m:e>'; }).join('') + '</m:mr>'; }).join('') + '</m:m>';
        case 'annotation': case 'annotation-xml': return '';
        case 'semantics': return k[0] ? conv(k[0]) : '';
        default: return k.length ? seq(k) : run(t);
      }
    }
    return '<m:oMath xmlns:m="' + MATH + '">' + seq(kids(el)) + '</m:oMath>';
  }
  function plainMath(e) { // for apps that cannot show Office Math
    var k = [].slice.call(e.children), g = function (x) { var t = plainMath(x); return t.length > 1 && x.children.length ? '(' + t + ')' : t; };
    switch (e.localName) {
      case 'mfrac': return g(k[0]) + '/' + g(k[1]);
      case 'msup': return plainMath(k[0]) + '^' + g(k[1]);
      case 'msub': return plainMath(k[0]) + '_' + g(k[1]);
      case 'msqrt': return '√(' + k.map(plainMath).join('') + ')';
      case 'mover': return /^[¯‾―—–_−-]$/.test(k[1].textContent.trim()) ? plainMath(k[0]).replace(/./g, '$&\u0305') : plainMath(k[0]) + k[1].textContent.trim();
      case 'mspace': return ' ';
      case 'annotation': case 'annotation-xml': return '';
    }
    return k.length ? k.map(plainMath).join('') : e.textContent.replace(/\s+/g, ' ').trim();
  }

  /* ---------- SVG path data to absolute M / L / C / Z ---------- */
  function pathOf(el) {
    var g = function (n) { return el[n] && el[n].baseVal ? el[n].baseVal.value : 0; };
    switch (el.localName) {
      case 'path': return parsePath(el.getAttribute('d') || '');
      case 'line': return [['M', g('x1'), g('y1')], ['L', g('x2'), g('y2')]];
      case 'polyline': case 'polygon':
        var r = [].map.call(el.points, function (p, i) { return [i ? 'L' : 'M', p.x, p.y]; });
        if (el.localName === 'polygon') r.push(['Z']);
        return r;
      case 'circle': case 'ellipse':
        var cx = g('cx'), cy = g('cy'), rx = el.localName === 'circle' ? g('r') : g('rx'), ry = el.localName === 'circle' ? g('r') : g('ry');
        return rounded(cx - rx, cy - ry, 2 * rx, 2 * ry, rx, ry);
      case 'rect':
        var x = g('x'), y = g('y'), w = g('width'), h = g('height'), a = g('rx') || g('ry'), b = g('ry') || g('rx');
        return w && h ? rounded(x, y, w, h, Math.min(a, w / 2), Math.min(b, h / 2)) : [];
    }
    return [];
  }
  function rounded(x, y, w, h, rx, ry) {
    if (!rx || !ry) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
    return corners(x, y, w, h, [[rx, ry], [rx, ry], [rx, ry], [rx, ry]]);
  }
  function light(c) { var n = parseInt(c.hex, 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  function corners(x, y, w, h, c) { // top-left, top-right, bottom-right, bottom-left
    var q = 0.5523, o = [['M', x + c[0][0], y], ['L', x + w - c[1][0], y]], k = 1 - q;
    if (c[1][0]) o.push(['C', x + w - c[1][0] * k, y, x + w, y + c[1][1] * k, x + w, y + c[1][1]]);
    o.push(['L', x + w, y + h - c[2][1]]);
    if (c[2][0]) o.push(['C', x + w, y + h - c[2][1] * k, x + w - c[2][0] * k, y + h, x + w - c[2][0], y + h]);
    o.push(['L', x + c[3][0], y + h]);
    if (c[3][0]) o.push(['C', x + c[3][0] * k, y + h, x, y + h - c[3][1] * k, x, y + h - c[3][1]]);
    o.push(['L', x, y + c[0][1]]);
    if (c[0][0]) o.push(['C', x, y + c[0][1] * k, x + c[0][0] * k, y, x + c[0][0], y]);
    o.push(['Z']);
    return o;
  }
  var ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  function parsePath(d) {
    var out = [], re = /([a-zA-Z])([^a-zA-Z]*(?:e[-+]?\d+[^a-zA-Z]*)*)/g, m, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, prev = '';
    while ((m = re.exec(d))) {
      var cmd = m[1], up = cmd.toUpperCase(), rel = cmd !== up, n = ARGS[up];
      if (n === undefined) continue;
      var a = up === 'A' ? arcArgs(m[2]) : (m[2].match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || []).map(Number);
      if (!n) { out.push(['Z']); x = sx; y = sy; prev = 'Z'; continue; }
      for (var i = 0; i + n <= a.length; i += n) {
        var v = a.slice(i, i + n), ox = rel ? x : 0, oy = rel ? y : 0, c = up === 'M' && i ? 'L' : up;
        if (c === 'M' || c === 'L') { x = v[0] + ox; y = v[1] + oy; out.push([c, x, y]); if (c === 'M') { sx = x; sy = y; } }
        else if (c === 'H') { x = v[0] + ox; out.push(['L', x, y]); }
        else if (c === 'V') { y = v[0] + oy; out.push(['L', x, y]); }
        else if (c === 'C' || c === 'S') {
          var x1, y1, o = c === 'C' ? 2 : 0;
          if (o) { x1 = v[0] + ox; y1 = v[1] + oy; } else { var r = /[CS]/.test(prev); x1 = r ? 2 * x - px : x; y1 = r ? 2 * y - py : y; }
          px = v[o] + ox; py = v[o + 1] + oy; x = v[o + 2] + ox; y = v[o + 3] + oy;
          out.push(['C', x1, y1, px, py, x, y]);
        } else if (c === 'Q' || c === 'T') {
          var qx, qy, u = c === 'Q' ? 2 : 0;
          if (u) { qx = v[0] + ox; qy = v[1] + oy; } else { var s = /[QT]/.test(prev); qx = s ? 2 * x - px : x; qy = s ? 2 * y - py : y; }
          var ex = v[u] + ox, ey = v[u + 1] + oy;
          out.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey]);
          px = qx; py = qy; x = ex; y = ey;
        } else if (c === 'A') {
          arc(out, x, y, v[0], v[1], v[2], v[3], v[4], v[5] + ox, v[6] + oy);
          x = v[5] + ox; y = v[6] + oy;
        }
        prev = c;
      }
    }
    while (out.length && out[out.length - 1][0] === 'M') out.pop();
    return out;
  }
  function arcArgs(s) { // flags may be glued to the next number
    var out = [], re = /[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi, p = 0, m;
    while (p < s.length) {
      if (out.length % 7 === 3 || out.length % 7 === 4) { var f = /[01]/g; f.lastIndex = p; m = f.exec(s); if (!m) break; out.push(+m[0]); p = f.lastIndex; }
      else { re.lastIndex = p; m = re.exec(s); if (!m) break; out.push(+m[0]); p = re.lastIndex; }
    }
    return out;
  }
  function arc(out, x1, y1, rx, ry, phi, fa, fs, x2, y2) {
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry || (x1 === x2 && y1 === y2)) { out.push(['L', x2, y2]); return; }
    phi = phi * Math.PI / 180;
    var co = Math.cos(phi), si = Math.sin(phi), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = co * dx + si * dy, yp = -si * dx + co * dy;
    var l = xp * xp / (rx * rx) + yp * yp / (ry * ry);
    if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    var s = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp) / (rx * rx * yp * yp + ry * ry * xp * xp))) * (fa === fs ? -1 : 1);
    var cxp = s * rx * yp / ry, cyp = -s * ry * xp / rx, cx = co * cxp - si * cyp + (x1 + x2) / 2, cy = si * cxp + co * cyp + (y1 + y2) / 2;
    var t1 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx), dt = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - t1;
    if (!fs && dt > 0) dt -= 2 * Math.PI;
    if (fs && dt < 0) dt += 2 * Math.PI;
    var n = Math.ceil(Math.abs(dt) / (Math.PI / 2)), d = dt / n, h = 4 / 3 * Math.tan(d / 4);
    var pt = function (a, b) { return [cx + co * rx * a - si * ry * b, cy + si * rx * a + co * ry * b]; };
    for (var i = 0; i < n; i++) {
      var a = t1 + i * d, b = a + d, p1 = pt(Math.cos(a) - h * Math.sin(a), Math.sin(a) + h * Math.cos(a)), p2 = pt(Math.cos(b) + h * Math.sin(b), Math.sin(b) - h * Math.cos(b)), p3 = pt(Math.cos(b), Math.sin(b));
      out.push(['C', p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]);
    }
  }
  function bounds(paths) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    paths.forEach(function (p) { p.forEach(function (s) { for (var i = 1; i < s.length; i += 2) { b[0] = Math.min(b[0], s[i]); b[1] = Math.min(b[1], s[i + 1]); b[2] = Math.max(b[2], s[i]); b[3] = Math.max(b[3], s[i + 1]); } }); });
    return { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] };
  }
  /* drawings inside a box that hides its overflow: PowerPoint has no clipping, so the outline itself is cut */
  function flatten(path) { // [[x, y]...] per subpath, curves as short lines
    var subs = [], cur = null, x = 0, y = 0;
    path.forEach(function (s) {
      var n = s.length, i, t, u;
      if (s[0] === 'Z') { if (cur) { cur.closed = true; x = cur[0][0]; y = cur[0][1]; cur = null; } return; }
      if (s[0] === 'M') { cur = null; x = s[1]; y = s[2]; subs.push(cur = [[x, y]]); return; }
      if (!cur) subs.push(cur = [[x, y]]);
      if (n === 7) for (i = 1; i < 16; i++) { t = i / 16; u = 1 - t; cur.push([u * u * u * x + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5], u * u * u * y + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6]]); }
      else if (n === 5) for (i = 1; i < 16; i++) { t = i / 16; u = 1 - t; cur.push([u * u * x + 2 * u * t * s[1] + t * t * s[3], u * u * y + 2 * u * t * s[2] + t * t * s[4]]); }
      x = s[n - 2]; y = s[n - 1]; cur.push([x, y]);
    });
    return subs;
  }
  function segs(pts, close) { var r = pts.map(function (p, i) { return [i ? 'L' : 'M', p[0], p[1]]; }); return close ? r.concat([['Z']]) : r; }
  function clipFill(path, v) { // each ring against the four sides
    var out = [];
    flatten(path).forEach(function (ring) {
      [[0, v.x, 1], [0, v.x + v.w, -1], [1, v.y, 1], [1, v.y + v.h, -1]].forEach(function (e) {
        var a = e[0], at = e[1], inside = function (p) { return (p[a] - at) * e[2] >= 0; }, next = [];
        ring.forEach(function (p, i) {
          var q = ring[(i + ring.length - 1) % ring.length];
          if (inside(p) !== inside(q)) { var t = (at - q[a]) / (p[a] - q[a]); next.push([q[0] + t * (p[0] - q[0]), q[1] + t * (p[1] - q[1])]); }
          if (inside(p)) next.push(p);
        });
        ring = next;
      });
      if (ring.length > 2) out = out.concat(segs(ring, true));
    });
    return out;
  }
  function clipLine(path, v) { // the parts of each line that stay inside
    var out = [];
    flatten(path).forEach(function (pts) {
      if (pts.closed) pts = pts.concat([pts[0]]);
      var run = null;
      for (var i = 1; i < pts.length; i++) {
        var p = pts[i - 1], q = pts[i], t0 = 0, t1 = 1, dx = q[0] - p[0], dy = q[1] - p[1];
        [[-dx, p[0] - v.x], [dx, v.x + v.w - p[0]], [-dy, p[1] - v.y], [dy, v.y + v.h - p[1]]].forEach(function (e) {
          if (!e[0]) { if (e[1] < 0) t1 = -1; return; }
          var t = e[1] / e[0];
          if (e[0] < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
        });
        if (t0 >= t1) { run = null; continue; }
        if (!run || t0 > 0) { run = [[p[0] + t0 * dx, p[1] + t0 * dy]]; out.push(run); }
        run.push([p[0] + t1 * dx, p[1] + t1 * dy]);
        if (t1 < 1) run = null;
      }
    });
    return out.reduce(function (a, l) { return a.concat(segs(l)); }, []);
  }
  function geometry(paths, b, noFill) {
    var w = ext(b.w), h = ext(b.h), P = function (x, y) { return '<a:pt x="' + emu(x - b.x) + '" y="' + emu(y - b.y) + '"/>'; };
    return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>' + paths.map(function (p) {
      return '<a:path w="' + w + '" h="' + h + '"' + (noFill ? ' fill="none"' : '') + '>' + p.map(function (s) {
        if (s[0] === 'M') return '<a:moveTo>' + P(s[1], s[2]) + '</a:moveTo>';
        if (s[0] === 'L') return '<a:lnTo>' + P(s[1], s[2]) + '</a:lnTo>';
        if (s[0] === 'C') return '<a:cubicBezTo>' + P(s[1], s[2]) + P(s[3], s[4]) + P(s[5], s[6]) + '</a:cubicBezTo>';
        return '<a:close/>';
      }).join('') + '</a:path>';
    }).join('') + '</a:pathLst></a:custGeom>';
  }

  /* ---------- one slide ---------- */
  function Slide(host, index, pkg) {
    this.host = host; this.index = index; this.pkg = pkg;
    this.origin = host.getBoundingClientRect();
    this.id = 1; this.items = []; this.rels = []; this.names = {}; this.steps = {}; this.titled = false;
  }
  Slide.prototype = {
    rect: function (r) { return { x: r.left - this.origin.left, y: r.top - this.origin.top, w: r.width, h: r.height }; },
    rel: function (type, target) {
      for (var i = 0; i < this.rels.length; i++) if (this.rels[i].target === target) return 'rId' + (i + 2);
      this.rels.push({ type: type, target: target });
      return 'rId' + (this.rels.length + 1);
    },
    // Morph names win, so PowerPoint pairs the same element across slides
    props: function (el, fallback) {
      var id = ++this.id, m = el && el.closest && el.closest('[data-morph]'), name = fallback + ' ' + id;
      if (m && (el === m || !m.__named)) { var k = '!!' + m.getAttribute('data-morph'); if (!this.names[k]) { this.names[k] = 1; m.__named = 1; name = k; } }
      var s = el && el.closest && el.closest('[data-step]');
      if (s && !this.still && /^(reveal|draw|gsap)?$/.test(s.getAttribute('data-act') || '')) { var n = num(s.getAttribute('data-step')); (this.steps[n] = this.steps[n] || []).push(id); }
      return { id: id, xml: 'id="' + id + '" name="' + esc(name) + '"' };
    },
    add: function (xml) { this.items.push(xml); },
    // how much the page around an element is scaled (a receded page, an enlarged piece)
    zoom: function (el) {
      var z = 1;
      for (var e = el; e && e.nodeType === 1 && e !== this.holder; e = e.parentElement) {
        var cs = getComputedStyle(e), m = /^matrix\(([^,]+),([^,]+)/.exec(cs.transform);
        if (m) z *= Math.hypot(+m[1], +m[2]);
        if (cs.scale && cs.scale !== 'none') z *= num(cs.scale);
      }
      return z;
    },
    // the page steps back behind a detail panel: a sheet of the page colour over it
    recede: function (c) {
      var b = { x: 0, y: 0, w: this.origin.width, h: this.origin.height };
      this.add('<p:sp><p:nvSpPr><p:cNvPr id="' + (++this.id) + '" name="!!spotlight"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + this.xfrm(b) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' + solid(c, 0.84) + '<a:ln><a:noFill/></a:ln></p:spPr></p:sp>');
    },
    // the dimming sheet of a spotlight: one shape over the slide with a hole in it
    veil: function (el, cs, op) {
      var h = el.parentNode.querySelector('mask rect:last-child'), q = h && getComputedStyle(h), W = this.origin.width, H = this.origin.height, c = color(cs.backgroundColor);
      if (!c) return;
      var path = [['M', 0, 0], ['L', 0, H], ['L', W, H], ['L', W, 0], ['Z']] /* the other way round from the hole, so every app cuts it */, b = { x: 0, y: 0, w: W, h: H };
      if (q && num(q.width) > 1 && num(q.height) > 1) {
        var r = Math.min(num(q.rx), num(q.width) / 2, num(q.height) / 2);
        path = path.concat(corners(num(q.x), num(q.y), num(q.width), num(q.height), [[r, r], [r, r], [r, r], [r, r]]));
      }
      this.add('<p:sp><p:nvSpPr><p:cNvPr id="' + (++this.id) + '" name="!!spotlight"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + this.xfrm(b) + geometry([path], b) + solid(c, op) + '<a:ln><a:noFill/></a:ln></p:spPr></p:sp>');
    },
    xfrm: function (b, rot) { return '<a:xfrm' + (rot ? ' rot="' + Math.round(((rot % 360) + 360) % 360 * 60000) + '"' : '') + '><a:off x="' + emu(b.x) + '" y="' + emu(b.y) + '"/><a:ext cx="' + ext(b.w) + '" cy="' + ext(b.h) + '"/></a:xfrm>'; },

    walk: function (el, op) {
      if (el.nodeType !== 1) return;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || el.getAttribute('data-pptx') === 'skip') return;
      op *= num(cs.opacity);
      if (op < 0.01) return;
      var tag = el.localName, hidden = cs.visibility === 'hidden';
      if (tag === 'button') return;
      if (el.classList.contains('nmf-veil')) { this.veil(el, cs, op); return; }
      if (cs.display === 'contents') { this.children(el, op); return; }
      if (tag === 'svg') { if (!hidden) this.svg(el, op); return; }
      if (tag === 'img') { if (!hidden) this.image(el, cs, op); return; }
      if (tag === 'table') { if (!hidden) this.table(el, op); return; }
      if (/^(script|style|iframe|video|audio|canvas|template|input|select|textarea)$/.test(tag)) {
        if (/^(iframe|video|canvas)$/.test(tag)) this.pkg.warn('slide ' + this.index + ': <' + tag + '> is not exported');
        return;
      }
      if (hidden) { this.children(el, op); return; }
      if (tag === 'math') { this.text(el, cs, op); return; }
      if (isTextBlock(el, cs)) { this.text(el, cs, op); return; }
      this.box(el, cs, op);
      this.children(el, op);
    },
    children: function (el, op) {
      var self = this, list = [].slice.call(el.children);
      list.map(function (c, i) { var z = getComputedStyle(c); return { c: c, i: i, z: z.position !== 'static' ? (num(z.zIndex) || 0) + 0.5 : num(z.zIndex) }; })
        .sort(function (a, b) { return a.z - b.z || a.i - b.i; }).forEach(function (o) { self.walk(o.c, op); });
    },

    /* background, border, radius and shadow; returns the shape properties or null when nothing is painted */
    paint: function (el, cs, op, b) {
      var z = this.zoom(el), bg = color(cs.backgroundColor), grad = /gradient\(/.test(cs.backgroundImage) ? gradient(cs.backgroundImage, b.w, b.h, op) : '';
      if (/url\(/.test(cs.backgroundImage)) this.pkg.warn('slide ' + this.index + ': background pictures are not exported, use <img>');
      var sides = ['Top', 'Right', 'Bottom', 'Left'].map(function (s) {
        var w = num(cs['border' + s + 'Width']) * z, st = cs['border' + s + 'Style'], c = color(cs['border' + s + 'Color']);
        return w && st !== 'none' && st !== 'hidden' && c ? { w: w, s: st, c: c } : null;
      });
      var same = sides[0] && sides.every(function (s) { return s && s.w === sides[0].w && s.s === sides[0].s && s.c.hex === sides[0].c.hex && s.c.a === sides[0].c.a; });
      var sh = cs.boxShadow !== 'none' ? shadow(cs.boxShadow, op) : '';
      if (!bg && !grad && !sh && !sides.some(Boolean)) return null;
      var r = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(function (c) {
        var v = cs['border' + c + 'Radius'].split(' ');
        var f = function (s, size) { return /%$/.test(s) ? num(s) / 100 * size : num(s) * z; };
        return [f(v[0], b.w), f(v[1] || v[0], b.h)];
      });
      var fit = Math.min(1, b.w / (r[0][0] + r[1][0] || 1), b.w / (r[3][0] + r[2][0] || 1), b.h / (r[0][1] + r[3][1] || 1), b.h / (r[1][1] + r[2][1] || 1));
      r = r.map(function (c) { return [c[0] * fit, c[1] * fit]; });
      var inset = same ? sides[0].w / 2 : 0, box = { x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset }, geom;
      var flat = r.every(function (c) { return c[0] < 0.5; }), even = r.every(function (c) { return Math.abs(c[0] - r[0][0]) < 0.5 && Math.abs(c[1] - r[0][1]) < 0.5; });
      var poly = /^polygon\((?:evenodd, |nonzero, )?(.*)\)$/.exec(cs.clipPath);
      if (poly) {
        var pts = poly[1].split(',').map(function (p) { var q = p.trim().split(/\s+/), f = function (s, n) { return /%$/.test(s) ? num(s) / 100 * n : num(s); }; return [f(q[0], b.w), f(q[1], b.h)]; });
        geom = geometry([pts.map(function (p, i) { return [i ? 'L' : 'M', box.x + p[0], box.y + p[1]]; }).concat([['Z']])], box);
      } else if (flat) geom = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
      else if (even && Math.abs(r[0][0] - b.w / 2) < 1 && Math.abs(r[0][1] - b.h / 2) < 1) geom = '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
      else if (even) geom = '<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ' + Math.round(Math.min(0.5, Math.max(0, r[0][0] - inset) / Math.min(box.w, box.h)) * 100000) + '"/></a:avLst></a:prstGeom>';
      else geom = geometry([corners(box.x, box.y, box.w, box.h, r)], box);
      var fill = grad || (bg ? solid(bg, op) : '<a:noFill/>');
      return { box: box, geom: geom, round: /roundRect/.test(geom) ? Math.max(0, r[0][0] - inset) : 0, fill: fill, ln: same ? line(sides[0].w, sides[0].c, op, sides[0].s) : '<a:ln><a:noFill/></a:ln>', effect: sh,
        visible: !!(bg || grad || sh || same), sides: same ? [] : sides };
    },
    box: function (el, cs, op) {
      var b = this.rect(el.getBoundingClientRect());
      if (b.w < 0.5 && b.h < 0.5) return;
      var rot = rotation(cs);
      if (rot) { b = { x: b.x + b.w / 2 - el.offsetWidth / 2, y: b.y + b.h / 2 - el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight }; }
      var p = this.paint(el, cs, op, b);
      if (!p) return;
      if (p.visible) this.shape(el, p, rot, '');
      this.edges(el, p, b, op);
    },
    shape: function (el, p, rot, body) {
      var n = this.props(el, 'Shape');
      this.add('<p:sp><p:nvSpPr><p:cNvPr ' + n.xml + '/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + this.xfrm(p.box, rot) + p.geom + p.fill + p.ln + p.effect + '</p:spPr>' +
        (body || '<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="ar-SA"/></a:p></p:txBody>') + '</p:sp>');
    },
    edges: function (el, p, b, op) { // borders that differ per side become lines
      var self = this;
      p.sides.forEach(function (s, i) {
        if (!s) return;
        var v = i % 2, at = i === 0 ? b.y + s.w / 2 : i === 2 ? b.y + b.h - s.w / 2 : i === 1 ? b.x + b.w - s.w / 2 : b.x + s.w / 2;
        self.line(el, v ? { x: at, y: b.y, w: 0, h: b.h } : { x: b.x, y: at, w: b.w, h: 0 }, line(s.w, s.c, op, s.s));
      });
    },
    line: function (el, b, ln) {
      var n = this.props(el, 'Line');
      this.add('<p:cxnSp><p:nvCxnSpPr><p:cNvPr ' + n.xml + '/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm><a:off x="' + emu(b.x) + '" y="' + emu(b.y) + '"/><a:ext cx="' + emu(b.w) + '" cy="' + emu(b.h) + '"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom>' + ln + '</p:spPr></p:cxnSp>');
    },

    /* a block whose content is only text: one text box, or one shape with its text inside */
    text: function (el, cs, op) {
      var self = this, b = this.rect(el.getBoundingClientRect()), rot = rotation(cs);
      if (rot) b = { x: b.x + b.w / 2 - el.offsetWidth / 2, y: b.y + b.h / 2 - el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
      [].forEach.call(el.querySelectorAll('*'), function (c) { // pills, underlined blanks, over-lines inside the sentence
        if (c.closest('math, svg')) return;
        var s = getComputedStyle(c);
        if (isBar(c, s) || (isBlank(c, s) && !isLast(c, el))) return;
        var q = self.paint(c, s, op, self.rect(c.getBoundingClientRect()));
        if (q) { if (q.visible) self.shape(c, q, 0, ''); self.edges(c, q, self.rect(c.getBoundingClientRect()), op); }
      });
      var p = this.paint(el, cs, op, b), body = this.body(el, cs, op, b, p ? p.box : b, !!rot, p && p.round);
      if (p) {
        if (p.visible) { this.sp(el, p, rot, body); this.edges(el, p, b, op); return; }
        this.edges(el, p, b, op);
      }
      if (body) this.sp(el, { box: body.box, geom: '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>', fill: '<a:noFill/>', ln: '', effect: '' }, rot, body, true);
      [].forEach.call(el.querySelectorAll('svg'), function (s) { self.svg(s, op); });
    },
    sp: function (el, p, rot, body, box) {
      if (!body) { this.shape(el, p, rot, ''); return; }
      var title = !this.titled && box && !body.math && !el.closest('[data-step]') && el.matches('h1, h2');
      if (title) {
        this.titled = true;
        if (!rot && body.algn !== 'ctr' && !body.multi) { // room for a longer title; some apps shrink a title that fills its box
          var W = (NM.stage || { w: 1920 }).w, b = p.box, end = b.x + b.w, w = Math.max(b.w, Math.min(W * 0.7, body.algn === 'r' ? 2 * end - W : W - 2 * b.x));
          p.box = { x: body.algn === 'r' ? end - w : b.x, y: b.y, w: w, h: b.h };
        }
      }
      var n = this.props(el, title ? 'Title' : box ? 'Text' : 'Shape'), self = this;
      var make = function (inner, id) {
        return '<p:sp><p:nvSpPr><p:cNvPr ' + id + '/><p:cNvSpPr' + (title ? '' : box ? ' txBox="1"' : '') + '/><p:nvPr>' + (title ? '<p:ph type="title"/>' : '') + '</p:nvPr></p:nvSpPr><p:spPr>' +
          self.xfrm(p.box, rot) + p.geom + p.fill + p.ln + p.effect + '</p:spPr>' + inner + '</p:sp>';
      };
      this.add(body.math ? choice(make(body.xml, n.xml), make(body.plain, n.xml)) : make(body.xml, n.xml));
    },
    body: function (el, cs, op, b, box, rotated, round) {
      var z = this.zoom(el), paras = runs(el, op, 0, z), self = this;
      if (!paras.length) return null;
      var range = document.createRange(); range.selectNodeContents(el);
      var pad = { l: num(cs.paddingLeft) + num(cs.borderLeftWidth), r: num(cs.paddingRight) + num(cs.borderRightWidth), t: num(cs.paddingTop) + num(cs.borderTopWidth), b: num(cs.paddingBottom) + num(cs.borderBottomWidth) };
      Object.keys(pad).forEach(function (k) { pad[k] *= z; });
      var rects = [].filter.call(range.getClientRects(), function (r) { return r.width > 0.5; }), lines = countLines(rects), multi = lines > paras.length;
      var tr = this.rect(range.getBoundingClientRect()), rtl = cs.direction === 'rtl';
      var algn = align(el, cs, rtl);
      // a text box of its own follows its text, not the empty space of the block around it
      var own = box === b, tb = own ? { x: b.x + pad.l, y: b.y + pad.t, w: b.w - pad.l - pad.r, h: b.h - pad.t - pad.b } : box;
      var ins = own ? { l: 0, r: 0, t: 0, b: 0 } : { l: Math.max(0, pad.l - (box.x - b.x)), r: Math.max(0, pad.r - (box.x - b.x)), t: pad.t, b: pad.b };
      if (!rotated) { // centre the text exactly where the browser put it
        var d = (tr.y + tr.h / 2) - (tb.y + ins.t + (tb.h - ins.t - ins.b) / 2);
        if (own) tb.y += d; else if (d > 0) ins.t += 2 * d; else ins.b -= 2 * d;
      }
      if (own && !multi && !rotated && tr.h > tb.h) { tb.y -= (tr.h - tb.h) / 2; tb.h = tr.h; } // tight line heights: the box still holds the whole line
      if (own && multi) { tb.y = tr.y; tb.h = Math.max(tb.h, tr.h); }
      if (own && multi && /balance|pretty/.test(cs.textWrapStyle || cs.textWrap || '') && !rotated) { tb.x = algn === 'ctr' ? tb.x + (tb.w - tr.w) / 2 : tr.x; tb.w = tr.w; }
      if (own && multi) { var slack = tb.w * 0.015; tb.w += slack; if (algn === 'r') tb.x -= slack; else if (algn === 'ctr') tb.x -= slack / 2; }
      if (!own) {
        var v = ins.t - ins.b, q = (round || 0) * 0.29289;
        ins = { l: Math.max(0, ins.l - q), r: Math.max(0, ins.r - q), t: Math.max(0, v), b: Math.max(0, -v) };
      }
      this.pkg.lines = (this.pkg.lines || 0) + lines;
      var pct = multi || paras.length > 1 ? spacing(cs) : 0;
      var ppr = function () { return '<a:pPr algn="' + algn + '"' + (rtl ? ' rtl="1"' : ' rtl="0"') + '>' + (pct ? '<a:lnSpc><a:spcPct val="' + pct + '"/></a:lnSpc>' : '') + '<a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/></a:pPr>'; };
      var head = '<p:txBody><a:bodyPr vert="horz" wrap="' + (multi ? 'square' : 'none') + '" lIns="' + emu(ins.l) + '" tIns="' + emu(ins.t) + '" rIns="' + emu(ins.r) + '" bIns="' + emu(ins.b) + '" rtlCol="0" anchor="' + (own && multi ? 't' : 'ctr') + '"><a:noAutofit/></a:bodyPr><a:lstStyle/>';
      var write = function (plain) { return head + paras.map(function (p) { return '<a:p>' + ppr() + p.map(function (r) { return self.run(r, plain); }).join('') + '</a:p>'; }).join('') + '</p:txBody>'; };
      var math = paras.some(function (p) { return p.some(function (r) { return r.math; }); });
      return { box: tb, xml: write(false), plain: math ? write(true) : '', math: math, algn: algn, multi: multi };
    },
    run: function (r, plain) {
      if (r.math && !plain) return '<a14:m xmlns:a14="' + A14 + '">' + omml(r.math, r) + '</a14:m>';
      var t = r.math ? plainMath(r.math) : r.t, ar = RTL_CHAR.test(t);
      this.pkg.used[r.font] = 1;
      var link = r.href ? '<a:hlinkClick r:id="' + this.rel('hyperlink', r.href) + '"/>' : '';
      return '<a:r><a:rPr lang="' + (ar ? 'ar-SA' : 'en-US') + '" sz="' + r.sz + '"' + (r.b ? ' b="1"' : ' b="0"') + (r.i ? ' i="1"' : '') + (r.u ? ' u="' + r.u + '"' : '') + (r.strike ? ' strike="sngStrike"' : '') +
        (r.spc && !ar ? ' spc="' + r.spc + '"' : '') + (r.base ? ' baseline="' + r.base + '"' : '') + ' dirty="0">' + solid(r.color, r.op) +
        '<a:latin typeface="' + esc(r.font) + '"/><a:ea typeface="' + esc(r.font) + '"/><a:cs typeface="' + esc(r.font) + '"/>' + link + '</a:rPr><a:t>' + esc(t) + '</a:t></a:r>';
    },

    image: function (el, cs, op) {
      var b = this.rect(el.getBoundingClientRect()), nw = el.naturalWidth, nh = el.naturalHeight;
      if (!nw || b.w < 1 || b.h < 1) { if (!nw) this.pkg.warn('slide ' + this.index + ': a picture did not load'); return; }
      var file = this.pkg.picture(el);
      if (!file) { this.pkg.warn('slide ' + this.index + ': a picture could not be read'); return; }
      var fit = cs.objectFit, pos = cs.objectPosition.split(' ').map(function (v) { return /%$/.test(v) ? num(v) / 100 : 0.5; });
      var dw = b.w, dh = b.h;
      if (fit === 'cover' || fit === 'contain') { var s = Math[fit === 'cover' ? 'max' : 'min'](b.w / nw, b.h / nh); dw = nw * s; dh = nh * s; }
      var full = { x: b.x + (b.w - dw) * pos[0], y: b.y + (b.h - dh) * pos[1], w: dw, h: dh }, view = cut(full, b), radius = num(cs.borderTopLeftRadius), pct = /%/.test(cs.borderTopLeftRadius);
      for (var p = el.parentElement; p && p !== this.host; p = p.parentElement) {
        var ps = getComputedStyle(p);
        if (ps.overflow === 'visible') continue;
        var pr = this.rect(p.getBoundingClientRect()), bw = num(ps.borderTopWidth);
        pr = { x: pr.x + bw, y: pr.y + bw, w: pr.w - 2 * bw, h: pr.h - 2 * bw };
        if (view.x <= pr.x + 1 && view.y <= pr.y + 1 && view.x + view.w >= pr.x + pr.w - 1 && view.y + view.h >= pr.y + pr.h - 1 && !radius) { radius = Math.max(0, num(ps.borderTopLeftRadius) - bw); pct = /%/.test(ps.borderTopLeftRadius); }
        view = cut(view, pr);
      }
      if (view.w < 1 || view.h < 1) return;
      var side = Math.min(view.w, view.h), r = pct ? radius / 100 : radius / side, f = function (v) { return Math.round(Math.max(0, v) * 100000); };
      var geom = r >= 0.499 && pct ? '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>' : r > 0.002 ? '<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ' + Math.round(Math.min(0.5, r) * 100000) + '"/></a:avLst></a:prstGeom>' : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
      var n = this.props(el, 'Picture'), bw2 = num(cs.borderTopWidth), bc = color(cs.borderTopColor);
      this.add('<p:pic><p:nvPicPr><p:cNvPr ' + n.xml + ' descr="' + esc(el.alt || '') + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="' + this.rel('image', '../media/' + file) + '">' +
        (op < 0.995 ? '<a:alphaModFix amt="' + Math.round(op * 100000) + '"/>' : '') + '</a:blip><a:srcRect l="' + f((view.x - full.x) / full.w) + '" t="' + f((view.y - full.y) / full.h) + '" r="' + f((full.x + full.w - view.x - view.w) / full.w) + '" b="' + f((full.y + full.h - view.y - view.h) / full.h) + '"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>' +
        this.xfrm(view) + geom + (bw2 && cs.borderTopStyle !== 'none' && bc ? line(bw2, bc, op, cs.borderTopStyle) : '') + (cs.boxShadow !== 'none' ? shadow(cs.boxShadow, op) : '') + '</p:spPr></p:pic>');
    },

    svg: function (el, op) {
      var self = this, shapes = [], all = this.rect(el.getBoundingClientRect()), view = null;
      if (all.w < 1 || all.h < 1) return;
      for (var up = el.parentElement; up && up !== this.host; up = up.parentElement) {
        if (getComputedStyle(up).overflow === 'visible') continue;
        var ur = this.rect(up.getBoundingClientRect());
        view = view ? cut(view, ur) : ur;
      }
      if (view && (view.w < 1 || view.h < 1)) return;
      (function visit(node, o) {
        [].forEach.call(node.children, function (c) {
          var t = c.localName, cs = getComputedStyle(c);
          if (/^(defs|clipPath|mask|marker|symbol|title|desc|style|script|linearGradient|radialGradient|pattern|filter)$/.test(t) || cs.display === 'none' || cs.visibility === 'hidden') return;
          var a = o * num(cs.opacity);
          if (a < 0.01) return;
          if (t === 'text') { shapes.push({ text: c, op: a }); return; }
          if (t === 'use') { self.pkg.warn('slide ' + self.index + ': <use> is not exported, copy the drawing in place'); return; }
          if (t === 'foreignObject') { shapes.push({ html: c, op: a }); return; }
          if (t === 'image') { self.pkg.warn('slide ' + self.index + ': a picture inside a drawing is not exported'); return; }
          var path = pathOf(c);
          if (!path.length) { visit(c, a); return; }
          var m = c.getScreenCTM(), fx = function (x, y) { return [m.a * x + m.c * y + m.e - self.origin.left, m.b * x + m.d * y + m.f - self.origin.top]; };
          path = path.map(function (s) { var r = [s[0]]; for (var i = 1; i < s.length; i += 2) r = r.concat(fx(s[i], s[i + 1])); return r; });
          var fill = paintOf(cs.fill, a * num(cs.fillOpacity)), k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), sc = cs.stroke === 'none' ? null : color(cs.stroke);
          var whole = num(c.getAttribute('pathLength')), dash = cs.strokeDasharray === 'none' ? 0 : num(cs.strokeDasharray);
          if (whole) dash = dash > whole * 0.98 ? 0 : dash * (c.getTotalLength ? c.getTotalLength() : whole) / whole; // one dash as long as the line: how lines are drawn on, a solid line at rest
          var sw = num(cs.strokeWidth) * (cs.vectorEffect === 'non-scaling-stroke' ? 1 : k), ln = sc && sw ? line(sw, sc, a * num(cs.strokeOpacity), dash ? 'dashed' : 'solid', cs, dash / (num(cs.strokeWidth) || 1)) : '';
          if (!fill && !ln) return;
          if (!/Z/.test(path.map(function (s) { return s[0]; }).join('')) && path.length === 2) fill = '';
          var pb = view && bounds([path]);
          if (view && (pb.x < view.x - 1 || pb.y < view.y - 1 || pb.x + pb.w > view.x + view.w + 1 || pb.y + pb.h > view.y + view.h + 1)) {
            if (ln) { var cutLine = clipLine(path, view); if (fill && cutLine.length) shapes.push({ el: c, paths: [clipFill(path, view)], fill: fill, ln: '' }); fill = ''; path = cutLine; } else path = clipFill(path, view);
            if (!path.length) return;
          }
          var last = shapes[shapes.length - 1]; // a logo is one drawing, not two hundred pieces
          if (last && last.paths && !ln && !last.ln && last.fill === fill && !c.closest('[data-step],[data-morph]')) last.paths.push(path);
          else shapes.push({ el: c, paths: [path], fill: fill, ln: ln });
        });
      })(el, op);
      var drawn = shapes.filter(function (s) { return s.paths; }), group = shapes.length > 1 && !el.querySelector('[data-step]'), start = this.items.length, n;
      if (!shapes.length) return;
      if (group) n = this.props(el, 'Drawing');
      shapes.forEach(function (s) {
        if (s.text) { self.svgText(s.text, s.op, group); return; }
        if (s.html) { [].forEach.call(s.html.children, function (c) { self.walk(c, s.op); }); return; }
        var b = bounds(s.paths), q = group ? { xml: 'id="' + (++self.id) + '" name="Path ' + self.id + '"' } : self.props(s.el, 'Drawing');
        self.add('<p:sp><p:nvSpPr><p:cNvPr ' + q.xml + '/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + self.xfrm(b) + geometry(s.paths, b, !s.fill) + (s.fill || '<a:noFill/>') + (s.ln || '<a:ln><a:noFill/></a:ln>') +
          '</p:spPr><p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>');
      });
      if (!group) return;
      var gb = drawn.length ? bounds([].concat.apply([], drawn.map(function (s) { return s.paths; }))) : all;
      var f = '<a:off x="' + emu(gb.x) + '" y="' + emu(gb.y) + '"/><a:ext cx="' + ext(gb.w) + '" cy="' + ext(gb.h) + '"/>';
      var inner = this.items.splice(start).join('');
      this.add('<p:grpSp><p:nvGrpSpPr><p:cNvPr ' + n.xml + '/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>' + f + f.replace('<a:off', '<a:chOff').replace('<a:ext', '<a:chExt') + '</a:xfrm></p:grpSpPr>' + inner + '</p:grpSp>');
    },
    svgText: function (el, op, grouped) {
      var b = this.rect(el.getBoundingClientRect()), m = el.getScreenCTM(), k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), self = this;
      var paras = runs(el, op, k);
      if (!paras.length || b.w < 0.5) return;
      var rtl = RTL_CHAR.test(el.textContent), n = grouped ? { xml: 'id="' + (++this.id) + '" name="Label ' + this.id + '"' } : this.props(el, 'Label');
      this.add('<p:sp><p:nvSpPr><p:cNvPr ' + n.xml + '/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>' + this.xfrm(b) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>' +
        paras.map(function (p) { return '<a:p><a:pPr algn="ctr" rtl="' + (rtl ? 1 : 0) + '"><a:buNone/></a:pPr>' + p.map(function (r) { return self.run(r, true); }).join('') + '</a:p>'; }).join('') + '</p:txBody></p:sp>');
    },

    table: function (el, op) {
      var self = this, b = this.rect(el.getBoundingClientRect()), rtl = getComputedStyle(el).direction === 'rtl', grid = [], cols = 0, math = false;
      this.box(el, getComputedStyle(el), op);
      if (el.caption) this.walk(el.caption, op);
      [].forEach.call(el.rows, function (row, y) {
        grid[y] = grid[y] || [];
        var x = 0;
        [].forEach.call(row.cells, function (c) {
          while (grid[y][x]) x++;
          for (var j = 0; j < c.rowSpan; j++) for (var i = 0; i < c.colSpan; i++) { grid[y + j] = grid[y + j] || []; grid[y + j][x + i] = { c: c, h: i > 0, v: j > 0 }; }
          x += c.colSpan; cols = Math.max(cols, x);
        });
      });
      grid.length = el.rows.length;
      if (!grid.length || !cols) return;
      var width = [];
      for (var x = 0; x < cols; x++) {
        grid.forEach(function (r) { if (r[x] && r[x].c.colSpan === 1 && !width[x]) width[x] = r[x].c.getBoundingClientRect().width; });
        width[x] = width[x] || b.w / cols;
      }
      // Right-to-left columns are written in their visual order: apps disagree about where a tblPr rtl table starts
      if (rtl) {
        width.reverse();
        grid = grid.map(function (r) {
          for (var i = 0; i < cols; i++) r[i] = r[i] || null;
          return r.slice(0, cols).reverse().map(function (g, i, all) { return g && { c: g.c, v: g.v, h: i > 0 && !!all[i - 1] && all[i - 1].c === g.c }; });
        });
      }
      var build = function (plain) {
        return '<a:tbl><a:tblPr' + (el.tHead ? ' firstRow="1"' : '') + '/><a:tblGrid>' + width.map(function (w) { return '<a:gridCol w="' + ext(w) + '"/>'; }).join('') + '</a:tblGrid>' +
          grid.map(function (r, y) {
            return '<a:tr h="' + ext(el.rows[y].getBoundingClientRect().height) + '">' + r.map(function (g) {
              if (!g) return '<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></a:txBody><a:tcPr/></a:tc>';
              var c = g.c, cs = getComputedStyle(c), attr = (c.colSpan > 1 && !g.h ? ' gridSpan="' + c.colSpan + '"' : '') + (c.rowSpan > 1 && !g.v ? ' rowSpan="' + c.rowSpan + '"' : '') + (g.h ? ' hMerge="1"' : '') + (g.v ? ' vMerge="1"' : '');
              var crtl = cs.direction === 'rtl', algn = align(c, cs, crtl), paras = g.h || g.v ? [] : runs(c, op), pct = paras.length ? spacing(cs) : 0;
              if (paras.some(function (p) { return p.some(function (q) { return q.math; }); })) math = true;
              var text = paras.map(function (p) { return '<a:p><a:pPr algn="' + algn + '" rtl="' + (crtl ? 1 : 0) + '"><a:buNone/></a:pPr>' + p.map(function (q) { return self.run(q, plain); }).join('') + '</a:p>'; }).join('') || '<a:p><a:endParaRPr lang="ar-SA"/></a:p>';
              var bg = null;
              for (var e = c; e && e !== el.parentElement && !bg; e = e.parentElement) bg = color(getComputedStyle(e).backgroundColor);
              var rowCs = getComputedStyle(el.rows[y]);
              var ln = ['Left', 'Right', 'Top', 'Bottom'].map(function (s) {
                var q = num(cs['border' + s + 'Width']) && cs['border' + s + 'Style'] !== 'none' ? cs : num(rowCs['border' + s + 'Width']) && rowCs['border' + s + 'Style'] !== 'none' && /Top|Bottom/.test(s) ? rowCs : null;
                var lc = q && color(q['border' + s + 'Color']);
                return lc ? line(num(q['border' + s + 'Width']), lc, op, q['border' + s + 'Style']).replace(/^<a:ln /, '<a:ln' + s[0] + ' ').replace('</a:ln>', '</a:ln' + s[0] + '>') : '<a:ln' + s[0] + ' w="0"><a:noFill/></a:ln' + s[0] + '>';
              }).join('');
              var va = cs.verticalAlign;
              return '<a:tc' + attr + '><a:txBody><a:bodyPr/><a:lstStyle/>' + text + '</a:txBody><a:tcPr marL="' + emu(num(cs.paddingLeft)) + '" marR="' + emu(num(cs.paddingRight)) + '" marT="' + emu(Math.min(4, num(cs.paddingTop))) + '" marB="' + emu(Math.min(4, num(cs.paddingBottom))) + '" anchor="' + (va === 'top' ? 't' : va === 'bottom' ? 'b' : 'ctr') + '">' + ln + solid(bg, op) + '</a:tcPr></a:tc>';
            }).join('') + '</a:tr>';
          }).join('') + '</a:tbl>';
      };
      var n = this.props(el, 'Table'), frame = function (t) {
        return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr ' + n.xml + '/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="' + emu(b.x) + '" y="' + emu(b.y) + '"/><a:ext cx="' + ext(b.w) + '" cy="' + ext(b.h) + '"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">' + t + '</a:graphicData></a:graphic></p:graphicFrame>';
      };
      var rich = frame(build(false));
      this.add(math ? choice(rich, frame(build(true))) : rich);
    }
  };

  function choice(rich, plain) { return '<mc:AlternateContent xmlns:mc="' + MC + '"><mc:Choice xmlns:a14="' + A14 + '" Requires="a14">' + rich + '</mc:Choice><mc:Fallback>' + plain + '</mc:Fallback></mc:AlternateContent>'; }
  function cut(a, b) { var x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x: x, y: y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; }
  function rotation(cs) {
    var r = cs.rotate && cs.rotate !== 'none' ? num(cs.rotate) : 0, m = /^matrix\(([^,]+), ([^,]+)/.exec(cs.transform);
    return Math.round((r + (m ? Math.atan2(+m[2], +m[1]) * 180 / Math.PI : 0)) * 100) / 100;
  }
  function line(w, c, op, style, svg, ratio) {
    var dash = style === 'dotted' ? 'sysDot' : style === 'dashed' ? (ratio && ratio < 2 ? 'sysDot' : ratio && ratio < 3.5 ? 'sysDash' : 'dash') : '';
    var cap = svg && svg.strokeLinecap === 'round' ? ' cap="rnd"' : '', end = function (v, t) { return v && v !== 'none' ? '<a:' + t + ' type="arrow"/>' : ''; };
    return '<a:ln w="' + Math.max(1, emu(w)) + '"' + cap + '>' + solid(c, op) + (dash ? '<a:prstDash val="' + dash + '"/>' : '') + (svg && svg.strokeLinejoin === 'round' ? '<a:round/>' : '') + (svg ? end(svg.markerStart, 'headEnd') + end(svg.markerEnd, 'tailEnd') : '') + '</a:ln>';
  }
  function shadow(s, op) {
    var first = splitTop(s).filter(function (p) { return !/inset/.test(p); })[0];
    if (!first) return '';
    var m = /^(.*?\)|\S+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/.exec(first), c = m && color(m[1]);
    if (!c) return '';
    var x = +m[2], y = +m[3];
    return '<a:effectLst><a:outerShdw blurRad="' + emu(+m[4]) + '" dist="' + emu(Math.hypot(x, y)) + '" dir="' + Math.round(((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360 * 60000) + '" algn="ctr" rotWithShape="0">' + clr(c, op) + '</a:outerShdw></a:effectLst>';
  }
  function paintOf(v, op) {
    if (!v || v === 'none') return '';
    var m = /^url\("?#([^")]+)"?\)/.exec(v);
    if (!m) { var c = color(v); return c ? solid(c, op) : ''; }
    var g = document.getElementById(m[1]);
    if (!g || !/Gradient$/.test(g.localName)) return '';
    var stops = [].map.call(g.querySelectorAll('stop'), function (s) { var cs = getComputedStyle(s), c = color(cs.stopColor); return '<a:gs pos="' + Math.round(s.offset.baseVal * 100000) + '">' + clr(c || { hex: 'FFFFFF', a: 0 }, op * num(cs.stopOpacity)) + '</a:gs>'; });
    var f = function (n) { return g[n] ? g[n].baseVal.value : 0; }, ang = g.localName === 'linearGradient' ? Math.atan2(f('y2') - f('y1'), f('x2') - f('x1')) * 180 / Math.PI : 0;
    return stops.length > 1 ? '<a:gradFill><a:gsLst>' + stops.join('') + '</a:gsLst><a:lin ang="' + Math.round((ang + 360) % 360 * 60000) + '" scaled="0"/></a:gradFill>' : '';
  }
  function isInline(e) {
    if (e.localName === 'br' || e.localName === 'math' || e.localName === 'wbr') return true;
    var cs = getComputedStyle(e);
    if (cs.display === 'none') return true;
    if (cs.position === 'absolute' || cs.position === 'fixed') return false;
    if (e.localName === 'svg') return /^inline/.test(cs.display);
    return /^(inline|contents|ruby)/.test(cs.display) && e.localName !== 'img' && [].every.call(e.children, isInline);
  }
  function isTextBlock(el, cs) {
    if (!el.textContent.trim()) return false;
    if (el.localName === 'math') return true;
    if (/flex|grid/.test(cs.display)) return !el.children.length || (el.children.length === 1 && el.firstElementChild.localName === 'math' && el.childNodes.length === 1);
    return [].every.call(el.children, isInline);
  }
  function isBlank(e, cs) { return !e.textContent.trim() && cs.display === 'inline-block' && num(cs.borderBottomWidth) > 0; }
  // Office may not underline spaces at the end of a line, so a blank that ends the text is drawn as a line
  function isLast(e, root) {
    var r = document.createRange(); r.selectNodeContents(root); r.setStartAfter(e);
    return !r.toString().trim() && !r.cloneContents().querySelector('math, br');
  }
  function isBar(e, cs) { // <span class="seg">AB</span>
    return cs.display === 'inline-block' && !e.children.length && /^[A-Za-z]{1,4}$/.test(e.textContent.trim()) && num(cs.borderTopWidth) > 0 && !num(cs.borderBottomWidth) && !num(cs.borderLeftWidth);
  }
  function bar(t) {
    var N = 'http://www.w3.org/1998/Math/MathML', k = ['math', 'mover', 'mtext', 'mo'].map(function (n) { return document.createElementNS(N, n); });
    k[2].textContent = t; k[3].textContent = '\u00af';
    k[1].append(k[2], k[3]); k[0].append(k[1]);
    return k[0];
  }
  function oneEquation(el) {
    var N = 'http://www.w3.org/1998/Math/MathML', row = document.createElementNS(N, 'math');
    (function take(n) {
      [].forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) { var t = c.nodeValue.replace(/\s+/g, ' '); if (t) { var x = document.createElementNS(N, 'mtext'); x.textContent = t; row.appendChild(x); } return; }
        if (c.nodeType !== 1) return;
        if (c.localName === 'math') [].forEach.call(c.children, function (k) { row.appendChild(k.cloneNode(true)); });
        else if (isBar(c, getComputedStyle(c))) row.appendChild(bar(c.textContent.trim()).firstChild);
        else take(c);
      });
    })(el);
    return row;
  }
  function align(el, cs, rtl) {
    var a = cs.textAlign;
    if (/flex|grid/.test(cs.display)) a = /center/.test(cs.justifyContent + cs.placeItems.split(' ').pop()) ? 'center' : 'start';
    if (a === 'justify') return 'just';
    if (/center/.test(a)) return 'ctr';
    if (a === 'start' || a === '-webkit-auto' || a === 'match-parent') return rtl ? 'r' : 'l';
    if (a === 'end') return rtl ? 'l' : 'r';
    return /right/.test(a) ? 'r' : 'l';
  }
  function spacing(cs) { // CSS line height as a share of the font's own line
    var g = ctx2d();
    g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    var m = g.measureText('م'), own = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent, lh = cs.lineHeight === 'normal' ? own : num(cs.lineHeight);
    return own ? Math.round(Math.min(2, Math.max(0.6, lh / own)) * 100000) : 100000;
  }
  function countLines(rects) {
    var mids = [];
    rects.forEach(function (r) { var m = r.top + r.height / 2; if (!mids.some(function (q) { return Math.abs(q.m - m) < Math.max(q.h, r.height) * 0.5; })) mids.push({ m: m, h: r.height }); });
    return mids.length;
  }
  var faces = {}; // "family|weight" -> how Office lists that font file: its own family name, and bold or not
  function rawFamily(v) {
    var f = (v || '').split(',')[0].replace(/["']/g, '').trim();
    return /^(system-ui|sans-serif|-apple-system|ui-sans-serif|)$/.test(f) ? 'Arial' : /^(serif|math)$/.test(f) ? 'Cambria' : f;
  }
  function lookupFace(v, weight) {
    var f = rawFamily(v), w = Math.max(100, Math.min(900, Math.round((num(weight) || 400) / 100) * 100));
    if (faces[f + '|' + w]) return faces[f + '|' + w];
    var best = null, bestD = 9999;
    Object.keys(faces).forEach(function (k) {
      var sep = k.lastIndexOf('|');
      if (k.slice(0, sep) !== f) return;
      var d = Math.abs(parseInt(k.slice(sep + 1), 10) - w);
      if (d < bestD) { bestD = d; best = faces[k]; }
    });
    return best;
  }
  function family(v, weight) {
    var hit = weight ? lookupFace(v, weight) : null;
    return hit ? hit.name : rawFamily(v);
  }
  /* paragraphs of styled runs; scale is for SVG text, whose size is in drawing units */
  function runs(root, op, scale, zoom) { // scale: an SVG label; zoom: HTML inside a scaled page
    var paras = [[]], pt = K / 127;
    if (root.localName === 'math') return [[Object.assign(style(getComputedStyle(root), op), { math: root })]];
    function style(cs, o, svg) {
      var px = num(cs.fontSize) * (scale || zoom || 1), deco = cs.textDecorationLine || '', va = cs.verticalAlign;
      var raw = rawFamily(cs.fontFamily), hit = lookupFace(cs.fontFamily, cs.fontWeight);
      var isBold = hit ? (hit.name === raw ? (hit.bold || num(cs.fontWeight) >= 600) : hit.bold) : num(cs.fontWeight) >= 600;
      return { font: hit ? hit.name : raw, sz: Math.max(100, Math.round(px * pt)), b: isBold, i: cs.fontStyle === 'italic', u: /underline/.test(deco) ? 'sng' : '', strike: /line-through/.test(deco),
        spc: Math.round(num(cs.letterSpacing) * pt), base: va === 'super' ? 30000 : va === 'sub' ? -25000 : 0, color: color(svg ? cs.fill : cs.color) || { hex: '000000', a: 1 }, op: o };
    }
    (function visit(node, o, href, deco) {
      var cs = getComputedStyle(node), st = style(cs, o, !!scale);
      if (deco.u) st.u = deco.u; if (deco.s) st.strike = true;
      if (st.base) st.sz = Math.round(st.sz * 1.2);
      st.href = href;
      [].forEach.call(node.childNodes, function (c) {
        var line = paras[paras.length - 1];
        if (c.nodeType === 3) {
          var t = c.nodeValue, keep = /pre/.test(cs.whiteSpace);
          (keep ? t.split('\n') : [t.replace(/[ \t\r\n]+/g, ' ')]).forEach(function (s, i) {
            if (i) paras.push(line = []);
            if (s) line.push(Object.assign({}, st, { t: cs.textTransform === 'uppercase' ? s.toUpperCase() : s }));
          });
          return;
        }
        if (c.nodeType !== 1) return;
        var t2 = c.localName, s2 = getComputedStyle(c);
        if (t2 === 'br') { paras.push([]); return; }
        if (s2.display === 'none' || t2 === 'svg' || t2 === 'img') return;
        if (t2 === 'math') { line.push(Object.assign(style(s2, o), { math: c })); return; }
        if (isBar(c, s2)) { line.push(Object.assign(style(s2, o), { math: bar(c.textContent.trim()) })); return; }
        if (isBlank(c, s2)) { // a line to write on: underlined no-break spaces, so it stays in the sentence
          var g = ctx2d(); g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
          var n = Math.max(1, Math.round(c.getBoundingClientRect().width / (g.measureText(' ').width || 5)));
          line.push(Object.assign({}, st, { t: new Array(n + 1).join(' '), u: isLast(c, root) ? '' : s2.borderBottomStyle === 'dotted' ? 'dotted' : 'sng' }));
          return;
        }
        if (scale && line.length && c.hasAttribute('dy') && c.hasAttribute('x')) paras.push([]);
        var ltr = !scale && getComputedStyle(root).direction === 'rtl' && s2.direction === 'ltr' && cs.direction === 'rtl' && !RTL_CHAR.test(c.textContent);
        if (ltr && [].some.call(c.querySelectorAll('*'), function (x) { return x.localName === 'math' || isBar(x, getComputedStyle(x)); })) {
          line.push(Object.assign(style(s2, o), { math: oneEquation(c) })); // "AB ≅ CD" keeps its order only as one equation
          return;
        }
        var gap = function (a, b) { // inline margins become spaces: they may be what keeps a full stop off a number
          var g = ctx2d(), w = num(a) + num(b); g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
          var n = w > 3 ? Math.round(w / (g.measureText('\u00a0').width || 5)) : 0;
          if (n) paras[paras.length - 1].push(Object.assign({}, st, { t: new Array(n + 1).join('\u00a0') }));
        };
        var mark = function (ch) { paras[paras.length - 1].push(Object.assign({}, st, { t: ch })); }, wrap = ltr && /[^A-Za-z]/.test(c.textContent.trim());
        gap(s2.marginInlineStart, s2.paddingInlineStart);
        if (wrap) mark('\u202a');
        visit(c, o * num(s2.opacity), t2 === 'a' && /^https?:|^mailto:/.test(c.getAttribute('href') || '') ? c.href : href, { u: st.u, s: st.strike });
        if (wrap) mark('\u202c');
        gap(s2.marginInlineEnd, s2.paddingInlineEnd);
      });
    })(root, op, '', {});
    paras.forEach(function (p) { // browsers drop spaces at the ends of a line and after another space
      for (var i = 0; i < p.length; i++) if (!p[i].math && p[i].t[0] === ' ' && (!i || (!p[i - 1].math && /[ ]$/.test(p[i - 1].t)))) p[i].t = p[i].t.slice(1);
      for (i = p.length - 1; i >= 0 && !p[i].math; i--) { p[i].t = p[i].t.replace(/ +$/, ''); if (p[i].t) break; }
    });
    paras = paras.map(function (p) { return p.filter(function (r) { return r.math || r.t; }); });
    while (paras.length && !paras[0].length) paras.shift();
    while (paras.length && !paras[paras.length - 1].length) paras.pop();
    return paras;
  }

  /* ---------- make implied boxes real, so they can be measured ---------- */
  function materialise(host) {
    var keep = [];
    [host].concat([].slice.call(host.querySelectorAll('*'))).forEach(function (e) {
      if (e.closest('svg, math')) return;
      ['::before', '::after'].forEach(function (w) {
        var ps = getComputedStyle(e, w), c = ps.content;
        if (!c || c === 'none' || c === 'normal' || ps.display === 'none') return;
        var s = document.createElement('span'), m = /^"((?:[^"\\]|\\.)*)"$/.exec(c), css = '';
        for (var i = 0; i < ps.length; i++) if (!/^(content|-webkit-locale)$/.test(ps[i])) css += ps[i] + ':' + ps.getPropertyValue(ps[i]) + ';';
        s.style.cssText = css;
        s.textContent = m ? m[1].replace(/\\(.)/g, '$1') : '';
        s.__at = w;
        if (!e.__pseudo) [].forEach.call(e.children, function (k) { // a new child must not change what :first-child or :last-of-type rules gave the others
          var q = getComputedStyle(k);
          keep.push([k, ['grid-row-start', 'grid-row-end', 'grid-column-start', 'grid-column-end', 'order', 'display', 'flex-direction', 'justify-content', 'align-items', 'align-self', 'justify-self', 'row-gap', 'column-gap', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'border-top-width', 'border-bottom-width'].map(function (n) { return [n, q.getPropertyValue(n)]; })]);
        });
        (e.__pseudo = e.__pseudo || []).push(s);
      });
    });
    keep.forEach(function (k) { if (!k[0].ownerSVGElement) k[1].forEach(function (v) { k[0].style.setProperty(v[0], v[1]); }); });
    [host].concat([].slice.call(host.querySelectorAll('*'))).forEach(function (e) {
      if (!e.__pseudo) return;
      e.classList.add('nm-pptx-real');
      e.__pseudo.forEach(function (s) { if (s.__at === '::before') e.insertBefore(s, e.firstChild); else e.appendChild(s); });
    });
    [].forEach.call(host.querySelectorAll('*'), function (e) { // text next to boxes gets a box of its own
      if (e.closest('svg, math, table') && !e.closest('td, th')) return;
      var cs = getComputedStyle(e);
      if (!e.children.length || isTextBlock(e, cs)) return;
      var flex = /flex|grid/.test(cs.display), group = null;
      [].slice.call(e.childNodes).forEach(function (c) {
        var text = c.nodeType === 3, inline = text || (!flex && c.nodeType === 1 && isInline(c) && getComputedStyle(c).display !== 'none' && c.localName !== 'svg');
        if (!inline || (text && !c.nodeValue.trim() && !group)) { if (c.nodeType === 1 || (text && flex)) group = null; return; }
        if (!group) { group = document.createElement('span'); if (!flex) group.style.display = 'block'; e.insertBefore(group, c); }
        group.appendChild(c);
      });
    });
  }

  /* ---------- the package ---------- */
  function themeOf() {
    var meta = document.querySelector('meta[name="nm-pptx-theme"]'), t = { dk1: '1B1A17', lt1: 'FFFFFF', dk2: '444444', lt2: 'EEEEEE', accent1: '2F6F8F', accent2: 'C83E37', accent3: '6F8F2F', accent4: 'B88A2F', accent5: '6F2F8F', accent6: '8F6F5F', hlink: '2F6F8F', folHlink: '6F2F8F' };
    (meta ? meta.content : '').split(/[;,]/).forEach(function (p) { var m = /^\s*(\w+)\s*=\s*#?([0-9a-fA-F]{6})\s*$/.exec(p); if (m && t[m[1]]) t[m[1]] = m[2].toUpperCase(); });
    var map = {}, scheme = { dk1: 'tx1', lt1: 'bg1', dk2: 'tx2', lt2: 'bg2' };
    if (meta) ['hlink', 'accent6', 'accent5', 'accent4', 'accent3', 'accent2', 'accent1', 'lt2', 'dk2', 'lt1', 'dk1'].forEach(function (k) { if (k !== 'hlink') map[t[k]] = scheme[k] || k; });
    return { colors: t, map: map };
  }
  function Package() { this.media = []; this.seen = {}; this.used = {}; this.warnings = []; this.pending = []; }
  Package.prototype = {
    warn: function (m) { if (this.warnings.indexOf(m) < 0) this.warnings.push(m); },
    picture: function (img) {
      var src = img.currentSrc || img.src;
      if (this.seen[src]) return this.seen[src];
      var m = /^data:image\/(png|jpe?g)[;,]/i.exec(src), name = 'image' + (this.media.length + 1) + '.', data;
      if (m) { name += /png/i.test(m[1]) ? 'png' : 'jpeg'; data = bytesOf(src); }
      else {
        try { // any other format is redrawn as PNG
          var k = /svg/i.test(src) ? Math.max(1, 1600 / img.naturalWidth) : 1, c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          data = bytesOf(c.toDataURL('image/png')); name += 'png';
        } catch (e) { if (!/^data:/.test(src)) api.lost++; return null; }
      }
      this.media.push({ name: name, data: data });
      return (this.seen[src] = name);
    }
  };
  function timing(steps) {
    var keys = Object.keys(steps).map(Number).sort(function (a, b) { return a - b; });
    if (!keys.length) return '';
    var id = 2, bld = [], par = keys.map(function (k) {
      return '<p:par><p:cTn id="' + (++id) + '" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="' + (++id) + '" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
        steps[k].map(function (sp, i) {
          var a = ++id, b = ++id, c = ++id;
          return '<p:par><p:cTn id="' + a + '" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="' + (i ? 'withEffect' : 'clickEffect') + '"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
            '<p:set><p:cBhvr><p:cTn id="' + b + '" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="' + sp + '"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>' +
            '<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="' + c + '" dur="500"/><p:tgtEl><p:spTgt spid="' + sp + '"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>';
        }).join('') + '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>';
    }).join('');
    return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' + par +
      '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
  }
  var FADE = '<p:transition spd="med"><p:fade/></p:transition>';
  var MORPH = '<mc:AlternateContent xmlns:mc="' + MC + '"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition spd="slow" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="1000"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback>' + FADE + '</mc:Fallback></mc:AlternateContent>';
  var TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

  function build(opts) {
    var pages = [].slice.call(document.querySelectorAll('#deckStage > .slide')), st = NM.stage || { w: 1920, h: 1080 };
    if (!pages.length || !NM.slideClone) return Promise.reject(new Error('no slides on this page'));
    K = st.sheet ? 9525 : 12192000 / st.w;
    theme = themeOf();
    api.lost = 0;
    faces = {};
    fontFaces(function (fam, lo, hi, src) {
      var m = /url\(["']?(data:[^"')]+)/.exec(src), e = m && eot(bytesOf(m[1]));
      if (!e) return;
      var a = Math.max(100, Math.round(lo / 100) * 100), b = Math.min(900, Math.round(hi / 100) * 100);
      for (var w = a; w <= b; w += 100) faces[fam + '|' + w] = e;
    });
    var pkg = new Package(), holder = document.createElement('div'), css = document.createElement('style');
    css.textContent = '.nm-pptx-real::before,.nm-pptx-real::after{content:none!important}.nm-pptx-host,.nm-pptx-host *{animation:none!important;transition:none!important}';
    holder.className = 'deck-stage nm-pptx-host';
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:fixed;left:0;top:0;transform:translate(-200vw,0);z-index:-1;';
    document.head.appendChild(css);
    document.body.appendChild(holder);
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return fonts.then(function () { return NM.focusFrames && !st.sheet ? NM.focusFrames() : new Map(); }).then(function (focus) {
      var before = {}, dir = getComputedStyle(document.body).direction;
      // a spotlight, a pin or a detail panel becomes a slide of its own after the slide it belongs to, joined by Morph
      var plan = [];
      pages.forEach(function (page) {
        var list = focus.get(page) || [], lasting = [].map.call(page.querySelectorAll('[data-step]'), function (e) { return /^(reveal|draw|gsap)?$/.test(e.getAttribute('data-act') || '') ? num(e.getAttribute('data-step')) : 0; });
        var after = list.length && Math.max.apply(null, lasting.concat(0)) > list[0].n;
        plan.push({ page: NM.slideClone(page, after ? list[0].n : Infinity) });
        plan = plan.concat(list);
        if (after) plan.push({ page: NM.slideClone(page), from: list[0].n, joined: true });
      });
      var slides = plan.map(function (f, i) {
        var c = f.page;
        holder.textContent = '';
        holder.appendChild(c);
        if (f.over) holder.appendChild(f.over);
        materialise(holder);
        var s = new Slide(c, i + 1, pkg), cs = getComputedStyle(c), bg = color(cs.backgroundColor) || color(getComputedStyle(holder).backgroundColor);
        s.bg = (/gradient\(/.test(cs.backgroundImage) && gradient(cs.backgroundImage, st.w, st.h, 1)) || solid(bg || { hex: 'FFFFFF', a: 1 }, 1);
        s.holder = holder; s.still = !!f.over;
        s.children(c, 1);
        if (f.over) {
          if (!f.over.querySelector('.nmf-veil')) {
            var page = bg || { hex: 'FFFFFF', a: 1 }, piece = [].filter.call(f.over.querySelectorAll('.nmf-ghost *'), function (e) { return getComputedStyle(e).visibility === 'visible' && e.textContent.trim(); })[0], ink = piece && color(getComputedStyle(piece).color), own = piece && color(getComputedStyle(piece).backgroundColor);
            s.recede(ink && !own && Math.abs(light(ink) - light(page)) < 0.35 ? { hex: light(page) > 0.5 ? '141824' : 'F4F4F2', a: 1 } : page);
          }
          s.walk(f.over, 1);
        }
        Object.keys(s.steps).forEach(function (n) { if (f.from && +n <= f.from) delete s.steps[n]; });
        s.morph = !!(f.over || f.joined) || Object.keys(s.names).some(function (n) { return before[n]; });
        before = s.names;
        return s;
      });
      return pack(slides, pkg, st, dir, opts && opts.plain);
    }).finally(function () { holder.remove(); css.remove(); }).then(function (bytes) { api.warnings = pkg.warnings; return bytes; });
  }

  function pack(slides, pkg, st, dir, plain) {
    var wide = st.w > st.h, W = st.sheet ? (wide ? 10692000 : 7560000) : 12192000, H = st.sheet ? (wide ? 7560000 : 10692000) : Math.round(st.h * K), files = [], t = theme.colors;
    var body = Object.keys(pkg.used)[0] || 'Arial';
    var bcs = getComputedStyle(document.body);
    var minor = document.documentElement.getAttribute('data-pptx-font') || family(bcs.getPropertyValue('--nm-font-body') || getComputedStyle(document.querySelector('#deckStage > .slide')).fontFamily, 400) || body;
    var major = document.documentElement.getAttribute('data-pptx-font') || family(bcs.getPropertyValue('--nm-font-display') || bcs.fontFamily, 700) || minor;
    var root = minor;
    var fonts = pageFonts(pkg.used), fontRels = [], fontList = '';
    Object.keys(fonts).forEach(function (f) {
      fontList += '<p:embeddedFont><p:font typeface="' + esc(f) + '"/>' + ['regular', 'bold'].map(function (v) {
        if (!fonts[f][v]) return '';
        fontRels.push(fonts[f][v]);
        return '<p:' + v + ' r:id="rIdF' + fontRels.length + '"/>';
      }).join('') + '</p:embeddedFont>';
    });
    var put = function (n, d) { files.push({ name: n, data: d }); };
    var rels = function (list) { return HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(function (r) { return '<Relationship Id="' + r[0] + '" Type="' + (/^http/.test(r[1]) ? r[1] : REL + '/' + r[1]) + '" Target="' + esc(r[2]) + '"' + (r[3] ? ' TargetMode="External"' : '') + '/>'; }).join('') + '</Relationships>'; };
    var type = function (p, c) { return '<Override PartName="' + p + '" ContentType="application/vnd.openxmlformats-' + c + '+xml"/>'; }, PML = 'officedocument.presentationml.';
    var title = document.title || 'PowerPoint', now = new Date().toISOString().replace(/\.\d+/, '');
    put('[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="fntdata" ContentType="application/x-fontdata"/>' +
      type('/ppt/presentation.xml', PML + 'presentation.main') + type('/ppt/slideMasters/slideMaster1.xml', PML + 'slideMaster') + type('/ppt/slideLayouts/slideLayout1.xml', PML + 'slideLayout') + type('/ppt/slideLayouts/slideLayout2.xml', PML + 'slideLayout') +
      slides.map(function (s) { return type('/ppt/slides/slide' + s.index + '.xml', PML + 'slide'); }).join('') + type('/ppt/theme/theme1.xml', 'officedocument.theme') + type('/ppt/presProps.xml', PML + 'presProps') + type('/docProps/core.xml', 'package.core-properties') + type('/docProps/app.xml', 'officedocument.extended-properties') + '</Types>');
    put('_rels/.rels', rels([['rId1', 'officeDocument', 'ppt/presentation.xml'], ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], ['rId3', 'extended-properties', 'docProps/app.xml']]));
    put('docProps/core.xml', HEAD + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + esc(title) + '</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>');
    put('docProps/app.xml', HEAD + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office PowerPoint</Application><Slides>' + slides.length + '</Slides></Properties>');
    put('ppt/presProps.xml', HEAD + '<p:presentationPr ' + NS + '/>');
    put('ppt/presentation.xml', HEAD + '<p:presentation ' + NS + (fontList ? ' embedTrueTypeFonts="1"' : '') + ' saveSubsetFonts="1"' + (dir === 'rtl' ? ' rtl="1"' : '') + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' +
      slides.map(function (s) { return '<p:sldId id="' + (255 + s.index) + '" r:id="rId' + (s.index + 3) + '"/>'; }).join('') + '</p:sldIdLst><p:sldSz cx="' + W + '" cy="' + H + '"/><p:notesSz cx="6858000" cy="9144000"/>' + (fontList ? '<p:embeddedFontLst>' + fontList + '</p:embeddedFontLst>' : '') + '</p:presentation>');
    put('ppt/_rels/presentation.xml.rels', rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'theme', 'theme/theme1.xml'], ['rId3', 'presProps', 'presProps.xml']]
      .concat(slides.map(function (s) { return ['rId' + (s.index + 3), 'slide', 'slides/slide' + s.index + '.xml']; }), fontRels.map(function (f, i) { return ['rIdF' + (i + 1), 'font', 'fonts/font' + (i + 1) + '.fntdata']; }))));
    fontRels.forEach(function (f, i) { put('ppt/fonts/font' + (i + 1) + '.fntdata', f); });
    var face = function (tag, f) { return '<a:' + tag + '><a:latin typeface="' + esc(f) + '"/><a:ea typeface=""/><a:cs typeface="' + esc(f) + '"/></a:' + tag + '>'; };
    var ph = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', rep = function (s) { return s + s + s; };
    put('ppt/theme/theme1.xml', HEAD + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="' + esc(title) + '"><a:themeElements><a:clrScheme name="' + esc(title) + '">' + ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'].map(function (k) { return '<a:' + k + '><a:srgbClr val="' + t[k] + '"/></a:' + k + '>'; }).join('') +
      '</a:clrScheme><a:fontScheme name="' + esc(root) + '">' + face('majorFont', major) + face('minorFont', minor) + '</a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst>' + rep(ph) + '</a:fillStyleLst><a:lnStyleLst>' + rep('<a:ln w="9525">' + ph + '</a:ln>') + '</a:lnStyleLst><a:effectStyleLst>' + rep('<a:effectStyle><a:effectLst/></a:effectStyle>') + '</a:effectStyleLst><a:bgFillStyleLst>' + rep(ph) + '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>');
    var titleSp = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + Math.round(W * 0.06) + '" y="' + Math.round(H * 0.06) + '"/><a:ext cx="' + Math.round(W * 0.88) + '" cy="' + Math.round(H * 0.12) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="ar-SA"/><a:t>' + (dir === 'rtl' ? 'العنوان' : 'Title') + '</a:t></a:r></a:p></p:txBody></p:sp>';
    var lvl = function (n, sz, b) { return '<a:lvl' + n + 'pPr algn="' + (dir === 'rtl' ? 'r' : 'l') + '" rtl="' + (dir === 'rtl' ? 1 : 0) + '"><a:buNone/><a:defRPr sz="' + sz + '"' + (b ? ' b="1"' : '') + '><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+m' + (b ? 'j' : 'n') + '-lt"/><a:cs typeface="+m' + (b ? 'j' : 'n') + '-cs"/></a:defRPr></a:lvl' + n + 'pPr>'; };
    var map = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
    put('ppt/slideMasters/slideMaster1.xml', HEAD + '<p:sldMaster ' + NS + '><p:cSld><p:bg><p:bgPr>' + slides[0].bg + '<a:effectLst/></p:bgPr></p:bg><p:spTree>' + TREE + titleSp + '</p:spTree></p:cSld>' + map + '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>' + lvl(1, 3600, true) + '</p:titleStyle><p:bodyStyle>' + lvl(1, 2000) + '</p:bodyStyle><p:otherStyle>' + lvl(1, 1800) + '</p:otherStyle></p:txStyles></p:sldMaster>');
    put('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'slideLayout', '../slideLayouts/slideLayout2.xml'], ['rId3', 'theme', '../theme/theme1.xml']]));
    [['titleOnly', 'Title only', titleSp], ['blank', 'Blank', '']].forEach(function (l, i) {
      put('ppt/slideLayouts/slideLayout' + (i + 1) + '.xml', HEAD + '<p:sldLayout ' + NS + ' type="' + l[0] + '" preserve="1"><p:cSld name="' + l[1] + '"><p:spTree>' + TREE + l[2] + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>');
      put('ppt/slideLayouts/_rels/slideLayout' + (i + 1) + '.xml.rels', rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
    });
    slides.forEach(function (s) {
      put('ppt/slides/slide' + s.index + '.xml', HEAD + '<p:sld ' + NS + '><p:cSld><p:bg><p:bgPr>' + s.bg + '<a:effectLst/></p:bgPr></p:bg><p:spTree>' + TREE + s.items.join('') + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' + (st.sheet ? '' : s.morph ? MORPH : FADE) + timing(s.steps) + '</p:sld>');
      put('ppt/slides/_rels/slide' + s.index + '.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout' + (s.titled ? 1 : 2) + '.xml']].concat(s.rels.map(function (r, i) { return ['rId' + (i + 2), r.type, r.target, r.type === 'hyperlink']; }))));
    });
    pkg.media.forEach(function (m) { put('ppt/media/' + m.name, m.data); });
    return zip(files, plain);
  }

  var api = NM.pptx = {
    warnings: [],
    lost: 0, // pictures the browser refused to read: a deck opened from disk that links its pictures
    build: build,
    download: function () {
      return build().then(function (bytes) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }));
        a.download = (document.title || 'PowerPoint').replace(/[\\/:*?"<>|]/g, '-') + '.pptx';
        a.hidden = true;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
        return bytes.length;
      });
    }
  };
})();
