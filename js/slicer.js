'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const MAX_TRIS = 50000;
  const MAX_EDGES = 200000;

  function parseStlBinary(buf) {
    const dv = new DataView(buf);
    const triCount = dv.getUint32(80, true);
    let off = 84;
    const tris = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let vol = 0;
    for (let i = 0; i < triCount; i++) {
      off += 12; // normal
      const v = [];
      for (let j = 0; j < 3; j++) {
        const x = dv.getFloat32(off, true); off += 4;
        const y = dv.getFloat32(off, true); off += 4;
        const z = dv.getFloat32(off, true); off += 4;
        v.push([x, y, z]);
        minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z);
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
      }
      // signed volume contribution
      const a = v[0], b = v[1], c = v[2];
      vol += (a[0] * (b[1] * c[2] - c[1] * b[2])
            - a[1] * (b[0] * c[2] - c[0] * b[2])
            + a[2] * (b[0] * c[1] - c[0] * b[1])) / 6;
      off += 2; // attribute
      tris.push(v);
    }
    return { triCount, bbox: { minX, minY, minZ, maxX, maxY, maxZ }, volume: Math.abs(vol), tris };
  }

  function parseStlAscii(text) {
    const verts = [];
    const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g;
    let m, i = 0, tri = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const tris = [];
    let cur = [];
    const lines = text.split(/\n/);
    let triCount = 0;
    for (const ln of lines) {
      const mm = ln.match(/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/);
      if (mm) {
        const x = parseFloat(mm[1]), y = parseFloat(mm[2]), z = parseFloat(mm[3]);
        cur.push([x, y, z]);
        minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z);
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
        if (cur.length === 3) { tris.push(cur); cur = []; triCount++; }
      }
    }
    return { triCount, bbox: { minX, minY, minZ, maxX, maxY, maxZ }, volume: 0, tris };
  }

  function parseStl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const buf = reader.result;
        const head = new Uint8Array(buf, 0, 5);
        const isAscii = String.fromCharCode.apply(null, head) === 'solid';
        // verify ascii by checking for 'facet'
        let ascii = isAscii;
        try {
          const txt = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 256)));
          if (!/facet\s+normal/i.test(txt)) ascii = false;
        } catch (e) {}
        let res;
        if (ascii) res = parseStlAscii(new TextDecoder().decode(buf));
        else res = parseStlBinary(buf);
        resolve(res);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function parseObj(text) {
    const verts = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let triCount = 0;
    for (const ln of text.split(/\n/)) {
      const m = ln.match(/^v\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/);
      if (m) {
        const x = parseFloat(m[1]), y = parseFloat(m[2]), z = parseFloat(m[3]);
        verts.push([x, y, z]);
        minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z);
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
      }
      if (/^f\s/.test(ln.trim())) triCount++;
    }
    return { triCount, bbox: { minX, minY, minZ, maxX, maxY, maxZ }, volume: 0, vertexCount: verts.length };
  }

  let currentFile = null;
  let currentInfo = null;

  function renderPanel() {
    const host = document.getElementById('slicerPanel');
    if (!host) return;
    host.innerHTML = `
      <div style="font-size:12px;color:#52606D;margin-bottom:8px;">3B Dilimleyici (STL/OBJ/3MF)</div>
      <input type="file" id="slicerFile" accept=".stl,.obj,.3mf" style="font-size:12px;">
      <div id="slicerInfo" style="margin-top:8px;font-size:12px;color:#1F2933;"></div>
      <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" id="slicerExportStl" style="padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">STL indir</button>
        <button type="button" id="slicerExportGcode" style="padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">G-code indir</button>
        <button type="button" id="slicerExportGlb" style="padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">GLB indir</button>
        <button type="button" id="slicerExportDxf" style="padding:6px 10px;border:1px solid #E4E7EB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">DXF indir</button>
      </div>
      <div style="margin-top:8px;">
        <label style="font-size:11px;color:#52606D;">Katman yüksekliği (mm)</label>
        <input type="number" id="slicerLayerH" value="0.2" step="0.05" style="width:80px;padding:4px;border:1px solid #E4E7EB;border-radius:4px;font-size:12px;">
        <label style="font-size:11px;color:#52606D;margin-left:8px;">Dolgu %</label>
        <input type="number" id="slicerInfill" value="20" style="width:60px;padding:4px;border:1px solid #E4E7EB;border-radius:4px;font-size:12px;">
      </div>
      <div id="slicerLayers" style="margin-top:8px;font-size:11px;color:#52606D;"></div>
    `;
    const input = document.getElementById('slicerFile');
    input.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      currentFile = file;
      const info = document.getElementById('slicerInfo');
      info.textContent = 'Analiz ediliyor...';
      const ext = file.name.split('.').pop().toLowerCase();
      try {
        let res;
        if (ext === 'stl') res = await parseStl(file);
        else if (ext === 'obj') {
          const text = await file.text();
          res = parseObj(text);
        } else if (ext === '3mf') {
          info.textContent = '3MF: temel destek; STL/OBJ önerilir.';
          res = null;
        } else {
          info.textContent = 'Desteklenmeyen format.';
          return;
        }
        if (!res) return;
        currentInfo = res;
        const b = res.bbox;
        const w = (b.maxX - b.minX).toFixed(1);
        const d = (b.maxY - b.minY).toFixed(1);
        const h = (b.maxZ - b.minZ).toFixed(1);
        const plate = 220; // default bed mm
        const fits = (b.maxX - b.minX) <= plate && (b.maxY - b.minY) <= plate;
        info.innerHTML = `Üçgen: ${res.triCount.toLocaleString('tr-TR')}<br>` +
          `Boyut: ${w} × ${d} × ${h} mm<br>` +
          `Hacim: ${res.volume ? res.volume.toFixed(0) + ' mm³' : '—'}<br>` +
          `Yatak (${plate}mm): ${fits ? '<span style="color:#2FA84F;">Sığıyor</span>' : '<span style="color:#D64545;">Sığmıyor — ölçek önerilir</span>'}`;
        const layerH = parseFloat(document.getElementById('slicerLayerH').value) || 0.2;
        const layers = Math.ceil((b.maxZ - b.minZ) / layerH);
        document.getElementById('slicerLayers').textContent = `Tahmini katman: ${layers} (katman ${layerH} mm)`;
      } catch (err) {
        info.textContent = 'Hata: ' + err.message;
      }
    });

    document.getElementById('slicerExportStl').onclick = () => {
      if (!currentFile) { alert('Önce dosya seçin.'); return; }
      const url = URL.createObjectURL(currentFile);
      const a = document.createElement('a');
      a.href = url; a.download = currentFile.name; a.click();
      URL.revokeObjectURL(url);
    };
    document.getElementById('slicerExportGcode').onclick = async () => {
      if (!currentFile) { alert('Önce dosya seçin.'); return; }
      await loadPolyslice();
      const ext = currentFile.name.split('.').pop().toLowerCase();
      const url = URL.createObjectURL(currentFile);
      try {
        let mesh = null;
        const L = window.PolysliceLoader || (window.Polyslice && window.Polyslice.Loader);
        if (L) {
          if (ext === 'stl' && L.loadSTL) mesh = await L.loadSTL(url);
          else if (ext === 'obj' && L.loadOBJ) mesh = await L.loadOBJ(url);
          else if (ext === '3mf' && L.load3MF) mesh = await L.load3MF(url);
          else if (L.load) mesh = await L.load(url);
        }
        if (mesh && window.Polyslice) {
          const slicer = new window.Polyslice({
            layerHeight: parseFloat(document.getElementById('slicerLayerH').value) || 0.2,
            infillDensity: parseFloat(document.getElementById('slicerInfill').value) || 20
          });
          const gcode = slicer.slice(Array.isArray(mesh) ? mesh[0] : mesh);
          const blob = new Blob([gcode], { type: 'text/plain' });
          const u = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = u; a.download = currentFile.name.replace(/\.[^.]+$/, '.gcode'); a.click();
          URL.revokeObjectURL(u);
          URL.revokeObjectURL(url);
          return;
        }
      } catch (e) { console.warn('Polyslice slice failed', e); }
      URL.revokeObjectURL(url);
      // Fallback stub G-code (çevrimdışı)
      const layerH = parseFloat(document.getElementById('slicerLayerH').value) || 0.2;
      const layers = currentInfo ? Math.ceil((currentInfo.bbox.maxZ - currentInfo.bbox.minZ) / layerH) : 0;
      const stub = '; KRAX 3D slicer (Polyslice bulunamadı veya çevrimdışı)\n; Dosya: ' + currentFile.name + '\n; Katman yüksekliği: ' + layerH + ' mm\n; Tahmini katman: ' + layers + '\nG28\nG1 Z0.2 F3000\n; katmanlar buraya\nM104 S0\nM140 S0\nM84\n';
      const blob = new Blob([stub], { type: 'text/plain' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u; a.download = currentFile.name.replace(/\.[^.]+$/, '.gcode'); a.click();
      URL.revokeObjectURL(u);
    };
    document.getElementById('slicerExportGlb').onclick = async () => {
      if (!currentFile) { alert('Önce dosya seçin.'); return; }
      await loadPolyslice();
      const ext = currentFile.name.split('.').pop().toLowerCase();
      const url = URL.createObjectURL(currentFile);
      try {
        const L = window.PolysliceLoader || (window.Polyslice && window.Polyslice.Loader);
        let mesh = null;
        if (L) {
          if (ext === 'stl' && L.loadSTL) mesh = await L.loadSTL(url);
          else if (ext === 'obj' && L.loadOBJ) mesh = await L.loadOBJ(url);
          else if (L.load) mesh = await L.load(url);
        }
        const m = Array.isArray(mesh) ? mesh[0] : mesh;
        if (m && window.THREE && window.THREE.GLTFExporter) {
          const exporter = new window.THREE.GLTFExporter();
          exporter.parse(m, (result) => {
            let blob;
            if (result instanceof ArrayBuffer) {
              blob = new Blob([result], { type: 'model/gltf-binary' });
            } else {
              blob = new Blob([JSON.stringify(result)], { type: 'application/json' });
            }
            const u = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = u; a.download = currentFile.name.replace(/\.[^.]+$/, '.glb'); a.click();
            URL.revokeObjectURL(u);
          }, (err) => { console.warn('GLTF export error', err); }, { binary: true });
          URL.revokeObjectURL(url);
          return;
        }
      } catch (e) { console.warn('GLB export failed', e); }
      URL.revokeObjectURL(url);
      alert('GLB dışa aktarma için three.js GLTFExporter gerekli (yüklenemedi).');
    };
    document.getElementById('slicerExportDxf').onclick = async () => {
      if (!currentFile || !currentInfo) { alert('Önce dosya seçin.'); return; }
      const tris = currentInfo.tris;
      const lines = [];
      lines.push('0','SECTION','2','HEADER','0','ENDSEC');
      lines.push('0','SECTION','2','ENTITIES');
      if (tris && tris.length && tris.length <= MAX_TRIS) {
        const seen = new Set();
        let truncated = false;
        outer: for (const t of tris) {
          for (let i = 0; i < 3; i++) {
            const a = t[i], b = t[(i + 1) % 3];
            const ax = a[0].toFixed(4), ay = a[1].toFixed(4);
            const bx = b[0].toFixed(4), by = b[1].toFixed(4);
            const key = (ax < bx || (ax === bx && ay <= by)) ? (ax + ',' + ay + '|' + bx + ',' + by) : (bx + ',' + by + '|' + ax + ',' + ay);
            if (seen.has(key)) continue;
            if (seen.size >= MAX_EDGES) { truncated = true; break outer; }
            seen.add(key);
            lines.push('0','LINE','8','0');
            lines.push('10', a[0].toFixed(4), '20', a[1].toFixed(4));
            lines.push('11', b[0].toFixed(4), '21', b[1].toFixed(4));
          }
        }
        if (truncated) {
          console.warn('DXF export truncated at', MAX_EDGES, 'edges');
        }
      } else {
        if (tris && tris.length > MAX_TRIS) {
          alert('STL çok büyük (' + tris.length.toLocaleString('tr-TR') + ' üçgen). DXF yalnızca sınırlayıcı kutu olarak dışa aktarılıyor.');
        }
        const b = currentInfo.bbox;
        const x1 = b.minX.toFixed(3), y1 = b.minY.toFixed(3);
        const x2 = b.maxX.toFixed(3), y2 = b.maxY.toFixed(3);
        lines.push('0','LWPOLYLINE','8','0','90','4','70','1');
        lines.push('10', x1, '20', y1, '10', x2, '20', y1, '10', x2, '20', y2, '10', x1, '20', y2);
      }
      lines.push('0','ENDSEC','0','EOF');
      const blob = new Blob([lines.join('\n')], { type: 'application/dxf' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u; a.download = currentFile.name.replace(/\.[^.]+$/, '.dxf'); a.click();
      URL.revokeObjectURL(u);
    };
  }

  function inject() {
    const host = document.getElementById('tab-uretim');
    if (!host || document.getElementById('slicerPanel')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = '<div class="card-title"><span class="step-num">Dilim</span> 3B Dilimleyici</div><div id="slicerPanel"></div>';
    host.insertBefore(card, host.firstChild);
    renderPanel();
  }

  // Load Polyslice + three.js + loaders lazily
  async function loadPolyslice() {
    if (window.Polyslice && window.THREE && window.THREE.STLLoader) return;
    try {
      if (!window.THREE) {
        const mod = await import('./three.module.js');
        window.THREE = Object.assign({}, mod);
      }
      const THREE = window.THREE;
      // attach loaders via ESM import (CDN)
      async function attachLoader(name, cdnPath) {
        if (THREE[name]) return;
        try {
          const m = await import(cdnPath);
          THREE[name] = m[name] || m.default;
        } catch (e) {}
      }
      await attachLoader('STLLoader', './STLLoader.js');
      await attachLoader('OBJLoader', './OBJLoader.js');
      await attachLoader('GLTFExporter', './GLTFExporter.js');
      if (!window.Polyslice) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = './js/polyslice.js';
          s.onload = resolve; s.onerror = () => {
            const s2 = document.createElement('script');
            s2.src = 'https://unpkg.com/@jgphilpott/polyslice/dist/index.browser.min.js';
            s2.onload = resolve; s2.onerror = reject; document.head.appendChild(s2);
          };
          document.head.appendChild(s);
        });
      }
      if (!window.PolysliceLoader && window.Polyslice && window.Polyslice.Loader) {
        window.PolysliceLoader = window.Polyslice.Loader;
      }
    } catch (e) { console.warn('Polyslice load failed', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { inject(); loadPolyslice(); }, 600); });
  } else {
    setTimeout(() => { inject(); loadPolyslice(); }, 600);
  }
})();
