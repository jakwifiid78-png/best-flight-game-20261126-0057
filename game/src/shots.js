// shots.js — deterministic scenes for the maker's own screenshots. Opening
// the game with ?shot=start|play|end&seed=1 freezes a composed frame — the
// title over the harbour, a ring run in mid-flight, the debrief after a
// landing — so the screenshots in the entry are real renders of this code,
// taken the same way on any machine.

import { createPlane } from './flight.js';
import { startSortie } from './missions.js';
import { RUNWAY } from './world.js';

export function readShotRequest() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') ?? 1) || 1 };
}

export function applyShotScene(state, request) {
  if (request.shot === 'start') {
    state.screen = 'title';
    state.plane = demoPlane();
    return state;
  }
  if (request.shot === 'play') {
    // Composed late on Sortie 1: four rings threaded, the Kestrel turning
    // back south over Pelican Harbour with the fifth ring square ahead —
    // its axis runs down the course, so the hoop reads as a full circle —
    // and the harbour strip in the terrain below.
    startSortie(state, 0);
    state.screen = 'flying';
    state.rings.forEach((ring, i) => {
      ring.passed = i < 4;
    });
    state.nextRingIndex = 4;
    state.score = 1000;
    state.timeLeft = 84;
    const p = createPlane();
    p.x = -450;
    p.y = 1150;
    p.alt = 102;
    p.heading = 2.96;
    p.speed = 57;
    p.throttle = 0.7;
    p.thrust = 0.7;
    p.roll = 0.14;
    p.pitchAtt = -0.02;
    p.vspeed = -0.6;
    p.fuel = 68;
    p.airborne = true;
    p.propSpin = 2.2;
    state.plane = p;
    return state;
  }
  // 'end': the Kestrel home on the strip, debrief on the screen.
  startSortie(state, 2);
  state.screen = 'debrief';
  state.score = 2450;
  state.finalScore = 2450;
  state.sortiesWon = 3;
  state.message = 'A greaser — rolled to a stop right on the centreline.';
  const p = createPlane();
  p.x = RUNWAY.x + 2;
  p.y = RUNWAY.y + 60;
  p.alt = RUNWAY.elevation;
  p.heading = 0;
  p.speed = 0;
  p.propSpin = 0.6;
  state.plane = p;
  return state;
}

// The title-screen aircraft: banked in a slow turn over the harbour so the
// cover shot shows terrain, sea and the plane in one frame.
export function demoPlane() {
  const p = createPlane();
  p.x = -560;
  p.y = 240;
  p.alt = 138;
  p.heading = 0.94;
  p.speed = 55;
  p.throttle = 0.64;
  p.thrust = 0.64;
  p.roll = 0.3;
  p.pitchAtt = 0.03;
  p.airborne = true;
  p.propSpin = 3.1;
  return p;
}
