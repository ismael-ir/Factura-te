/* Factura-te · lógica de la app */
(function () {
  'use strict';

  const STORE_KEY = 'facturate.v1';
  const { MESES } = Invoice;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- Datos ---------- */
  // Perfil vacío de partida: los datos reales se cargan con "Restaurar copia"
  // o se rellenan a mano, así no quedan datos personales en el código publicado.
  function emptyProfile() {
    return {
      id: uid(),
      nombrePerfil: 'Mi perfil',
      emisor: { nombre: '', direccion: '', ciudad: '', nifEtiqueta: 'CIF', nif: '' },
      cliente: { nombre: '', domicilio: '', ciudad: '', docEtiqueta: 'N.I.F.', doc: '', email: '' },
      codigo: '1',
      concepto: 'Alquiler mes {mes} {año} ',
      unidades: 1,
      precio: 0,
      descuento: 0,
      iva: 21,
      irpf: 19,
      formaPago: 'CONTADO',
      notas: ''
    };
  }
  const isBlank = (p) => !p.emisor.nombre && !p.cliente.nombre && !Invoice.num(p.precio);

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && Array.isArray(s.profiles) && s.profiles.length) return s;
    } catch (e) { /* datos dañados: se empieza de nuevo */ }
    const p = emptyProfile();
    return { profiles: [p], activeId: p.id };
  }
  let state = load();
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));
  save();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const active = () => state.profiles.find((p) => p.id === state.activeId) || state.profiles[0];

  /* ---------- Utilidades UI ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  const TITLES = { home: '', results: 'Facturas', profiles: 'Perfiles', edit: 'Editar perfil' };
  let currentView = 'home';
  function showView(name, push = true) {
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
    currentView = name;
    const home = name === 'home';
    $('#brand').hidden = !home;
    $('#viewTitle').hidden = home;
    $('#viewTitle').textContent = TITLES[name] || '';
    $('#btnBack').hidden = home;
    $('#btnProfiles').hidden = !home;
    if (push && !home) history.pushState({ view: name }, '');
    window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', (e) => {
    closeViewer(); closeSheet('#sheetGen'); closeSheet('#sheetPick');
    const v = (e.state && e.state.view) || 'home';
    if (v === 'edit' && !editingId) return showView('profiles', false);
    if (v === 'results' && !results.length) return showView('home', false);
    showView(v, false);
    if (v === 'home') renderHome();
    if (v === 'profiles') renderProfiles();
  });
  function goBack() { if (history.state && history.state.view) history.back(); else { showView('home', false); renderHome(); } }

  function openSheet(sel) { $(sel).hidden = false; document.body.style.overflow = 'hidden'; }
  function closeSheet(sel) { $(sel).hidden = true; document.body.style.overflow = ''; }

  /* ---------- Inicio ---------- */
  function renderHome() {
    const p = active();
    const c = Invoice.calc(p);
    const blank = isBlank(p) && state.profiles.length === 1;
    $('#welcome').hidden = !blank;
    $('#summary').hidden = blank;
    $('#btnGenerate').hidden = blank;
    $('#btnEditCurrent').hidden = blank;
    $('#chipProfile').hidden = blank;
    $('#chipProfileName').textContent = p.nombrePerfil || 'Perfil';
    if (blank) return;
    $('#summary').innerHTML = `
      <dl class="who">
        <dt>Factura</dt><dd>${esc(p.emisor.nombre)}</dd>
        <dt>Cliente</dt><dd>${esc(p.cliente.nombre)}</dd>
      </dl>
      <div class="money">
        <div><div class="lbl">Total cada mes</div><div class="val">${Invoice.eur(c.total)}</div></div>
        <div class="det">Base ${Invoice.eur(c.base)}<br>+ IVA ${Invoice.pct(c.ivaPct)}<br>− IRPF ${Invoice.pct(c.irpfPct)}</div>
      </div>`;
  }

  /* ---------- Elegir meses ---------- */
  const now = new Date();
  let genYear = now.getFullYear();
  let selected = new Set([now.getMonth() + 1]);
  let autoPick = true; // el mes actual viene marcado; al tocar otro, se sustituye

  function renderMonths() {
    $('#yearLabel').textContent = genYear;
    $('#monthGrid').innerHTML = MESES.map((m, i) => {
      const n = i + 1;
      return `<button type="button" class="month ${selected.has(n) ? 'on' : ''}" data-m="${n}" aria-pressed="${selected.has(n)}">
        ${m}<small>${String(n).padStart(4, '0')}/${genYear}</small></button>`;
    }).join('');
    const n = selected.size;
    $('#btnDoGenerate').disabled = n === 0;
    $('#btnDoGenerate').textContent = n === 0 ? 'Marca algún mes' : n === 1 ? 'Generar 1 factura' : `Generar ${n} facturas`;
    $('#btnToggleAll').textContent = n === 12 ? 'Desmarcar todos' : 'Marcar todos';
  }
  $('#monthGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.month');
    if (!b) return;
    const m = +b.dataset.m;
    if (autoPick && !selected.has(m)) selected = new Set([m]);
    else selected.has(m) ? selected.delete(m) : selected.add(m);
    autoPick = false;
    renderMonths();
  });
  $('#btnToggleAll').onclick = () => {
    selected = selected.size === 12 ? new Set() : new Set(MESES.map((_, i) => i + 1));
    autoPick = false;
    renderMonths();
  };
  $('#yearPrev').onclick = () => { genYear--; renderMonths(); };
  $('#yearNext').onclick = () => { genYear++; renderMonths(); };
  $('#btnGenerate').onclick = () => {
    genYear = now.getFullYear();
    selected = new Set([now.getMonth() + 1]);
    autoPick = true;
    renderMonths(); openSheet('#sheetGen');
  };
  $('#btnCancelGen').onclick = () => closeSheet('#sheetGen');
  $('#sheetGen').addEventListener('click', (e) => { if (e.target.id === 'sheetGen') closeSheet('#sheetGen'); });

  /* ---------- Generar ---------- */
  let results = [];
  function clearResults() {
    results.forEach((r) => r.url && URL.revokeObjectURL(r.url));
    results = [];
  }

  $('#btnDoGenerate').onclick = async () => {
    const btn = $('#btnDoGenerate');
    btn.disabled = true;
    btn.textContent = 'Generando…';
    await new Promise((r) => setTimeout(r, 30));
    try {
      clearResults();
      const p = JSON.parse(JSON.stringify(active()));
      const { jsPDF } = window.jspdf;
      [...selected].sort((a, b) => a - b).forEach((m) => {
        const doc = Invoice.build(jsPDF, p, genYear, m);
        const blob = doc.output('blob');
        const name = Invoice.fileName(genYear, m);
        results.push({
          year: genYear, month: m, name, blob,
          file: new File([blob], name, { type: 'application/pdf' }),
          url: URL.createObjectURL(blob),
          number: Invoice.invoiceNumber(genYear, m),
          total: Invoice.calc(p).total,
          profile: p
        });
      });
      closeSheet('#sheetGen');
      renderResults();
      showView('results');
    } catch (err) {
      console.error(err);
      toast('No se pudieron generar las facturas');
    } finally {
      renderMonths();
    }
  };

  const ICON = {
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>'
  };

  function renderResults() {
    const n = results.length;
    $('#resultsTitle').textContent = n === 1 ? 'Factura lista' : `${n} facturas listas`;
    $('#resultsSub').textContent = active().cliente.nombre ? 'Para ' + active().cliente.nombre : '';
    $('#bulkActions').hidden = n < 2;
    $('#invoiceList').innerHTML = results.map((r, i) => `
      <li class="card inv">
        <div class="inv-top">
          <div class="inv-ico">PDF</div>
          <div class="inv-main"><b>${MESES[r.month - 1]} ${r.year}</b><span>Nº ${r.number}</span><span>Fecha ${Invoice.invoiceDate(r.year, r.month)}</span></div>
          <div class="inv-total">${Invoice.eur(r.total)}</div>
          <button class="icon-btn inv-del" data-act="del" data-i="${i}" aria-label="Quitar esta factura"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button>
        </div>
        <div class="inv-actions">
          <button class="btn" data-act="view" data-i="${i}">${ICON.eye}Ver</button>
          <button class="btn" data-act="down" data-i="${i}">${ICON.down}Descargar</button>
          <button class="btn primary" data-act="send" data-i="${i}">${ICON.mail}Enviar</button>
        </div>
      </li>`).join('');
  }

  $('#invoiceList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const r = results[+b.dataset.i];
    if (b.dataset.act === 'view') openViewer(r);
    if (b.dataset.act === 'down') download([r]);
    if (b.dataset.act === 'send') send([r]);
    if (b.dataset.act === 'del') {
      URL.revokeObjectURL(r.url);
      results.splice(+b.dataset.i, 1);
      if (!results.length) { toast('Factura quitada'); return goBack(); }
      renderResults();
      toast(`${MESES[r.month - 1]} quitada`);
    }
  });
  $('#btnShareAll').onclick = () => send(results);
  $('#btnDownloadAll').onclick = () => download(results);
  $('#btnDone').onclick = () => goBack();

  /* ---------- Ver ---------- */
  let viewerItem = null;
  function openViewer(r) {
    viewerItem = r;
    $('#viewerTitle').textContent = `${MESES[r.month - 1]} ${r.year}`;
    const body = $('#viewerBody');
    body.innerHTML = '';
    const canvas = Invoice.preview(r.profile, r.year, r.month, Math.min(10, Math.max(5, (window.devicePixelRatio || 2) * 3.4)));
    const img = new Image();
    img.alt = 'Factura ' + r.number;
    img.src = canvas.toDataURL('image/png');
    body.appendChild(img);
    enableZoom(body, img);
    const open = document.createElement('button');
    open.className = 'btn ghost wide';
    open.style.cssText = 'margin:14px auto 0;max-width:820px;display:flex;color:#fff;border-color:#555';
    open.textContent = 'Abrir el PDF';
    open.onclick = () => window.open(r.url, '_blank');
    body.appendChild(open);
    $('#viewer').hidden = false;
  }
  /* Zoom solo en el visor: pellizcar con dos dedos o doble toque */
  function enableZoom(box, img) {
    let scale = 1, start = null, lastTap = 0;
    const apply = (ns, cx, cy) => {
      const r = box.getBoundingClientRect();
      const px = box.scrollLeft + (cx - r.left), py = box.scrollTop + (cy - r.top);
      const k = ns / scale;
      scale = ns;
      img.classList.toggle('zoomed', scale > 1);
      img.style.width = (scale * 100) + '%';
      box.scrollLeft = px * k - (cx - r.left);
      box.scrollTop = py * k - (cy - r.top);
    };
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
    box.ontouchstart = (e) => {
      if (e.touches.length === 2) { start = { d: dist(e.touches), s: scale }; e.preventDefault(); }
    };
    box.ontouchmove = (e) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      const [cx, cy] = mid(e.touches);
      apply(Math.min(4, Math.max(1, start.s * dist(e.touches) / start.d)), cx, cy);
    };
    box.ontouchend = (e) => {
      if (e.touches.length < 2) start = null;
      if (e.changedTouches.length !== 1 || e.touches.length) return;
      const t = Date.now(), p = e.changedTouches[0];
      if (t - lastTap < 300 && e.target === img) apply(scale > 1 ? 1 : 2.5, p.clientX, p.clientY);
      lastTap = t;
    };
  }
  function closeViewer() { $('#viewer').hidden = true; viewerItem = null; }
  $('#viewerClose').onclick = closeViewer;
  $('#viewerShare').onclick = () => viewerItem && send([viewerItem]);

  /* ---------- Descargar ---------- */
  function saveBlob(r) {
    const a = document.createElement('a');
    a.href = r.url;
    a.download = r.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  async function download(list) {
    // En iPhone/iPad la forma fiable de guardar es el menú Compartir → "Guardar en Archivos"
    if (isIOS && canShareFiles(list)) {
      try { await navigator.share({ files: list.map((r) => r.file) }); } catch (e) { /* cancelado */ }
      return;
    }
    for (let i = 0; i < list.length; i++) {
      saveBlob(list[i]);
      if (list.length > 1) await new Promise((r) => setTimeout(r, 450));
    }
    toast(list.length === 1 ? 'Factura descargada' : `${list.length} facturas descargadas`);
  }

  /* ---------- Enviar ---------- */
  function canShareFiles(list) {
    try { return !!(navigator.canShare && navigator.canShare({ files: list.map((r) => r.file) })); }
    catch (e) { return false; }
  }
  function mailText(list) {
    const p = list[0].profile;
    const meses = list.map((r) => `${MESES[r.month - 1]} ${r.year} (nº ${r.number})`);
    const subject = list.length === 1
      ? `Factura ${list[0].number} - Alquiler ${MESES[list[0].month - 1]} ${list[0].year}`
      : `Facturas alquiler ${meses.length} meses`;
    const body = `Hola,\n\nTe adjunto ${list.length === 1 ? 'la factura' : 'las facturas'} de: ${meses.join(', ')}.\n\nUn saludo,\n${p.emisor.nombre}`;
    return { subject, body };
  }
  async function send(list) {
    const { subject, body } = mailText(list);
    if (canShareFiles(list)) {
      try {
        await navigator.share({ files: list.map((r) => r.file), title: subject, text: body });
      } catch (e) {
        if (e && e.name !== 'AbortError') toast('No se pudo compartir');
      }
      return;
    }
    // Sin "compartir archivos": se descargan y se abre el correo para adjuntarlas
    for (const r of list) { saveBlob(r); await new Promise((res) => setTimeout(res, 350)); }
    const to = encodeURIComponent(list[0].profile.cliente.email || '');
    const note = '\n\n(Las facturas en PDF se han descargado: adjúntalas a este correo.)';
    location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + note)}`;
    toast('PDF descargado. Adjúntalo en el correo.');
  }

  /* ---------- Perfiles ---------- */
  function profileRow(p, withEdit) {
    const initials = (p.nombrePerfil || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    return `<li class="card prof ${p.id === state.activeId ? 'active' : ''}" data-id="${p.id}">
      <div class="avatar">${esc(initials)}</div>
      <div class="meta"><b>${esc(p.nombrePerfil)}</b><span>${esc(p.cliente.nombre || 'Sin cliente')} · ${Invoice.eur(Invoice.calc(p).total)}/mes</span></div>
      ${p.id === state.activeId ? '<span class="tag">En uso</span>' : ''}
      ${withEdit ? '<button class="icon-btn edit" data-edit="' + p.id + '" aria-label="Editar"><svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>' : ''}
    </li>`;
  }
  function renderProfiles() {
    $('#profileList').innerHTML = state.profiles.map((p) => profileRow(p, true)).join('');
  }
  $('#profileList').addEventListener('click', (e) => {
    const ed = e.target.closest('[data-edit]');
    if (ed) return openEdit(ed.dataset.edit);
    const li = e.target.closest('.prof');
    if (!li) return;
    state.activeId = li.dataset.id; save();
    renderProfiles(); renderHome();
    toast('Perfil seleccionado');
  });
  $('#btnProfiles').onclick = () => { renderProfiles(); showView('profiles'); };
  $('#btnNewProfile').onclick = () => {
    const p = emptyProfile();
    p.nombrePerfil = 'Nuevo perfil';
    // Se parte del emisor del perfil en uso, que suele ser el mismo
    p.emisor = { ...active().emisor };
    openEdit(null, p);
  };

  $('#chipProfile').onclick = () => {
    $('#pickList').innerHTML = state.profiles.map((p) => profileRow(p, false)).join('') +
      '<li><button class="btn ghost wide" id="btnManage">Gestionar perfiles</button></li>';
    openSheet('#sheetPick');
  };
  $('#pickList').addEventListener('click', (e) => {
    if (e.target.id === 'btnManage') { closeSheet('#sheetPick'); renderProfiles(); return showView('profiles'); }
    const li = e.target.closest('.prof');
    if (!li) return;
    state.activeId = li.dataset.id; save();
    closeSheet('#sheetPick'); renderHome();
  });
  $('#btnCancelPick').onclick = () => closeSheet('#sheetPick');
  $('#sheetPick').addEventListener('click', (e) => { if (e.target.id === 'sheetPick') closeSheet('#sheetPick'); });

  /* ---------- Editar perfil ---------- */
  let editingId = null;
  let draft = null;
  const form = $('#profileForm');
  const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, path, v) => {
    const ks = path.split('.');
    const last = ks.pop();
    ks.reduce((a, k) => (a[k] = a[k] || {}), o)[last] = v;
  };
  const NUMERIC = ['precio', 'unidades', 'iva', 'irpf', 'descuento'];
  const fmtField = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : v);

  function openEdit(id, newProfile) {
    editingId = id || null;
    draft = JSON.parse(JSON.stringify(newProfile || state.profiles.find((p) => p.id === id)));
    [...form.elements].forEach((el) => {
      if (!el.name) return;
      const v = getPath(draft, el.name);
      el.value = v == null ? '' : fmtField(v);
    });
    $('#btnDeleteProfile').hidden = !editingId || state.profiles.length < 2;
    TITLES.edit = editingId ? 'Editar perfil' : 'Nuevo perfil';
    renderPreviewTotals();
    showView('edit');
  }
  function readForm() {
    [...form.elements].forEach((el) => {
      if (!el.name) return;
      let v = el.value.trim();
      if (NUMERIC.includes(el.name)) v = Invoice.num(v);
      setPath(draft, el.name, v);
    });
    return draft;
  }
  function renderPreviewTotals() {
    const p = readForm();
    const c = Invoice.calc(p);
    const y = now.getFullYear(), m = now.getMonth() + 1;
    $('#previewTotals').innerHTML = `
      <span class="k">Base imponible</span><span class="v">${Invoice.eur(c.base)}</span>
      <span class="k">+ IVA ${Invoice.pct(c.ivaPct)}</span><span class="v">${Invoice.eur(c.iva)}</span>
      <span class="k">− IRPF ${Invoice.pct(c.irpfPct)}</span><span class="v">${Invoice.eur(c.irpf)}</span>
      <span class="k big">Total factura</span><span class="v big">${Invoice.eur(c.total)}</span>
      <span class="ex">Ejemplo: «${esc(Invoice.concept(p.concepto, y, m))}»</span>`;
  }
  form.addEventListener('input', renderPreviewTotals);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = readForm();
    if (!p.nombrePerfil) p.nombrePerfil = p.cliente.nombre || 'Perfil';
    const i = state.profiles.findIndex((x) => x.id === p.id);
    if (i >= 0) state.profiles[i] = p; else state.profiles.push(p);
    state.activeId = p.id;
    save();
    editingId = null;
    toast('Guardado');
    goBack();
    renderProfiles(); renderHome();
  });
  $('#btnDeleteProfile').onclick = () => {
    if (!editingId || state.profiles.length < 2) return;
    const p = state.profiles.find((x) => x.id === editingId);
    if (!confirm(`¿Borrar el perfil «${p.nombrePerfil}»? No se puede deshacer.`)) return;
    state.profiles = state.profiles.filter((x) => x.id !== editingId);
    if (state.activeId === editingId) state.activeId = state.profiles[0].id;
    save();
    editingId = null;
    toast('Perfil borrado');
    goBack();
    renderProfiles(); renderHome();
  };
  $('#btnEditCurrent').onclick = () => openEdit(active().id);
  $('#btnFillManual').onclick = () => openEdit(active().id);
  $('#btnBack').onclick = goBack;

  /* ---------- Copia de seguridad ---------- */
  $('#btnExport').onclick = async () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const name = `factura-te-copia-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { /* cancelado */ }
      return;
    }
    const url = URL.createObjectURL(blob);
    saveBlob({ url, name });
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  $('#fileImport').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!s || !Array.isArray(s.profiles) || !s.profiles.length) throw new Error('formato');
      const replacing = !(state.profiles.length === 1 && isBlank(state.profiles[0]));
      if (replacing && !confirm(`Se cargarán ${s.profiles.length} perfil(es) y se sustituirán los actuales. ¿Continuar?`)) return;
      state = { profiles: s.profiles, activeId: s.activeId || s.profiles[0].id };
      save(); renderProfiles(); renderHome();
      toast('Copia restaurada');
    } catch (err) {
      toast('Ese archivo no es una copia válida');
    }
  };

  /* ---------- Sin zoom (iOS ignora user-scalable) ---------- */
  ['gesturestart', 'gesturechange'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => {
    const t = Date.now();
    if (t - lastTouch < 300 && !e.target.closest('input, textarea')) e.preventDefault();
    lastTouch = t;
  }, { passive: false });

  /* ---------- Arranque ---------- */
  history.replaceState({ view: 'home' }, '');
  renderHome();
  showView('home', false);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
