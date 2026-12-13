/* KRAX 3D Studio — vektör motoru (SVG + TTF/OTF)
   SVGLoader / opentype ile gerçek dış hat ve iç boşluk (hole) üretir.
   Çıktı: kaynak biriminde halkalar + alan + dış/iç çevre. */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import opentype from './opentype.module.js';

const DIV = 18;

function ringArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function ringPerimeter(ring) {
  let L = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    L += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  return L;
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

function centroid(ring) {
  let cx = 0, cy = 0;
  ring.forEach(p => { cx += p[0]; cy += p[1]; });
  return [cx / ring.length, cy / ring.length];
}

/* CurvePath -> düz nokta listesi */
function pathPoints(path) {
  const pts = path.getPoints(DIV).map(p => [p.x, p.y]);
  if (pts.length > 1) {
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) pts.pop();
  }
  return pts;
}

/* Halkanın içinde kalan bir nokta: ilk kenarın ortasından içe doğru küçük adım */
function innerPoint(ring) {
  const sign = ringArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    if (L < 1e-9) continue;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const eps = Math.min(0.05, L * 0.02);
    const px = mx + (-dy / L) * sign * eps, py = my + (dx / L) * sign * eps;
    if (pointInRing(px, py, ring)) return [px, py];
  }
  return centroid(ring);
}

/* Halkaları normalize et: sol-alt köşe 0,0; alan ve çevreleri hesapla.
   Delik tespiti: halka iç noktasının kaç halka içinde kaldığı (çift/tek). */
function buildInfo(rings, kind, name) {
  rings = rings.filter(r => r.length >= 3 && Math.abs(ringArea(r)) > 1e-4);
  if (!rings.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  rings.forEach(r => r.forEach(p => {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }));
  const w = Math.max(1e-6, maxX - minX);
  const h = Math.max(1e-6, maxY - minY);
  rings = rings.map(r => r.map(p => [p[0] - minX, p[1] - minY]));

  const depths = rings.map((r, i) => {
    const c = innerPoint(r);
    let depth = 0;
    rings.forEach((o, j) => {
      if (i !== j && pointInRing(c[0], c[1], o)) depth++;
    });
    return depth;
  });

  let area = 0, perimOuter = 0, perimHole = 0;
  rings.forEach((r, i) => {
    const A = Math.abs(ringArea(r));
    const P = ringPerimeter(r);
    if (depths[i] % 2 === 0) { area += A; perimOuter += P; }
    else { area -= A; perimHole += P; }
  });
  return {
    kind, name: name || '', rings, w, h,
    area: Math.max(0, area),
    perimOuter, perimHole,
    holes: depths.filter(d => d % 2 === 1).length
  };
}

/* SVG: tüm path/polygon/rect/circle/ellipse -> Shape + holes */
export function svgInfo(svgText) {
  const data = new SVGLoader().parse(String(svgText || ''));
  const rings = [];
  for (const path of data.paths) {
    let shapes = [];
    try { shapes = SVGLoader.createShapes(path); } catch (e) { shapes = []; }
    for (const shape of shapes) {
      const outer = pathPoints(shape).map(p => [p[0], -p[1]]);
      if (outer.length < 3) continue;
      rings.push(outer);
      for (const hole of (shape.holes || [])) {
        const hp = pathPoints(hole).map(p => [p[0], -p[1]]);
        if (hp.length >= 3) rings.push(hp);
      }
    }
  }
  return buildInfo(rings, 'svg', '');
}

/* TTF/OTF: opentype path -> halkalar (Türkçe karakterler dahil) */
export function fontInfo(buffer, text) {
  const font = opentype.parse(buffer);
  const path = font.getPath(String(text || 'KRAX'), 0, 0, 100);
  const contours = [];
  let cur = null;
  const replay = cmds => {
    const p = new THREE.Path();
    for (const c of cmds) {
      if (c.type === 'M') p.moveTo(c.x, c.y);
      else if (c.type === 'L') p.lineTo(c.x, c.y);
      else if (c.type === 'Q') p.quadraticCurveTo(c.x1, c.y1, c.x, c.y);
      else if (c.type === 'C') p.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
      else if (c.type === 'Z') p.closePath();
    }
    return p;
  };
  for (const c of path.commands) {
    if (c.type === 'M') {
      if (cur && cur.length) contours.push(cur);
      cur = [c];
    } else if (cur) {
      cur.push(c);
      if (c.type === 'Z') { contours.push(cur); cur = null; }
    }
  }
  if (cur && cur.length) contours.push(cur);
  const rings = contours.map(replay).map(pathPoints).filter(r => r.length >= 3);
  return buildInfo(rings, 'font', '');
}

export function fontInfoName(buffer, text, name) {
  const info = fontInfo(buffer, text);
  if (info) info.name = name || '';
  return info;
}
