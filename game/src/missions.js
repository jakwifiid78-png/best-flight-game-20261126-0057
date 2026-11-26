// missions.js — the sortie director. It owns the state machine a player
// actually lives in (title, briefing, flying, paused, debrief, wrecked),
// hands out the ring course for the current sortie, keeps the clock and the
// score, and decides when a sortie is won, lost or simply out of time.

import { MISSIONS, SCORING } from './config.js';
import { buildCourse, checkRingPass } from './rings.js';
import { createPlane } from './flight.js';

export function createGameState() {
  return {
    screen: 'title', // title | briefing | flying | paused | debrief | wrecked
    missionIndex: 0,
    plane: createPlane(),
    rings: [],
    nextRingIndex: 0,
    score: 0,
    timeLeft: 0,
    elapsed: 0,
    sortiesWon: 0,
    message: '',
    messageT: 0,
    finalScore: 0,
  };
}

export function startSortie(state, missionIndex) {
  const mission = MISSIONS[missionIndex];
  state.missionIndex = missionIndex;
  state.plane = createPlane();
  state.rings = buildCourse(mission.id);
  state.nextRingIndex = 0;
  state.timeLeft = mission.timeLimit;
  state.elapsed = 0;
  state.screen = 'briefing';
  state.message = '';
  return state;
}

export function launchSortie(state) {
  state.screen = 'flying';
}

// One tick of the director while flying: the clock, the rings, the landing,
// and the ends of a sortie. Physics itself lives in flight.js; this watches
// what the physics produced.
export function directSortie(state, prevPlane, dt) {
  const mission = MISSIONS[state.missionIndex];
  const plane = state.plane;
  state.elapsed += dt;
  if (state.messageT > 0) state.messageT -= dt;

  const result = checkRingPass(state.rings, state.nextRingIndex, prevPlane, plane);
  if (result === 'passed') {
    state.nextRingIndex += 1;
    state.score += SCORING.ringPoints;
    state.timeLeft += SCORING.ringTimeBonus;
    flash(state, `Ring ${state.nextRingIndex} of ${state.rings.length} — +${SCORING.ringPoints}`);
  }

  state.timeLeft -= dt;
  if (state.timeLeft <= 0 && !plane.landed) {
    return endSortie(state, false, 'Out of time — the light went and the course closed.');
  }
  if (plane.crashed) {
    return endSortie(state, false, plane.crashReason);
  }
  if (plane.fuel <= 0 && !plane.airborne && plane.speed < 1 && !plane.landed) {
    return endSortie(state, false, 'Dry tanks on the ground — the sortie never got going.');
  }

  if (mission.kind === 'rings' && state.nextRingIndex >= state.rings.length) {
    state.score += SCORING.missionClear;
    return endSortie(state, true, 'Every ring threaded. The harbour master buys the coffee.');
  }
  if (mission.kind === 'landing' && plane.landed) {
    const gentle = plane.damage <= 10;
    state.score += gentle ? SCORING.landingGood : SCORING.landingFirm;
    state.score += SCORING.missionClear;
    return endSortie(
      state,
      true,
      gentle
        ? 'A greaser — rolled to a stop right on the centreline.'
        : 'Down and stopped, with the gear complaining about it.',
    );
  }
  return state;
}

function endSortie(state, won, message) {
  state.finalScore = state.score;
  state.message = message;
  if (won) state.sortiesWon += 1;
  state.screen = won ? 'debrief' : 'wrecked';
  return state;
}

function flash(state, text) {
  state.message = text;
  state.messageT = 2.6;
}

export function currentMission(state) {
  return MISSIONS[state.missionIndex];
}

export function hasNextSortie(state) {
  return state.missionIndex + 1 < MISSIONS.length;
}
