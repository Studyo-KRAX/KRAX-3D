/* KRAX 3D Studio — v103: AR / kamera cephe önizleme
   Arka kamera görüntüsü ya da galeri fotoğrafı üzerine, şeffaf sahnede
   1:1 kutu harf modelini yerleştirir. Tek dosya, three.js dışında bağımlılık yok. */
import * as THREE from 'three';

const FOV = 40;

function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}
function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    const hit = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}
function innerPoint(ring) {
  const sign = ringArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    if (L < 1e-9) continue;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const eps = Math.min(0.5, L * 0.25);
    const px = mx - (dy / L) * sign * eps, py = my + (dx / L) * sign * eps;
    if (pointInRing(px, py, ring)) return [px, py];
  }
  let cx = 0, cy = 0;
  ring.forEach(p => { cx += p[0]; cy += p[1]; });
  return [cx / ring.length, cy / ring.length];
}

/* Halkaları dış gövde + iç boşluk (hole) olarak THREE.Shape'lere çevirir */
function buildShapes(rings) {
  if (!rings || !rings.length) return [];
  const info = rings.map(r => {
    const probe = innerPoint(r);
    const depth = rings.filter(o => o !== r && pointInRing(probe[0], probe[1], o)).length;
    return { r, depth, area: Math.abs(ringArea(r)), probe };
  });
  const outers = info.filter(i => i.depth % 2 === 0);
  const holes = info.filter(i => i.depth % 2 === 1);
  const shapes = outers.map(o => ({
    outer: o,
    shape: new THREE.Shape(o.r.map(p => new THREE.Vector2(p[0], p[1])))
  }));
  holes.forEach(h => {
    let best = null;
    shapes.forEach(s => {
      if (!pointInRing(h.probe[0], h.probe[1], s.outer.r)) return;
      if (!best || s.outer.area < best.outer.area) best = s;
    });
    if (best) best.shape.holes.push(new THREE.Path(h.r.map(p => new THREE.Vector2(p[0], p[1]))));
  });
  return shapes.map(s => s.shape);
}

function coverDraw(g, media, w, h) {
  const mw = media.videoWidth || media.naturalWidth || media.width;
  const mh = media.videoHeight || media.naturalHeight || media.height;
  if (!mw || !mh) return;
  const s = Math.max(w / mw, h / mh);
  const dw = mw * s, dh = mh * s;
  g.drawImage(media, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export async function kxOpenAr(opts) {
  opts = opts || {};
  const rings = opts.rings || [];
  if (!rings.length) throw new Error('Harf hattı yok');

  const host = document.createElement('div');
  host.setAttribute('data-krax-ar', '1');
  host.style.cssText = 'position:fixed;inset:0;z-index:9500;background:#05070b;overflow:hidden;touch-action:none;font-family:Inter,-apple-system,sans-serif;color:#f1f5f9;';
  host.innerHTML = `
    <video playsinline autoplay muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;background:#05070b;"></video>
    <img alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;">
    <canvas style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;"></canvas>
    <div style="position:absolute;top:0;left:0;right:0;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px;display:flex;align-items:center;gap:8px;background:linear-gradient(180deg,rgba(5,7,11,.86),rgba(5,7,11,0));pointer-events:none;">
      <div style="flex:1;min-width:0;pointer-events:none;">
        <div style="font-size:13px;font-weight:900;letter-spacing:.3px;color:#00e5ff;">AR CEPHE ÖNİZLEME</div>
        <div class="kxar-sub" style="font-size:11px;color:#c7d2e0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
      </div>
      <button type="button" class="kxar-close" style="pointer-events:auto;background:rgba(19,25,36,.92);border:1px solid #28354a;color:#f1f5f9;border-radius:10px;padding:8px 12px;font-size:12px;font-weight:800;">Kapat</button>
    </div>
    <div class="kxar-msg" style="position:absolute;left:12px;right:12px;top:calc(74px + env(safe-area-inset-top,0px));padding:8px 10px;border-radius:10px;background:rgba(19,25,36,.92);border:1px solid #28354a;font-size:11.5px;color:#c7d2e0;display:none;"></div>
    <div style="position:absolute;left:0;right:0;bottom:0;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px;background:linear-gradient(0deg,rgba(5,7,11,.92),rgba(5,7,11,0));">
      <div style="display:flex;gap:6px;">
        <button type="button" class="kxar-cam" style="flex:1;background:rgba(19,25,36,.94);border:1px solid #28354a;color:#f1f5f9;border-radius:10px;padding:9px 6px;font-size:11.5px;font-weight:800;">Kamera</button>
        <button type="button" class="kxar-gal" style="flex:1;background:rgba(19,25,36,.94);border:1px solid #28354a;color:#f1f5f9;border-radius:10px;padding:9px 6px;font-size:11.5px;font-weight:800;">Galeri</button>
        <button type="button" class="kxar-rot" style="flex:1;background:rgba(19,25,36,.94);border:1px solid #28354a;color:#f1f5f9;border-radius:10px;padding:9px 6px;font-size:11.5px;font-weight:800;">Döndür 15°</button>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="kxar-reset" style="flex:1;background:rgba(19,25,36,.94);border:1px solid #28354a;color:#f1f5f9;border-radius:10px;padding:9px 6px;font-size:11.5px;font-weight:800;">Yeniden Sığdır</button>
        <button type="button" class="kxar-shot" style="flex:1.4;background:linear-gradient(135deg,#00e5ff,#0099ff);border:none;color:#04121a;border-radius:10px;padding:9px 6px;font-size:12px;font-weight:900;">Görseli Kaydet & Gönder</button>
      </div>
      <div style="font-size:10.5px;color:#9fb0c6;text-align:center;">Tek parmak: taşı · İki parmak: büyüt, döndür</div>
    </div>
    <input type="file" accept="image/*" style="display:none;">`;
  document.body.appendChild(host);

  const video = host.querySelector('video');
  const photo = host.querySelector('img');
  const canvas = host.querySelector('canvas');
  const msg = host.querySelector('.kxar-msg');
  const sub = host.querySelector('.kxar-sub');
  const fileInput = host.querySelector('input[type=file]');
  const shotBtn = host.querySelector('.kxar-shot');
  if (sub) sub.textContent = opts.title || '';

  let mode = 'init';
  let stream = null;
  const say = (t, ms) => {
    if (!msg) return;
    msg.textContent = t;
    msg.style.display = 'block';
    clearTimeout(say._t);
    if (ms !== 0) say._t = setTimeout(() => { msg.style.display = 'none'; }, ms || 4200);
  };

  /* ---- three.js: şeffaf sahne ---- */
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearAlpha(0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 40000);
  camera.position.set(0, 0, 1000);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x223044, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(-0.4, 0.7, 1);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fd8ff, 0.5);
  rim.position.set(0.8, -0.3, 0.6);
  scene.add(rim);

  const group = new THREE.Group();
  scene.add(group);

  const faceColor = opts.faceColor || '#f8fafc';
  const bodyColor = opts.bodyColor || '#1e293b';
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(faceColor),
    emissive: new THREE.Color(opts.ledColor || faceColor),
    emissiveIntensity: 0.5,
    roughness: 0.45,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bodyColor),
    roughness: 0.62,
    metalness: 0.12,
    side: THREE.DoubleSide
  });

  let box = null;
  try {
    const shapes = buildShapes(rings);
    const depth = Math.max(4, opts.depthMm || 60);
    shapes.forEach(shape => {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments: 4,
        steps: 1
      });
      geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
      group.add(mesh);
    });
    const bb = new THREE.Box3().setFromObject(group);
    const center = bb.getCenter(new THREE.Vector3());
    group.children.forEach(m => m.position.sub(center));
    box = new THREE.Box3().setFromObject(group);
  } catch (e) {
    box = null;
  }
  if (!box || !isFinite(box.max.x)) {
    host.remove();
    throw new Error('3B geometri üretilemedi');
  }

  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 100;

  /* Genişlik ve yükseklik ekran oranına göre sığsın */
  function fitDistance() {
    const t = Math.tan((FOV / 2) * Math.PI / 180);
    const aspect = camera.aspect || 1;
    const byH = (size.y / 2) / t;
    const byW = (size.x / 2) / (t * Math.max(0.2, aspect));
    return Math.max(byH, byW) * 1.16 + size.z;
  }

  function resize() {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  function fitModel() {
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    group.scale.setScalar(1);
    camera.position.set(0, 0, fitDistance());
    camera.lookAt(0, 0, 0);
    needsRender = true;
  }

  let needsRender = true;
  const raf = () => {
    if (needsRender) {
      needsRender = false;
      renderer.render(scene, camera);
    }
    loop = requestAnimationFrame(raf);
  };
  let loop = 0;

  function worldPerPixel() {
    const h = host.clientHeight || 1;
    return (2 * Math.tan((FOV / 2) * Math.PI / 180) * camera.position.z) / h;
  }

  /* ---- dokunmatik: taşı, büyüt, döndür ---- */
  const pts = new Map();
  canvas.addEventListener('pointerdown', e => {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const endPtr = e => { pts.delete(e.pointerId); };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('pointerleave', endPtr);
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const others = [...pts.entries()].filter(([id]) => id !== e.pointerId);
    const nx = e.clientX, ny = e.clientY;
    if (others.length >= 1) {
      const o = others[0][1];
      const d0 = Math.hypot(p.x - o.x, p.y - o.y) || 1;
      const d1 = Math.hypot(nx - o.x, ny - o.y) || 1;
      const a0 = Math.atan2(p.y - o.y, p.x - o.x);
      const a1 = Math.atan2(ny - o.y, nx - o.x);
      const s = Math.max(0.12, Math.min(8, group.scale.x * (d1 / d0)));
      group.scale.setScalar(s);
      group.rotation.z += a1 - a0;
      needsRender = true;
    } else {
      const wpp = worldPerPixel();
      group.position.x += (nx - p.x) * wpp;
      group.position.y -= (ny - p.y) * wpp;
      needsRender = true;
    }
    p.x = nx; p.y = ny;
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const s = Math.max(0.12, Math.min(8, group.scale.x * (e.deltaY < 0 ? 1.08 : 0.93)));
    group.scale.setScalar(s);
    needsRender = true;
  }, { passive: false });

  /* ---- kaydet & gönder ---- */
  function capture() {
    renderer.render(scene, camera);
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.fillStyle = '#0b1018';
    g.fillRect(0, 0, cv.width, cv.height);
    const live = mode === 'camera' && video.readyState >= 2;
    if (live) coverDraw(g, video, cv.width, cv.height);
    else if (mode === 'photo' && photo.complete && photo.naturalWidth) coverDraw(g, photo, cv.width, cv.height);
    g.drawImage(renderer.domElement, 0, 0, cv.width, cv.height);
    /* müşteri teklif görseli filigranı */
    const pad = Math.round(cv.width * 0.03);
    const f1 = Math.round(cv.width * 0.028);
    const f2 = Math.round(cv.width * 0.022);
    g.fillStyle = 'rgba(6,10,16,.72)';
    g.fillRect(pad, cv.height - pad - f1 * 3.4, Math.min(cv.width - pad * 2, f1 * 26), f1 * 3.4);
    g.fillStyle = '#00e5ff';
    g.font = `800 ${f1}px Inter, Arial, sans-serif`;
    g.fillText('KRAX 3D Studio', pad + f1 * 0.6, cv.height - pad - f1 * 1.9);
    g.fillStyle = '#e2e8f0';
    g.font = `600 ${f2}px Inter, Arial, sans-serif`;
    g.fillText(opts.title || '', pad + f1 * 0.6, cv.height - pad - f1 * 0.55);
    return cv;
  }

  shotBtn.addEventListener('click', () => {
    const cv = capture();
    cv.toBlob(blob => {
      if (!blob) { say('Görsel oluşturulamadı.'); return; }
      const name = opts.fileName || 'KRAX-Cephe-Onizleme.png';
      if (typeof opts.onShare === 'function') {
        Promise.resolve(opts.onShare(blob, name)).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      }
      say('Cephe görseli hazır: Paylaş menüsünden müşteriye gönderin.', 5000);
    }, 'image/png');
  });

  /* ---- kamera ---- */
  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
      stream = null;
    }
    video.srcObject = null;
    video.style.display = 'none';
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      galleryFallback('Bu tarayıcı kamera akışını desteklemiyor. Galeriden dükkan fotoğrafı seçin.');
      return;
    }
    say('Kamera izni isteniyor…', 0);
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      video.srcObject = stream;
      await video.play();
      video.style.display = 'block';
      photo.style.display = 'none';
      mode = 'camera';
      say('Harfi parmakla cepheye hizalayın.', 3500);
    } catch (e) {
      const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      galleryFallback(denied ? 'Kamera izni verilmedi. Galeriden dükkan fotoğrafı seçin.' : 'Kamera açılamadı. Galeriden dükkan fotoğrafı seçin.');
    }
  }

  function galleryFallback(text) {
    stopCamera();
    mode = 'photo-wait';
    say(text, 0);
    setTimeout(() => { try { fileInput.click(); } catch (e) {} }, 420);
  }

  function loadPhoto(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file);
    photo.onload = () => {
      photo.style.display = 'block';
      video.style.display = 'none';
      stopCamera();
      mode = 'photo';
      say('Fotoğraf yüklendi. Harfi parmakla cepheye oturtun.', 4200);
      try { URL.revokeObjectURL(url); } catch (e) {}
    };
    photo.src = url;
  }

  fileInput.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    loadPhoto(f);
    e.target.value = '';
  });

  host.querySelector('.kxar-cam').addEventListener('click', () => { startCamera(); });
  host.querySelector('.kxar-gal').addEventListener('click', () => { fileInput.click(); });
  host.querySelector('.kxar-rot').addEventListener('click', () => {
    group.rotation.z += (15 * Math.PI) / 180;
    needsRender = true;
  });
  host.querySelector('.kxar-reset').addEventListener('click', () => { fitModel(); });

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(loop);
    stopCamera();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
    try { renderer.dispose(); } catch (e) {}
    scene.traverse(o => {
      if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
    });
    capMat.dispose(); sideMat.dispose();
    host.remove();
    document.documentElement.style.overflow = '';
    if (typeof opts.onClose === 'function') { try { opts.onClose(); } catch (e) {} }
  }
  host.querySelector('.kxar-close').addEventListener('click', close);

  const onResize = () => {
    resize();
    needsRender = true;
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 260));

  document.documentElement.style.overflow = 'hidden';
  resize();
  fitModel();
  loop = requestAnimationFrame(raf);
  if (opts.gallery) galleryFallback('Galeriden dükkan fotoğrafı seçin. Model fotoğrafın üzerine oturur.');
  else startCamera();

  return { close, capture };
}
