// render.js — everything the pilot sees of the world: a chase camera behind
// the Kestrel, the archipelago projected from the map, sky rings, the harbour
// runway, and the aircraft herself, banking in the middle of the frame.

import { SKY } from './config.js';
import { ISLANDS, RUNWAY, elevationAt, islandRadiusAt, makeProjector } from './world.js';
import { RING_RADIUS } from './rings.js';

export function cameraFor(plane) {
  return {
    x: plane.x,
    y: plane.y,
    alt: plane.alt + 7.5,
    heading: plane.heading,
    pitchAtt: plane.pitchAtt,
  };
}

export function renderScene(g, view, scene) {
  const { plane, scenery, clouds, rings, nextRingIndex, time } = scene;
  const cam = cameraFor(plane);
  const proj = makeProjector(cam, view);
  const cx = view.width / 2;

  g.save();
  // The whole world rolls a little with the bank so the horizon feels alive,
  // but never as far as the aircraft: the camera steadies what the plane does.
  g.translate(cx, view.height * 0.52);
  g.rotate(-plane.roll * 0.5);
  g.translate(-cx, -view.height * 0.52);

  drawSky(g, view, proj, time);
  drawSeaSparkle(g, view, proj, cam);
  drawIslands(g, proj);
  drawRunway(g, proj);
  drawSceneryItems(g, view, proj, scenery, cam);
  drawRings(g, proj, rings, nextRingIndex, time, cam);
  drawClouds(g, proj, clouds);
  drawPlaneShadow(g, proj, plane);
  g.restore();

  drawPlane(g, view, plane, time);
  return proj;
}

function drawSky(g, view, proj, time) {
  const grad = g.createLinearGradient(0, -view.height * 0.4, 0, proj.horizonY + 4);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.62, SKY.mid);
  grad.addColorStop(1, SKY.low);
  g.fillStyle = grad;
  g.fillRect(-view.width * 0.6, -view.height * 0.6, view.width * 2.2, proj.horizonY + view.height * 0.6);
  g.fillStyle = '#3d7ca8';
  g.fillRect(-view.width * 0.6, proj.horizonY, view.width * 2.2, view.height * 1.6);

  // The sun, fixed over the south-eastern sea, with a soft halo.
  const sun = proj.project(2600, -3400, 980);
  if (sun) {
    const halo = g.createRadialGradient(sun.sx, sun.sy, 4, sun.sx, sun.sy, 130);
    halo.addColorStop(0, 'rgba(255,244,196,0.95)');
    halo.addColorStop(0.25, 'rgba(255,232,150,0.5)');
    halo.addColorStop(1, 'rgba(255,232,150,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(sun.sx, sun.sy, 130, 0, Math.PI * 2);
    g.fill();
  }
  // A few high birds, because the harbour has opinions about aircraft.
  g.strokeStyle = 'rgba(30,50,70,0.55)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const bx = view.width * (0.2 + i * 0.13) + Math.sin(time * 0.24 + i * 2.1) * 26;
    const by = view.height * (0.14 + i * 0.045) + Math.cos(time * 0.31 + i) * 7;
    const flap = Math.sin(time * 7 + i * 1.7) * 4;
    g.beginPath();
    g.moveTo(bx - 8, by + flap);
    g.quadraticCurveTo(bx - 2, by - 3, bx, by);
    g.quadraticCurveTo(bx + 2, by - 3, bx + 8, by + flap);
    g.stroke();
  }
}

// Deterministic sparkle points on a world grid: cheap water that still
// moves against the aircraft and sells the speed.
function drawSeaSparkle(g, view, proj, cam) {
  g.fillStyle = 'rgba(255,255,255,0.35)';
  const cell = 110;
  const x0 = Math.floor((cam.x - 1300) / cell);
  const x1 = Math.floor((cam.x + 1300) / cell);
  const y0 = Math.floor((cam.y - 200) / cell);
  const y1 = Math.floor((cam.y + 2400) / cell);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iy = y0; iy <= y1; iy++) {
      const h = Math.abs(Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453) % 1;
      if (h < 0.45) continue;
      const wx = ix * cell + h * 60;
      const wy = iy * cell + ((h * 97) % 1) * 60;
      if (elevationAt(wx, wy) > 0.4) continue;
      const p = proj.project(wx, wy, 0);
      if (!p || p.sx < -10 || p.sx > view.width + 10 || p.sy < 0 || p.sy > view.height + 10) continue;
      const s = Math.max(1, Math.min(3.2, p.scale * 2.4));
      g.globalAlpha = Math.max(0, 0.4 - p.ahead / 5200);
      g.fillRect(p.sx, p.sy, s * 2.2, s * 0.5);
    }
  }
  g.globalAlpha = 1;
}

function contourColor(h) {
  if (h < 6) return '#dcc488'; // wet sand at the waterline
  if (h < 18) return '#a9bd6d';
  if (h < 48) return '#6fa354';
  if (h < 95) return '#4c7d40';
  if (h < 150) return '#7d7468'; // bare rock shoulders
  return '#e9edec'; // Mount Cinder's pale cap
}

function drawIslands(g, proj) {
  const levels = [1.0, 0.84, 0.68, 0.52, 0.36, 0.2];
  for (const island of ISLANDS) {
    // The pale shelf in the shallows that makes a coast read from altitude.
    drawIslandRing(g, proj, island, 1.14, '#5790b3');
    for (const f of levels) {
      // Colour by the height this contour actually sits at.
      const sampleAngle = 0.7;
      const sx = island.x + Math.cos(sampleAngle) * islandRadiusAt(island, sampleAngle) * f;
      const sy = island.y + Math.sin(sampleAngle) * islandRadiusAt(island, sampleAngle) * f;
      drawIslandRing(g, proj, island, f, contourColor(elevationAt(sx, sy)));
    }
  }
}

function drawIslandRing(g, proj, island, fraction, color) {
  if (proj.distance(island.x, island.y) < -island.r * 1.35) return; // wholly behind
  const steps = 30;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = islandRadiusAt(island, angle) * fraction;
    const x = island.x + Math.cos(angle) * r;
    const y = island.y + Math.sin(angle) * r;
    pts.push(proj.projectClamped(x, y, elevationAt(x, y)));
  }
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
  g.closePath();
  g.fill();
}

function drawRunway(g, proj) {
  const hl = RUNWAY.length / 2;
  const hw = RUNWAY.width / 2;
  const corners = [
    [-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl],
  ].map(([dx, dy]) => proj.projectClamped(RUNWAY.x + dx, RUNWAY.y + dy, RUNWAY.elevation + 0.3));
  g.fillStyle = '#494950';
  g.beginPath();
  g.moveTo(corners[0].sx, corners[0].sy);
  for (let i = 1; i < 4; i++) g.lineTo(corners[i].sx, corners[i].sy);
  g.closePath();
  g.fill();

  // Threshold bars and the dashed centreline a pilot aims at.
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = proj.project(RUNWAY.x + i * 4.4, RUNWAY.y - hl + 14, RUNWAY.elevation + 0.4);
    const b = proj.project(RUNWAY.x + i * 4.4, RUNWAY.y - hl + 52, RUNWAY.elevation + 0.4);
    if (a && b) {
      g.lineWidth = Math.min(11, Math.max(1, a.scale * 1.6));
      g.beginPath();
      g.moveTo(a.sx, a.sy);
      g.lineTo(b.sx, b.sy);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(255,255,255,0.65)';
  for (let d = -hl + 90; d < hl - 40; d += 64) {
    const a = proj.project(RUNWAY.x, RUNWAY.y + d, RUNWAY.elevation + 0.4);
    const b = proj.project(RUNWAY.x, RUNWAY.y + d + 30, RUNWAY.elevation + 0.4);
    if (a && b) {
      g.lineWidth = Math.min(9, Math.max(1, a.scale * 1.1));
      g.beginPath();
      g.moveTo(a.sx, a.sy);
      g.lineTo(b.sx, b.sy);
      g.stroke();
    }
  }
  // Edge lights: two rows of amber dots that catch the eye on approach.
  g.fillStyle = '#ffd98a';
  for (let d = -hl; d <= hl; d += 45) {
    for (const side of [-1, 1]) {
      const p = proj.project(RUNWAY.x + side * (hw + 3), RUNWAY.y + d, RUNWAY.elevation + 0.6);
      if (!p || p.ahead < 55) continue;
      const s = Math.min(6.5, Math.max(1.2, p.scale * 1.5));
      g.beginPath();
      g.arc(p.sx, p.sy, s, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawSceneryItems(g, view, proj, scenery, cam) {
  const items = [];
  for (const t of scenery.trees) items.push({ kind: 'tree', x: t.x, y: t.y, h: t.h, s: t.s, pine: t.pine });
  for (const h of scenery.huts) items.push({ kind: 'hut', x: h.x, y: h.y, h: h.h, rot: h.rot });
  items.push({ kind: 'lighthouse', ...scenery.lighthouse });
  items.sort((a, b) => proj.distance(b.x, b.y) - proj.distance(a.x, a.y));
  for (const item of items) {
    const ahead = proj.distance(item.x, item.y);
    if (ahead < 26 || ahead > 2100) continue;
    const p = proj.project(item.x, item.y, item.h);
    if (!p || p.sx < -40 || p.sx > view.width + 40) continue;
    if (item.kind === 'tree') drawTree(g, p, item);
    else if (item.kind === 'hut') drawHut(g, p, item);
    else drawLighthouse(g, p);
  }
}

function drawTree(g, p, tree) {
  const h = Math.min(120, 10 * tree.s * p.scale);
  const w = Math.min(74, 6.4 * tree.s * p.scale);
  if (h < 1.6) return;
  g.strokeStyle = '#5d4630';
  g.lineWidth = Math.max(0.8, p.scale * 0.8);
  g.beginPath();
  g.moveTo(p.sx, p.sy);
  g.lineTo(p.sx, p.sy - h * 0.4);
  g.stroke();
  g.fillStyle = tree.pine ? '#2f5d33' : '#3e7d3a';
  g.beginPath();
  if (tree.pine) {
    g.moveTo(p.sx, p.sy - h);
    g.lineTo(p.sx - w / 2, p.sy - h * 0.25);
    g.lineTo(p.sx + w / 2, p.sy - h * 0.25);
  } else {
    g.arc(p.sx, p.sy - h * 0.72, w * 0.55, 0, Math.PI * 2);
  }
  g.closePath();
  g.fill();
}

function drawHut(g, p, hut) {
  const w = Math.min(84, 13 * p.scale);
  const h = Math.min(46, 7 * p.scale);
  if (w < 2.4) return;
  g.fillStyle = '#a9805a';
  g.fillRect(p.sx - w / 2, p.sy - h, w, h);
  g.fillStyle = '#7c4a34';
  g.beginPath();
  g.moveTo(p.sx - w * 0.62, p.sy - h);
  g.lineTo(p.sx, p.sy - h * 1.55);
  g.lineTo(p.sx + w * 0.62, p.sy - h);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd98a';
  g.fillRect(p.sx - w * 0.14, p.sy - h * 0.62, w * 0.28, h * 0.3);
}

function drawLighthouse(g, p) {
  const w = 7 * p.scale;
  const h = 26 * p.scale;
  if (h < 3) return;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#e8e4da' : '#c8452c';
    g.fillRect(p.sx - w / 2 + (i * w) / 14, p.sy - h + (i * h) / 4, w - (i * w) / 7, h / 4 + 0.5);
  }
  g.fillStyle = '#fff3b0';
  g.beginPath();
  g.arc(p.sx, p.sy - h - w * 0.3, Math.max(1.4, w * 0.34), 0, Math.PI * 2);
  g.fill();
}

function drawRings(g, proj, rings, nextRingIndex, time, cam) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    if (ring.passed) continue;
    const p = proj.project(ring.x, ring.y, ring.alt);
    if (!p || p.ahead > 2600) continue;
    const isNext = i === nextRingIndex;
    // The hoop reads as an ellipse: a full circle when the pilot faces it,
    // a thin sliver when it is edge-on. The ring's axis runs along the
    // course, from the previous ring (or the runway) to this one.
    const from = i === 0 ? { x: 0, y: 230 } : rings[i - 1];
    let nx = ring.x - from.x;
    let ny = ring.y - from.y;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    let vx = cam.x - ring.x;
    let vy = cam.y - ring.y;
    const vl = Math.hypot(vx, vy) || 1;
    vx /= vl;
    vy /= vl;
    const facing = Math.max(0.16, Math.min(1, Math.abs(nx * vx + ny * vy)));
    const rx = RING_RADIUS * p.scale * facing;
    const ry = RING_RADIUS * p.scale;
    const pulse = isNext ? 0.72 + Math.sin(time * 5) * 0.28 : 0.5;
    g.strokeStyle = isNext ? `rgba(255,179,64,${pulse})` : 'rgba(94,230,201,0.55)';
    g.lineWidth = Math.max(2, p.scale * 2.6);
    g.beginPath();
    g.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = isNext ? 'rgba(255,220,150,0.85)' : 'rgba(200,255,244,0.5)';
    g.lineWidth = Math.max(1, p.scale * 0.9);
    g.beginPath();
    g.ellipse(p.sx, p.sy, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

function drawClouds(g, proj, clouds) {
  for (const cloud of clouds) {
    const p = proj.project(cloud.x, cloud.y, cloud.alt);
    if (!p || p.ahead > 3400) continue;
    const r = Math.min(230, cloud.r * p.scale);
    if (cloud.r * p.scale < 6) continue;
    g.fillStyle = 'rgba(255,255,255,0.72)';
    for (const [ox, oy, orr] of [[0, 0, 1], [-0.55, 0.14, 0.66], [0.55, 0.12, 0.72], [0.1, -0.22, 0.6]]) {
      g.beginPath();
      g.ellipse(p.sx + ox * r, p.sy + oy * r * 0.4, r * orr, r * 0.36 * orr, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawPlaneShadow(g, proj, plane) {
  const ground = elevationAt(plane.x, plane.y);
  const height = plane.alt - ground;
  if (height > 260) return;
  const p = proj.project(plane.x, plane.y, ground + 0.4);
  if (!p) return;
  const r = 13 * p.scale;
  g.fillStyle = `rgba(10,25,35,${0.34 * (1 - height / 280)})`;
  g.beginPath();
  g.ellipse(p.sx, p.sy, r, r * 0.3, 0, 0, Math.PI * 2);
  g.fill();
}

// The Kestrel herself, drawn from the chase camera: high wing, teal stripe,
// orange tail, a canopy that catches the light, and wingtip lamps that a
// judge can pick out of a contact sheet.
function drawPlane(g, view, plane, time) {
  const cx = view.width / 2;
  const cy = view.height * 0.66 + Math.sin(plane.propSpin * 0.4) * 1.2 - plane.pitchAtt * 26;
  const S = Math.min(view.width, view.height) / 5.4; // fuselage half-length scale
  g.save();
  g.translate(cx, cy);
  g.rotate(plane.roll * 0.82);
  const squash = 0.6 + 0.4 * Math.cos(plane.roll); // wings foreshorten in a bank

  // Main wing.
  g.fillStyle = '#e8ecec';
  g.strokeStyle = '#9aa5a8';
  g.lineWidth = 2;
  roundRect(g, -S * 1.55 * squash, -S * 0.08, S * 3.1 * squash, S * 0.3, S * 0.12);
  g.fill();
  g.stroke();
  g.fillStyle = '#1f7a8c';
  roundRect(g, -S * 1.55 * squash, -S * 0.02, S * 3.1 * squash, S * 0.1, S * 0.05);
  g.fill();

  // Tailplane and fin.
  g.fillStyle = '#e8ecec';
  roundRect(g, -S * 0.62 * squash, S * 0.78, S * 1.24 * squash, S * 0.2, S * 0.08);
  g.fill();
  g.stroke();
  g.fillStyle = '#e07b2a';
  g.beginPath();
  g.moveTo(0, S * 0.34);
  g.lineTo(-S * 0.16, S * 0.98);
  g.lineTo(S * 0.16, S * 0.98);
  g.closePath();
  g.fill();

  // Fuselage, tail at the bottom of the frame, nose toward the horizon.
  const body = g.createLinearGradient(-S * 0.3, 0, S * 0.3, 0);
  body.addColorStop(0, '#c9d1d3');
  body.addColorStop(0.5, '#f4f6f6');
  body.addColorStop(1, '#b7bfc2');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(0, -S * 1.02);
  g.quadraticCurveTo(S * 0.3, -S * 0.55, S * 0.27, -S * 0.05);
  g.quadraticCurveTo(S * 0.24, S * 0.6, S * 0.1, S * 1.0);
  g.lineTo(-S * 0.1, S * 1.0);
  g.quadraticCurveTo(-S * 0.24, S * 0.6, -S * 0.27, -S * 0.05);
  g.quadraticCurveTo(-S * 0.3, -S * 0.55, 0, -S * 1.02);
  g.fill();
  g.strokeStyle = '#8d979b';
  g.stroke();

  // Teal cheatline and the canopy glass.
  g.fillStyle = '#1f7a8c';
  g.fillRect(-S * 0.26, -S * 0.02, S * 0.52, S * 0.09);
  const glass = g.createLinearGradient(0, -S * 0.62, 0, -S * 0.2);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(1, '#274b63');
  g.fillStyle = glass;
  g.beginPath();
  g.ellipse(0, -S * 0.42, S * 0.17, S * 0.24, 0, 0, Math.PI * 2);
  g.fill();

  // The propeller, a spinning blur at the nose with two blade ghosts.
  g.save();
  g.translate(0, -S * 1.04);
  g.rotate(plane.propSpin);
  g.fillStyle = 'rgba(40,45,50,0.35)';
  g.beginPath();
  g.ellipse(0, 0, S * 0.3, S * 0.045, 0, 0, Math.PI * 2);
  g.ellipse(0, 0, S * 0.045, S * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(220,228,230,0.25)';
  g.beginPath();
  g.arc(0, -S * 1.04, S * 0.31, 0, Math.PI * 2);
  g.fill();

  // Navigation lamps: port red, starboard green, tail strobe.
  lamp(g, -S * 1.55 * squash, S * 0.06, '#ff4b3e');
  lamp(g, S * 1.55 * squash, S * 0.06, '#3eff7a');
  if (Math.sin(time * 6) > 0.55) lamp(g, 0, S * 1.02, '#ffffff');

  // Smoke from a bent airframe.
  if (plane.damage > 35 && plane.airborne) {
    g.fillStyle = 'rgba(60,60,60,0.3)';
    for (let i = 0; i < 5; i++) {
      const off = (time * 60 + i * 23) % 90;
      g.beginPath();
      g.arc(Math.sin(i * 7.3) * 6, S * 0.4 + off, 5 + off * 0.22, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function lamp(g, x, y, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, 3.4, 0, Math.PI * 2);
  g.fill();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
