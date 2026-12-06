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
    const PURPLE = [122, 24, 132];
    const GRAY_TXT = [120, 120, 120];
    const LINE = [150, 150, 150];
    const LIGHT = [205, 205, 205];
    const L = 12, R = 198, W = R - L;

    doc.setProperties({ title: 'Factura ' + invoiceNumber(year, month), creator: 'Factura-te' });
    doc.setLineWidth(0.25);

    // --- Título
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.setTextColor(170, 170, 170);
    doc.text('FACTURA', 16, 32);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...GRAY_TXT);
    doc.text('Número:', 42, 42, { align: 'right' });
    doc.text('Fecha:', 42, 47, { align: 'right' });
    doc.setTextColor(30, 30, 30);
    doc.text(invoiceNumber(year, month), 44, 42);
    doc.text(invoiceDate(year, month), 44, 47);

    // --- Emisor
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...GRAY_TXT);
    const em = p.emisor || {};
    const emLines = [
      [String(em.nombre || '').toUpperCase(), 11.5],
      [em.direccion, 10.5],
      [em.ciudad, 10.5],
      [em.nif ? (em.nifEtiqueta || 'CIF') + ' ' + em.nif : '', 10.5]
    ].filter((x) => x[0]);
    let y = 21;
    emLines.forEach(([t, s], i) => {
      doc.setFontSize(s);
      const lines = doc.splitTextToSize(String(t), 120);
      lines.forEach((ln) => { doc.text(ln, R - 3, y, { align: 'right' }); y += 5.4; });
      if (i === 0) y += 0.4;
    });

    // --- Cliente
    const cl = p.cliente || {};
    const boxTop = 66, boxH = 22;
    doc.setDrawColor(...LINE);
    doc.rect(L, boxTop, W, boxH);
    const rowsCl = [
      ['Cliente:', String(cl.nombre || '').toUpperCase()],
      ['Domicilio:', cl.domicilio || ''],
      ['Ciudad:', cl.ciudad || ''],
      [(cl.docEtiqueta || 'N.I.F.') + ':', cl.doc || '']
    ];
    doc.setFontSize(10);
    rowsCl.forEach(([k, v], i) => {
      const yy = boxTop + 5.2 + i * 5.1;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...GRAY_TXT);
      doc.text(k, 41, yy, { align: 'right' });
      doc.setTextColor(30, 30, 30);
      doc.text(String(v), 43, yy);
    });

    // --- Tabla de conceptos
    const cols = [20, 53.4, 19, 21.6, 20.7, 13.3, 38];
    const scale = W / cols.reduce((a, b) => a + b, 0);
    const cw = cols.map((w) => w * scale);
    const cx = [L];
    cw.forEach((w, i) => cx.push(cx[i] + w));
    const heads = ['Código', 'Artículo', 'Unidades', 'Precio Un.', 'Subtotal', '%IVA', 'Total IVA'];

    let ty = 92;
    const headH = 5.2;
    doc.setFillColor(172, 172, 172);
    doc.rect(L, ty, W, headH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...PURPLE);
    heads.forEach((h, i) => doc.text(h, cx[i] + cw[i] / 2, ty + 3.8, { align: 'center' }));
    ty += headH;

    // Fila del concepto
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 30, 30);
    const descLines = doc.splitTextToSize(concept(p.concepto, year, month), cw[1] - 3);
    const itemH = Math.max(12, descLines.length * 4 + 2.5);
    const midY = ty + itemH / 2 + 1.2;
    doc.text(String(p.codigo || '1'), cx[0] + cw[0] / 2, midY, { align: 'center' });
    doc.text(descLines, cx[1] + 1.5, ty + 4);
    doc.text(fmtNum(c.units).replace(/,00$/, ''), cx[2] + cw[2] / 2, midY, { align: 'center' });
    doc.text(eur(c.price), cx[4] - 2, midY, { align: 'right' });
    doc.text(eur(c.subtotal), cx[5] - 2, midY, { align: 'right' });
    doc.text(pct(c.ivaPct), cx[6] - 1, midY, { align: 'right' });
    doc.text(eur(c.lineaConIva), cx[7] - 10, midY, { align: 'right' });

    // Rejilla
    const emptyRows = 16, rowH = 4.6;
    const tableBottom = ty + itemH + emptyRows * rowH;
    doc.setDrawColor(...LIGHT);
    for (let r = 0; r <= emptyRows; r++) {
      const yy = ty + itemH + r * rowH;
      doc.line(L, yy, R, yy);
    }
    cx.forEach((x) => doc.line(x, ty, x, tableBottom));
    doc.setDrawColor(...LINE);
    doc.rect(L, ty - headH, W, tableBottom - ty + headH);

    // --- Pie: forma de pago y totales
    const fy = tableBottom;
    const footH = 50;
    const payW = cx[1] + 13 - L;
    const totalBarH = 7.5;
    doc.setDrawColor(...LINE);
    doc.rect(L, fy, W, footH);
    doc.line(L + payW, fy, L + payW, fy + footH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 30, 30);
    doc.text('Forma de pago', L + 1.5, fy + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const payLines = doc.splitTextToSize(String(p.formaPago || '').toUpperCase(), payW - 4);
    doc.text(payLines, L + payW / 2, fy + footH / 2 + 2, { align: 'center' });

    const labelX = cx[2] - 1;
    const valX = R - 1.5;
    const rows = [
      ['Subtotal', eur(c.subtotal), null],
      ['Descuento', eur(c.descuento), null],
      ['Base Imponible', eur(c.base), null],
      ['I.V.A.', eur(c.iva), pct(c.ivaPct)],
      ['IRPF', eur(c.irpf), pct(c.irpfPct)]
    ];
    let ry = fy + 4.2;
    rows.forEach(([k, v, pc], i) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(i < 3 ? 10 : 9.5);
      doc.setTextColor(30, 30, 30);
      doc.text(k, labelX, ry, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      if (pc) doc.text(pc, cx[5] - 2, ry, { align: 'right' });
      doc.text(v, valX, ry, { align: 'right' });
      if (i === 0 || i === 2) {
        doc.setDrawColor(...LIGHT);
        doc.line(L + payW, ry + 1.6, R, ry + 1.6);
      }
      ry += 5.6;
    });

    // Barra del total
    const by = fy + footH - totalBarH;
    doc.setFillColor(185, 185, 185);
    doc.rect(L + payW, by, W - payW, totalBarH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...PURPLE);
    doc.text('TOTAL FACTURA', cx[5] + 4, by + 5.4, { align: 'right' });
    doc.text(eur(c.total), valX, by + 5.4, { align: 'right' });

    if (p.notas) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...GRAY_TXT);
      doc.text(doc.splitTextToSize(String(p.notas), W), L, fy + footH + 7);
    }
    return doc;
  }

  const api = { MESES, build, preview, draw, calc, concept, invoiceNumber, invoiceDate, fileName, eur, pct, fmtNum, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Invoice = api;
})(typeof window !== 'undefined' ? window : globalThis);
