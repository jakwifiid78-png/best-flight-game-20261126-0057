// world.js — the Kestrel Skies archipelago: five named islands in open sea, a
// harbour runway, trees, huts and a lighthouse, all placed from a fixed seed
// so the terrain a pilot learns is the same terrain every flight.

import { mulberry32, makeNoise2d, range } from './random.js';

export const RUNWAY = {
  x: 0,
  y: 500, // centre of the strip, on Pelican Harbour island
  heading: 0, // the strip runs due north
  length: 540,
  width: 36,
  elevation: 6,
};

export const ISLANDS = [
  { name: 'Pelican Harbour', x: 0, y: 500, r: 640, peak: 44, seed: 11 },
  { name: 'Turtle Island', x: -1180, y: 1480, r: 450, peak: 62, seed: 23 },
  { name: 'Mount Cinder', x: 1180, y: 1560, r: 540, peak: 196, seed: 37 },
  { name: 'Sand Cay', x: 940, y: -420, r: 270, peak: 13, seed: 41 },
  { name: 'Gull Rock', x: -980, y: -620, r: 320, peak: 36, seed: 53 },
];

const coastNoise = makeNoise2d(7);
const hillNoise = makeNoise2d(19);

// Coastline radius multiplier for an island in a given direction: the wobble
// that keeps every island from being a perfect circle.
function coastWobble(island, angle) {
  const n = coastNoise(
    Math.cos(angle) * 1.6 + island.seed,
    Math.sin(angle) * 1.6 + island.seed * 2,
  );
  return 0.82 + n * 0.36;
}

export function islandRadiusAt(island, angle) {
  return island.r * coastWobble(island, angle);
}

// Ground height in metres at a map point. Sea is 0; islands rise with a
// smooth shoulder so beaches read as beaches, and the runway pad is kept
// dead flat whatever the hill underneath wants to do.
export function elevationAt(x, y) {
  let h = 0;
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dy = y - island.y;
    const dist = Math.hypot(dx, dy);
    const radius = islandRadiusAt(island, Math.atan2(dy, dx));
    if (dist >= radius) continue;
    const t = 1 - dist / radius;
    const shoulder = t * t * (3 - 2 * t);
    const hills = 0.7 + hillNoise(x * 0.004 + island.seed, y * 0.004) * 0.6;
    h = Math.max(h, island.peak * shoulder * hills + 2.5);
  }
  const dxr = x - RUNWAY.x;
  const dyr = y - RUNWAY.y;
  if (Math.abs(dxr) < RUNWAY.width * 1.6 && Math.abs(dyr) < RUNWAY.length * 0.72) {
    h = RUNWAY.elevation;
  }
  return h;
}

// Scenery points of interest, generated once: palms on the low ground, pines
// higher up, harbour huts and the lighthouse that marks home.
export function buildScenery() {
  const rng = mulberry32(20261126);
  const trees = [];
  const huts = [];
  for (const island of ISLANDS) {
    const count = Math.floor(island.r * 0.55);
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * islandRadiusAt(island, angle) * 0.92;
      const x = island.x + Math.cos(angle) * dist;
      const y = island.y + Math.sin(angle) * dist;
      const h = elevationAt(x, y);
      if (h < 7 || h > 150) continue;
      if (Math.abs(x - RUNWAY.x) < 46 && Math.abs(y - RUNWAY.y) < RUNWAY.length * 0.62) continue;
      trees.push({ x, y, h, s: range(rng, 0.7, 1.5), pine: h > 55 });
    }
    const hutCount = island.peak < 70 ? 5 : 2;
    for (let i = 0; i < hutCount; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = islandRadiusAt(island, angle) * range(rng, 0.45, 0.7);
      const x = island.x + Math.cos(angle) * dist;
      const y = island.y + Math.sin(angle) * dist;
      const h = elevationAt(x, y);
      if (h < 5 || h > 40) continue;
      if (Math.abs(x - RUNWAY.x) < 60 && Math.abs(y - RUNWAY.y) < RUNWAY.length * 0.6) continue;
      huts.push({ x, y, h, rot: rng() * Math.PI });
    }
  }
  const lighthouse = { x: 150, y: 1085, h: elevationAt(150, 1085) };
  return { trees, huts, lighthouse };
}

// Drifting cloud puffs, high above everything, drawn as soft ellipses.
export function buildClouds() {
  const rng = mulberry32(99173);
  const clouds = [];
  for (let i = 0; i < 30; i++) {
    clouds.push({
      x: range(rng, -2100, 2100),
      y: range(rng, -2100, 2100),
      alt: range(rng, 250, 430),
      r: range(rng, 90, 240),
      drift: range(rng, 1.2, 3.2),
    });
  }
  return clouds;
}

// A projector bound to one frame's camera. heading is radians clockwise from
// north; pitchAtt lifts or drops the horizon; the caller rotates the canvas
// by the bank angle so the world rolls around the aircraft.
export function makeProjector(cam, view) {
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const focal = view.height * 1.12;
  const horizonY = view.height * 0.52 + cam.pitchAtt * view.height * 0.62;
  return {
    focal,
    horizonY,
    project(x, y, alt) {
      const dx = x - cam.x;
      const dy = y - cam.y;
      const ahead = dx * sinH + dy * cosH;
      if (ahead < 14) return null;
      const right = dx * cosH - dy * sinH;
      return {
        sx: view.width / 2 + (right / ahead) * focal,
        sy: horizonY + ((cam.alt - alt) / ahead) * focal,
        scale: focal / ahead,
        ahead,
      };
    },
    // Like project(), but never refuses: points at or behind the camera are
    // clamped to just in front of it, so ground shapes the camera is inside
    // (an island under a low aircraft, the strip under a parked one) still
    // fill the bottom of the frame instead of vanishing whole.
    projectClamped(x, y, alt) {
      const dx = x - cam.x;
      const dy = y - cam.y;
      const ahead = Math.max(14, dx * sinH + dy * cosH);
      const right = dx * cosH - dy * sinH;
      return {
        sx: view.width / 2 + (right / ahead) * focal,
        sy: horizonY + ((cam.alt - alt) / ahead) * focal,
        scale: focal / ahead,
        ahead,
      };
    },
    // Ground distance from the camera to a map point, for draw ordering.
    distance(x, y) {
      const dx = x - cam.x;
      const dy = y - cam.y;
      return dx * sinH + dy * cosH;
    },
  };
}
