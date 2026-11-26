// rings.js — the sky rings: glowing hoops hung over the archipelago that a
// sortie threads in order. A ring counts when the aircraft crosses its plane
// inside the hoop; crossing wide, high or low just leaves it lit for another
// try, and the course always points at the next one.

import { mulberry32, range } from './random.js';

export const RING_RADIUS = 30;

// Courses are anchored to the islands so each sortie has a shape: out over
// the harbour, around a headland, home again. Altitudes vary so a pilot who
// climbs once and cruises flat will miss half of them.
const COURSES = {
  'ring-run': [
    { x: 0, y: 1250, alt: 120 },
    { x: 330, y: 1750, alt: 165 },
    { x: -260, y: 2050, alt: 105 },
    { x: -620, y: 1450, alt: 190 },
    { x: -380, y: 760, alt: 85 },
    { x: 240, y: 980, alt: 140 },
  ],
  'island-hop': [
    { x: -420, y: 1250, alt: 150 },
    { x: -900, y: 1560, alt: 110 },
    { x: -1330, y: 1830, alt: 175 },
    { x: -1560, y: 1280, alt: 95 },
    { x: -1080, y: 1080, alt: 160 },
  ],
  'final-approach': [
    { x: -160, y: 1500, alt: 130 },
    { x: 60, y: 1080, alt: 70 },
  ],
};

export function buildCourse(missionId, seed = 7) {
  const anchors = COURSES[missionId] ?? COURSES['ring-run'];
  const rng = mulberry32(seed * 131 + missionId.length * 17);
  return anchors.map((a, i) => ({
    x: a.x + range(rng, -26, 26),
    y: a.y + range(rng, -26, 26),
    alt: a.alt + range(rng, -10, 12),
    index: i,
    passed: false,
  }));
}

// Watch the aircraft against the next ring. Returns 'passed' on the frame
// the plane crosses the ring's plane inside the hoop, else null.
export function checkRingPass(rings, nextIndex, prev, plane) {
  const ring = rings[nextIndex];
  if (!ring) return null;
  // The ring faces along the course: its plane is perpendicular to the
  // direction from the previous ring (or the runway) to this one.
  const from = nextIndex === 0 ? { x: 0, y: 230 } : rings[nextIndex - 1];
  let nx = ring.x - from.x;
  let ny = ring.y - from.y;
  const len = Math.hypot(nx, ny) || 1;
  nx /= len;
  ny /= len;
  const before = (prev.x - ring.x) * nx + (prev.y - ring.y) * ny;
  const after = (plane.x - ring.x) * nx + (plane.y - ring.y) * ny;
  if (before <= 0 && after > 0) {
    const lateral = Math.abs((plane.x - ring.x) * -ny + (plane.y - ring.y) * nx);
    const vertical = Math.abs(plane.alt - ring.alt);
    if (Math.hypot(lateral, vertical) < RING_RADIUS) {
      ring.passed = true;
      return 'passed';
    }
  }
  return null;
}

export function nextRing(rings, nextIndex) {
  return rings[nextIndex] ?? null;
}
