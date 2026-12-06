/* Factura-te · generación de la factura en PDF (jsPDF) */
(function (root) {
  'use strict';

  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
    'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const num = (v) => {
    if (typeof v === 'number') return v;
    const n = parseFloat(String(v || '0').replace(/\s/g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  };

  function fmtNum(n) {
    const neg = n < 0;
    const [ent, dec] = Math.abs(round2(n)).toFixed(2).split('.');
    return (neg ? '-' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
  }
  const eur = (n) => fmtNum(n) + ' €';
  const pct = (n) => fmtNum(n) + '%';

  function invoiceNumber(year, month) {
    return String(month).padStart(4, '0') + '/' + year;
  }
  function invoiceDate(year, month) {
    return '01/' + String(month).padStart(2, '0') + '/' + year;
  }
  function concept(template, year, month) {
    const mes = MESES[month - 1];
    return String(template || '')
      .replace(/\{mes\}/gi, mes)
      .replace(/\{año\}|\{ano\}|\{anio\}/gi, String(year));
  }

  function calc(p) {
    const units = num(p.unidades);
    const price = num(p.precio);
    const subtotal = round2(units * price);
    const descuento = round2(num(p.descuento));
    const base = round2(subtotal - descuento);
    const ivaPct = num(p.iva);
    const irpfPct = num(p.irpf);
    const iva = round2(base * ivaPct / 100);
    const irpf = round2(base * irpfPct / 100);
    const total = round2(base + iva - irpf);
    const lineaConIva = round2(subtotal + subtotal * ivaPct / 100);
    return { units, price, subtotal, descuento, base, ivaPct, irpfPct, iva, irpf, total, lineaConIva };
  }

  function fileName(year, month) {
    return 'Factura_' + String(month).padStart(4, '0') + '-' + year + '_' + MESES[month - 1] + '.pdf';
  }

  /* Dibuja la factura y devuelve el documento jsPDF */
  function build(jsPDF, p, year, month) {
    return draw(new jsPDF({ unit: 'mm', format: 'a4', compress: true }), p, year, month);
  }

  /* Imagen de vista previa: mismo dibujo sobre un canvas */
  function preview(p, year, month, pxPerMm) {
    const k = pxPerMm || 6;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(210 * k);
    canvas.height = Math.round(297 * k);
    const doc = new CanvasDoc(canvas, k);
    draw(doc, p, year, month);
    return canvas;
  }

  function CanvasDoc(canvas, k) {
    const ctx = canvas.getContext('2d');
    const PT = 25.4 / 72;
    let size = 16, style = 'normal', fill = '#000', stroke = '#000', text = '#000';
    const rgb = (a) => 'rgb(' + a.slice(0, 3).join(',') + ')';
    const font = () => { ctx.font = (style === 'bold' ? '700 ' : '400 ') + (size * PT * k) + 'px Helvetica, Arial, "Liberation Sans", sans-serif'; };
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    font();
    this.setProperties = () => {};
    this.setFont = (_f, st) => { style = st || 'normal'; font(); };
    this.setFontSize = (s) => { size = s; font(); };
    this.setTextColor = (...a) => { text = rgb(a); };
    this.setDrawColor = (...a) => { stroke = rgb(a); };
    this.setFillColor = (...a) => { fill = rgb(a); };
    this.setLineWidth = (w) => { ctx.lineWidth = Math.max(1, w * k); };
    this.line = (x1, y1, x2, y2) => {
      ctx.strokeStyle = stroke; ctx.beginPath();
      ctx.moveTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke();
    };
    this.rect = (x, y, w, h, mode) => {
      if (mode === 'F') { ctx.fillStyle = fill; ctx.fillRect(x * k, y * k, w * k, h * k); }
      else { ctx.strokeStyle = stroke; ctx.strokeRect(x * k, y * k, w * k, h * k); }
    };
    this.roundedRect = (x, y, w, h, r, _ry, mode) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x * k, y * k, w * k, h * k, r * k); else ctx.rect(x * k, y * k, w * k, h * k);
      if (mode === 'F' || mode === 'FD') { ctx.fillStyle = fill; ctx.fill(); }
      if (mode !== 'F') { ctx.strokeStyle = stroke; ctx.stroke(); }
    };
    this.splitTextToSize = (str, maxW) => {
      const out = [];
      String(str).split('\n').forEach((para) => {
        let cur = '';
        para.split(' ').forEach((w) => {
          const t = cur ? cur + ' ' + w : w;
          if (cur && ctx.measureText(t).width > maxW * k) { out.push(cur); cur = w; } else cur = t;
        });
        out.push(cur);
      });
      return out;
    };
    this.text = (t, x, y, opt) => {
      const lines = Array.isArray(t) ? t : [t];
      const lh = size * PT * 1.15;
      ctx.fillStyle = text;
      ctx.textAlign = (opt && opt.align) || 'left';
      ctx.textBaseline = 'alphabetic';
      lines.forEach((ln, i) => ctx.fillText(String(ln), x * k, (y + i * lh) * k));
    };
  }

  function draw(doc, p, year, month) {
    const c = calc(p);
    const ACC = [37, 99, 235];
    const ACC2 = [37, 99, 235];
    const SOFT = [243, 245, 248];
    const INK = [24, 26, 46];
    const MUTED = [110, 114, 135];
    const LINE = [226, 228, 238];
    const L = 16, R = 194, W = R - L;
    const em = p.emisor || {};
    const cl = p.cliente || {};

    doc.setProperties({ title: 'Factura ' + invoiceNumber(year, month), creator: 'Factura-te' });
    doc.setLineWidth(0.3);


    // Título y datos de factura
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    doc.setTextColor(...INK);
    doc.text('FACTURA', L, 26);

    const meta = [['Número', invoiceNumber(year, month)], ['Fecha', invoiceDate(year, month)]];
    meta.forEach(([k, v], i) => {
      const x = L + i * 42;
      doc.setDrawColor(...LINE);
      doc.roundedRect(x, 32, 38, 13, 2.5, 2.5, 'S');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(k.toUpperCase(), x + 4, 37);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...INK);
      doc.text(v, x + 4, 42.5);
    });

    // Emisor
    let y = 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.splitTextToSize(String(em.nombre || '').toUpperCase(), 92).forEach((ln) => {
      doc.text(ln, R, y, { align: 'right' }); y += 5;
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    [em.direccion, em.ciudad, em.nif ? (em.nifEtiqueta || 'CIF') + ' ' + em.nif : ''].filter(Boolean).forEach((t) => {
      doc.splitTextToSize(String(t), 92).forEach((ln) => { doc.text(ln, R, y, { align: 'right' }); y += 4.6; });
    });

    // Cliente
    const cy = 56;
    doc.setDrawColor(...LINE);
    doc.roundedRect(L, cy, W, 31, 3, 3, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...ACC);
    doc.text('FACTURAR A', L + 7, cy + 7);
    doc.setFontSize(12.5);
    doc.setTextColor(...INK);
    doc.text(String(cl.nombre || '').toUpperCase(), L + 7, cy + 13.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    [cl.domicilio, cl.ciudad, cl.doc ? (cl.docEtiqueta || 'N.I.F.') + ' ' + cl.doc : ''].filter(Boolean)
      .forEach((t, i) => doc.text(String(t), L + 7, cy + 19 + i * 4.5));

    // Tabla
    const cols = [15, 60, 12, 22, 24, 17, 28];
    const scale = W / cols.reduce((a, b) => a + b, 0);
    const cw = cols.map((w) => w * scale);
    const cx = [L];
    cw.forEach((w, i) => cx.push(cx[i] + w));
    const heads = ['Código', 'Descripción', 'Uds.', 'Precio', 'Subtotal', 'IVA', 'Total c/IVA'];
    const align = ['center', 'left', 'center', 'right', 'right', 'right', 'right'];
    const tx = (i) => align[i] === 'left' ? cx[i] + 3 : align[i] === 'center' ? cx[i] + cw[i] / 2 : cx[i + 1] - 3;

    let ty = 97;
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.5);
    doc.line(L, ty + 9, R, ty + 9);
    doc.setLineWidth(0.3);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    heads.forEach((h, i) => doc.text(h, tx(i), ty + 5.9, { align: align[i] }));
    ty += 9;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    const descLines = doc.splitTextToSize(concept(p.concepto, year, month), cw[1] - 6);
    const itemH = Math.max(14, descLines.length * 4.6 + 6);
    const midY = ty + itemH / 2 + 1.3;
    doc.text(descLines, cx[1] + 3, ty + 6.5);
    const vals = [String(p.codigo || '1'), null, fmtNum(c.units).replace(/,00$/, ''), eur(c.price), eur(c.subtotal), pct(c.ivaPct), eur(c.lineaConIva)];
    vals.forEach((v, i) => { if (v != null) doc.text(v, tx(i), midY, { align: align[i] }); });
    ty += itemH;
    doc.setDrawColor(...LINE);
    doc.line(L, ty, R, ty);

    // Forma de pago
    const fy = ty + 10;
    doc.setDrawColor(...LINE);
    doc.roundedRect(L, fy, 70, 22, 3, 3, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...ACC);
    doc.text('FORMA DE PAGO', L + 5, fy + 7);
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(doc.splitTextToSize(String(p.formaPago || '').toUpperCase(), 60), L + 5, fy + 14.5);

    // Totales
    const tl = 112, tr = R;
    const rows = [
      ['Subtotal', eur(c.subtotal)],
      ['Descuento', eur(c.descuento)],
      ['Base imponible', eur(c.base)],
      ['IVA ' + pct(c.ivaPct), eur(c.iva)],
      ['Retención IRPF ' + pct(c.irpfPct), '- ' + eur(c.irpf)]
    ];
    let ry = fy + 5;
    rows.forEach(([k, v], i) => {
      doc.setFont('helvetica', i === 2 ? 'bold' : 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...(i === 2 ? INK : MUTED));
      doc.text(k, tl, ry);
      doc.setTextColor(...INK);
      doc.text(v, tr, ry, { align: 'right' });
      if (i < rows.length - 1) { doc.setDrawColor(...LINE); doc.line(tl, ry + 2.6, tr, ry + 2.6); }
      ry += 7;
    });
    const by = ry - 1;
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.6);
    doc.roundedRect(tl - 4, by, tr - tl + 4, 14, 3, 3, 'S');
    doc.setLineWidth(0.3);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('TOTAL FACTURA', tl, by + 8.8);
    doc.setFontSize(16);
    doc.text(eur(c.total), tr - 4, by + 9.3, { align: 'right' });

    // Notas y pie
    if (p.notas) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(doc.splitTextToSize(String(p.notas), W), L, by + 26);
    }
    doc.setDrawColor(...LINE);
    doc.line(L, 282, R, 282);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(String(em.nombre || '') + (em.nif ? '  ·  ' + (em.nifEtiqueta || 'CIF') + ' ' + em.nif : ''), 105, 287, { align: 'center' });
    return doc;
  }

  const api = { MESES, build, preview, draw, calc, concept, invoiceNumber, invoiceDate, fileName, eur, pct, fmtNum, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Invoice = api;
})(typeof window !== 'undefined' ? window : globalThis);
