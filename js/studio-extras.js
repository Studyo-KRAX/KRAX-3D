'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const HISTORY_KEY = 'krax_history_v1';
  const MAX_HIST = 50;
  let history = [];
  let histIdx = -1;
  let autoSaveTimer = null;

  function toast(msg) {
    let t = $('kraxToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'kraxToast';
      t.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#1F2933;color:#fff;padding:8px 14px;border-radius:6px;font-size:12px;z-index:9999;opacity:0;transition:opacity .2s;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t._h);
    t._h = setTimeout(() => { t.style.opacity = '0'; }, 1800);
  }

  // --- Auto-save (debounce 2s) ---
  function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      try {
        if (typeof persistState === 'function') persistState();
        toast('Otomatik kaydedildi');
      } catch (e) {}
    }, 2000);
  }
  document.addEventListener('input', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
      scheduleAutoSave();
    }
  }, true);

  // --- Undo/Redo (50 steps) ---
  function snapshot() {
    try {
      if (typeof appState === 'undefined') return null;
      return JSON.stringify(appState);
    } catch (e) { return null; }
  }
  function pushHistory() {
    const s = snapshot();
    if (!s) return;
    if (histIdx >= 0 && history[histIdx] === s) return;
    history = history.slice(0, histIdx + 1);
    history.push(s);
    if (history.length > MAX_HIST) history.shift();
    histIdx = history.length - 1;
  }
  function applySnapshotStr(s) {
    try {
      const p = JSON.parse(s);
      Object.assign(appState, p);
      if (typeof onDesignChanged === 'function') onDesignChanged();
      toast('Geri yüklendi');
    } catch (e) {}
  }
  function undo() {
    if (histIdx <= 0) { toast('Geri alınacak adım yok'); return; }
    histIdx--;
    applySnapshotStr(history[histIdx]);
  }
  function redo() {
    if (histIdx >= history.length - 1) { toast('Yinelenecek adım yok'); return; }
    histIdx++;
    applySnapshotStr(history[histIdx]);
  }
  // seed
  setTimeout(() => pushHistory(), 1500);
  document.addEventListener('change', () => setTimeout(pushHistory, 300), true);

  // --- Error boundary for preview/3D viewport ---
  function wrapErrorBoundary() {
    const targets = ['preview', 'cadCanvas', 'stage', 'orcaViewport'];
    targets.forEach(id => {
      const el = $(id);
      if (!el || el.dataset.bound) return;
      el.dataset.bound = '1';
    });
  }
  window.addEventListener('error', (ev) => {
    console.error('KRAX error:', ev.error || ev.message);
    toast('Bir hata oluştu — yeniden deneyin');
  });

  // --- Command palette (Ctrl/Cmd+K) ---
  function openPalette() {
    let m = $('kraxPalette');
    if (!m) {
      m = document.createElement('div');
      m.id = 'kraxPalette';
      m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:flex-start;justify-content:center;padding-top:80px;z-index:10000;';
      m.innerHTML = '<div style="background:#fff;border-radius:8px;width:90%;max-width:480px;box-shadow:0 8px 30px rgba(0,0,0,.2);overflow:hidden;">' +
        '<input id="kraxPalInput" placeholder="Komut ara..." style="width:100%;padding:12px 14px;border:none;border-bottom:1px solid #E4E7EB;font-size:14px;outline:none;">' +
        '<div id="kraxPalList" style="max-height:320px;overflow:auto;"></div></div>';
      document.body.appendChild(m);
      const input = $('kraxPalInput');
      const list = $('kraxPalList');
      const cmds = [
        { label: 'Dışa aktar: STL', action: () => { if (typeof exportHollowStl === 'function') exportHollowStl(); } },
        { label: 'Dışa aktar: PNG ekran görüntüsü', action: () => toast('PNG dışa aktarma yakında') },
        { label: 'Tema değiştir', action: () => { if (typeof toggleTheme === 'function') toggleTheme(); } },
        { label: 'Maliyet paneli', action: () => { if (typeof switchTab === 'function') switchTab('tab-maliyet'); } },
        { label: 'Geri al (Undo)', action: undo },
        { label: 'Yinele (Redo)', action: redo },
        { label: 'BOM CSV indir', action: exportBomCsv }
      ];
      function render(q) {
        const f = cmds.filter(c => c.label.toLowerCase().includes((q || '').toLowerCase()));
        list.innerHTML = f.map((c, i) => `<div data-i="${i}" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid #f0f0f0;font-size:13px;">${c.label}</div>`).join('');
        list.querySelectorAll('div').forEach((el, i) => {
          el.onclick = () => { f[i].action(); m.style.display = 'none'; };
        });
      }
      input.addEventListener('input', () => render(input.value));
      m.addEventListener('click', (e) => { if (e.target === m) m.style.display = 'none'; });
      render('');
      input.focus();
    } else {
      m.style.display = 'flex';
      $('kraxPalInput').value = '';
      $('kraxPalInput').dispatchEvent(new Event('input'));
      $('kraxPalInput').focus();
    }
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
      e.preventDefault();
      redo();
    }
    if (e.key === 'Delete') {
      // placeholder: silme aksiyonu uygulama-spesifik
    }
    if (e.key.toLowerCase() === 'g') {
      const c = $('cadCanvas') || $('preview');
      if (c) c.dataset.grid = c.dataset.grid === '0' ? '1' : '0';
    }
    if (e.key === 'F' || e.key === 'f') {
      // focus viewport
      const c = $('cadCanvas') || $('preview');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  // --- BOM panel + CSV export ---
  async function loadMaterials() {
    try {
      const res = await fetch('config/materials.json');
      if (!res.ok) throw new Error('materials.json yüklenemedi');
      return await res.json();
    } catch (e) {
      console.warn(e);
      return null;
    }
  }
  async function renderBom() {
    const panel = $('bomPanel');
    if (!panel) return;
    const lib = await loadMaterials();
    if (!lib) { panel.innerHTML = '<div style="color:#52606D;font-size:12px;">Malzeme kütüphanesi yüklenemedi.</div>'; return; }
    let html = '<div style="font-size:12px;color:#52606D;margin-bottom:6px;">BOM — Malzeme Listesi</div>';
    (lib.filaments || []).forEach(f => { html += `<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;"><span>${f.name}</span><span>${f.pricePerKg} ₺/kg</span></div>`; });
    html += '<div style="margin-top:8px;font-size:12px;color:#52606D;">Hızlı donanım</div>';
    (lib.fasteners || []).forEach(f => { html += `<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;"><span>${f.name}</span><span>${f.unitPrice} ₺/adet</span></div>`; });
    html += '<div style="margin-top:8px;font-size:12px;color:#52606D;">Tedarikçiler</div>';
    (lib.suppliers || []).forEach(s => { html += `<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;"><span>${s.name}</span><span>${s.leadDays} gün</span></div>`; });
    html += '<button type="button" id="bomCsvBtn" style="margin-top:8px;padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">CSV indir</button>';
    panel.innerHTML = html;
    const btn = $('bomCsvBtn');
    if (btn) btn.onclick = exportBomCsv;
  }
  function exportBomCsv() {
    loadMaterials().then(lib => {
      if (!lib) { toast('Malzeme listesi yok'); return; }
      const rows = [['Grup', 'Ad', 'Birim Fiyat']];
      (lib.filaments || []).forEach(f => rows.push(['Filament', f.name, f.pricePerKg + ' TL/kg']));
      (lib.ledStrips || []).forEach(f => rows.push(['LED Şerit', f.id, f.pricePerM + ' TL/m']));
      (lib.fasteners || []).forEach(f => rows.push(['Donanım', f.name, f.unitPrice + ' TL/adet']));
      (lib.plates || []).forEach(f => rows.push(['Plaka', f.name, f.pricePerM2 + ' TL/m²']));
      const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'bom.csv'; a.click();
      URL.revokeObjectURL(url);
      toast('BOM CSV indirildi');
    });
  }

  // --- Error boundary wrapper (retry) ---
  function installErrorBoundary() {
    const canvas = $('cadCanvas') || $('preview');
    if (!canvas || canvas.dataset.eb) return;
    canvas.dataset.eb = '1';
    const parent = canvas.parentElement;
    if (!parent) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Yeniden dene';
    btn.style.cssText = 'display:none;position:absolute;top:8px;right:8px;padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;z-index:5;';
    btn.onclick = () => { btn.style.display = 'none'; try { if (typeof onDesignChanged === 'function') onDesignChanged(); } catch (e) {} };
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    parent.appendChild(btn);
    window.addEventListener('error', () => { btn.style.display = 'block'; });
  }

  // --- Inject BOM panel into maliyet tab if possible ---
  function injectBomPanel() {
    const tab = $('tab-maliyet');
    if (!tab || $('bomPanel')) return;
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = '<div class="card-title"><span class="step-num">BOM</span> Malzeme & Donanım Listesi</div><div id="bomPanel"></div>';
    tab.appendChild(div);
    renderBom();
  }

  function init() {
    wrapErrorBoundary();
    installErrorBoundary();
    injectBomPanel();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 500));
  } else {
    setTimeout(init, 500);
  }
})();
