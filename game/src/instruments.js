// instruments.js — the panel and the HUD: a heading tape up top, altitude /
// speed / vertical speed readouts, three amber-lit round gauges along the
// bottom (altimeter, airspeed, compass), a fuel gauge, and the sortie
// director's banners. If it is not on this panel, the pilot does not know it.

import { currentMission } from './missions.js';
import { wrapAngle } from './flight.js';

const AMBER = '#ffb340';
const PANEL = 'rgba(10, 18, 26, 0.66)';
const INK = '#eaf4f8';

export function drawHud(g, view, state, guide) {
  const plane = state.plane;
  const mission = currentMission(state);
  drawMissionPanel(g, view, state, mission);
  drawHeadingTape(g, view, plane);
  drawReadouts(g, view, plane);
  drawGauges(g, view, plane);
  drawFuelAndDamage(g, view, plane);
  if (guide) drawGuide(g, view, guide);
  if (state.messageT > 0 && state.screen === 'flying') {
    banner(g, view, state.message, view.height * 0.2, '#ffe1a1');
  }
  if (!plane.airborne && state.screen === 'flying') {
    banner(g, view, 'W to spool up — pull gently past 28 m/s to lift off', view.height * 0.82, '#cfe6f2');
  }
  if (plane.airborne && plane.speed < 21 && plane.alt > 12) {
    if (Math.floor(performance.now() / 380) % 2 === 0) {
      banner(g, view, 'STALL', view.height * 0.3, '#ff6b5e');
    }
  }
}

function drawMissionPanel(g, view, state, mission) {
  g.fillStyle = PANEL;
  roundRectPath(g, 14, 12, 336, 86, 10);
  g.fill();
  g.fillStyle = AMBER;
  g.font = '700 14px system-ui, sans-serif';
  g.fillText(mission.name.toUpperCase(), 26, 34);
  g.fillStyle = INK;
  g.font = '13px system-ui, sans-serif';
  const ringsLeft = state.rings.length - state.nextRingIndex;
  const objective =
    mission.kind === 'landing' && ringsLeft === 0
      ? 'Land on the Pelican Harbour runway'
      : `Rings: ${state.nextRingIndex}/${state.rings.length} threaded`;
  g.fillText(objective, 26, 55);
  g.fillText(`Score ${state.score}`, 26, 76);
  const t = Math.max(0, Math.ceil(state.timeLeft));
  g.fillStyle = t < 20 ? '#ff6b5e' : INK;
  g.font = '700 14px system-ui, sans-serif';
  g.fillText(`Time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 250, 76);
}

function drawHeadingTape(g, view, plane) {
  const cx = view.width / 2;
  const deg = ((plane.heading * 180) / Math.PI + 360) % 360;
  g.fillStyle = PANEL;
  roundRectPath(g, cx - 190, 12, 380, 40, 8);
  g.fill();
  g.save();
  g.beginPath();
  g.rect(cx - 190, 12, 380, 40);
  g.clip();
  g.fillStyle = INK;
  g.font = '12px system-ui, sans-serif';
  g.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const at = Math.round((deg + d) / 5) * 5;
    const x = cx + (at - deg) * 3.4;
    const norm = ((at % 360) + 360) % 360;
    g.fillRect(x, 40, 1.4, norm % 30 === 0 ? 9 : 5);
    if (norm % 30 === 0) {
      const label = norm % 90 === 0 ? ['N', 'E', 'S', 'W'][norm / 90] : String(norm / 10).padStart(2, '0');
      g.fillText(label, x, 30);
    }
  }
  g.restore();
  g.textAlign = 'left';
  g.fillStyle = AMBER;
  g.beginPath();
  g.moveTo(cx - 6, 52);
  g.lineTo(cx + 6, 52);
  g.lineTo(cx, 60);
  g.closePath();
  g.fill();
  g.font = '700 14px system-ui, sans-serif';
  g.fillText(`${String(Math.round(deg)).padStart(3, '0')}°`, cx + 14, 66);
}

function drawReadouts(g, view, plane) {
  const altFt = Math.round(plane.alt * 3.281);
  const spdKt = Math.round(plane.speed * 1.944);
  const vsFpm = Math.round(plane.vspeed * 196.85);
  panelText(g, 14, 112, 'ALT', `${altFt} ft`);
  panelText(g, 14, 152, 'V/S', `${vsFpm >= 0 ? '+' : ''}${vsFpm} fpm`);
  panelText(g, view.width - 150, 112, 'SPD', `${spdKt} kt`);
  panelText(g, view.width - 150, 152, 'THR', `${Math.round(plane.throttle * 100)} %`);
}

function panelText(g, x, y, label, value) {
  g.fillStyle = PANEL;
  roundRectPath(g, x, y - 20, 136, 30, 7);
  g.fill();
  g.fillStyle = '#9fc3d4';
  g.font = '11px system-ui, sans-serif';
  g.fillText(label, x + 10, y);
  g.fillStyle = INK;
  g.font = '700 14px system-ui, sans-serif';
  g.fillText(value, x + 48, y);
}

function drawGauges(g, view, plane) {
  const y = view.height - 72;
  drawAttitude(g, 72, y, 50, plane);
  drawDial(g, 188, y, 44, 'ALT ×100 FT', (plane.alt * 3.281) / 100, 10, (v) => `${Math.round(v)}`);
  drawDial(g, 296, y, 44, 'AIRSPEED KT', plane.speed * 1.944, 120, (v) => `${Math.round(v / 20) * 20}`);
  drawCompass(g, view.width - 72, y, 50, plane);
}

function gaugeFace(g, x, y, r) {
  const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
  grad.addColorStop(0, '#1b2733');
  grad.addColorStop(1, '#0a1118');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,179,64,0.75)';
  g.lineWidth = 2;
  g.stroke();
}

function drawDial(g, x, y, r, label, value, max, tickLabel) {
  gaugeFace(g, x, y, r);
  g.fillStyle = AMBER;
  g.font = '10px system-ui, sans-serif';
  g.textAlign = 'center';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = x + Math.cos(a) * r * 0.8;
    const y1 = y + Math.sin(a) * r * 0.8;
    const x2 = x + Math.cos(a) * r * 0.93;
    const y2 = y + Math.sin(a) * r * 0.93;
    g.strokeStyle = AMBER;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    if (i % 2 === 0) g.fillText(tickLabel((i / 10) * max), x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6 + 3);
  }
  const a = Math.PI * 0.75 + Math.min(1, value / max) * Math.PI * 1.5;
  g.strokeStyle = '#fff2d8';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  g.stroke();
  g.fillStyle = '#9fc3d4';
  g.font = '8.5px system-ui, sans-serif';
  g.fillText(label, x, y + r * 0.52);
  g.textAlign = 'left';
}

function drawAttitude(g, x, y, r, plane) {
  gaugeFace(g, x, y, r);
  g.save();
  g.beginPath();
  g.arc(x, y, r - 3, 0, Math.PI * 2);
  g.clip();
  g.translate(x, y);
  g.rotate(-plane.roll);
  const drop = plane.pitchAtt * r * 1.5;
  g.fillStyle = '#3f7fbf';
  g.fillRect(-r, -r + drop, r * 2, r * 2);
  g.fillStyle = '#8a6a44';
  g.fillRect(-r, drop, r * 2, r * 2);
  g.strokeStyle = '#fff';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-r, drop);
  g.lineTo(r, drop);
  g.stroke();
  g.restore();
  g.strokeStyle = AMBER;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(x - r * 0.44, y);
  g.lineTo(x - r * 0.14, y);
  g.lineTo(x, y + r * 0.12);
  g.lineTo(x + r * 0.14, y);
  g.lineTo(x + r * 0.44, y);
  g.stroke();
}

function drawCompass(g, x, y, r, plane) {
  gaugeFace(g, x, y, r);
  g.save();
  g.translate(x, y);
  g.rotate(-plane.heading);
  g.fillStyle = AMBER;
  g.font = '700 11px system-ui, sans-serif';
  g.textAlign = 'center';
  const points = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]];
  for (const [label, a] of points) {
    g.fillText(label, Math.sin(a) * r * 0.68, -Math.cos(a) * r * 0.68 + 4);
  }
  g.restore();
  g.fillStyle = '#fff2d8';
  g.beginPath();
  g.moveTo(x, y - r - 5);
  g.lineTo(x - 5, y - r - 13);
  g.lineTo(x + 5, y - r - 13);
  g.closePath();
  g.fill();
  g.textAlign = 'left';
}

function drawFuelAndDamage(g, view, plane) {
  const x = view.width - 196;
  const y = view.height - 186; // stacked above the compass, never across it
  g.fillStyle = PANEL;
  roundRectPath(g, x, y, 182, 52, 8);
  g.fill();
  bar(g, x + 12, y + 10, 158, 10, plane.fuel / 100, plane.fuel < 25 ? '#ff6b5e' : '#57d977', 'FUEL');
  bar(g, x + 12, y + 30, 158, 10, 1 - plane.damage / 100, plane.damage > 60 ? '#ff6b5e' : '#ffb340', 'HULL');
}

function bar(g, x, y, w, h, frac, color, label) {
  g.fillStyle = '#9fc3d4';
  g.font = '9px system-ui, sans-serif';
  g.fillText(label, x, y - 1);
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.fillRect(x + 34, y - 7, w - 34, h);
  g.fillStyle = color;
  g.fillRect(x + 34, y - 7, Math.max(0, (w - 34) * frac), h);
}

// The guide: an arrow at the screen edge toward the next ring (or the
// runway), with the distance, so no pilot ever hunts blind.
function drawGuide(g, view, guide) {
  if (guide.onScreen) {
    g.strokeStyle = 'rgba(255,225,161,0.8)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(guide.sx, guide.sy, 10 + Math.sin(performance.now() / 240) * 2, 0, Math.PI * 2);
    g.stroke();
    return;
  }
  const cx = view.width / 2;
  const cy = view.height / 2;
  const x = cx + Math.cos(guide.angle) * (view.width * 0.36);
  const y = cy + Math.sin(guide.angle) * (view.height * 0.3);
  g.save();
  g.translate(x, y);
  g.rotate(guide.angle);
  g.fillStyle = '#ffb340';
  g.beginPath();
  g.moveTo(16, 0);
  g.lineTo(-8, -9);
  g.lineTo(-8, 9);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = INK;
  g.font = '700 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(guide.label, x, y + 30);
  g.textAlign = 'left';
}

export function banner(g, view, text, y, color) {
  g.font = '700 19px system-ui, sans-serif';
  g.textAlign = 'center';
  const w = g.measureText(text).width + 36;
  g.fillStyle = PANEL;
  roundRectPath(g, view.width / 2 - w / 2, y - 24, w, 36, 9);
  g.fill();
  g.fillStyle = color;
  g.fillText(text, view.width / 2, y);
  g.textAlign = 'left';
}

export function drawOverlay(g, view, state, lines, accent = AMBER) {
  g.fillStyle = 'rgba(6, 14, 22, 0.32)';
  g.fillRect(0, 0, view.width, view.height);
  const w = Math.min(680, view.width - 60);
  const h = 118 + lines.length * 27;
  const x = view.width / 2 - w / 2;
  const y = view.height * 0.16;
  g.fillStyle = 'rgba(10, 20, 30, 0.88)';
  roundRectPath(g, x, y, w, h, 14);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 2;
  roundRectPath(g, x, y, w, h, 14);
  g.stroke();
  g.textAlign = 'center';
  lines.forEach((line, i) => {
    g.fillStyle = line.color ?? (i === 0 ? accent : INK);
    g.font = line.font ?? (i === 0 ? '800 30px system-ui, sans-serif' : '15px system-ui, sans-serif');
    g.fillText(line.text, view.width / 2, y + 52 + i * 27);
  });
  g.textAlign = 'left';
}

export function bearingTo(plane, target) {
  const dx = target.x - plane.x;
  const dy = target.y - plane.y;
  const bearing = Math.atan2(dx, dy);
  return {
    distance: Math.hypot(dx, dy),
    relative: wrapAngle(bearing - plane.heading),
  };
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
