// config.js — every tuning number for Kestrel Skies lives here so the flight
// model, the world and the missions all read from one place.

export const WORLD = {
  size: 4200, // metres, square map centred on (0, 0); open sea beyond the rim
  seaLevel: 0,
  startHeading: 0, // due north, lined up on the home runway's reciprocal
};

export const PLANE = {
  minSpeed: 0, // m/s on the ground
  cruiseSpeed: 62,
  maxSpeed: 96,
  stallSpeed: 21, // below this the wing stops holding you
  throttleRate: 0.55, // throttle units per second at full key travel
  spoolRate: 0.9, // how fast thrust chases the throttle lever
  drag: 0.0035,
  liftSink: 5.2, // m/s of sink a hard bank costs at full deflection
  maxRoll: 1.05, // radians of bank the ailerons can hold
  maxPitch: 0.42, // radians of nose attitude the elevator can hold
  turnPerRoll: 0.55, // heading radians per second at full bank, trimmed by speed
  climbPerPitch: 0.62, // share of forward speed a full nose-up attitude converts to climb
  fuelBurn: 0.55, // fuel units per second at full throttle (100 = full tank)
  startFuel: 100,
};

export const SCORING = {
  ringPoints: 250,
  ringTimeBonus: 4, // seconds handed back per ring on timed missions
  landingGood: 600,
  landingFirm: 250,
  missionClear: 500,
};

export const SKY = {
  top: '#2e6db4',
  mid: '#7db3dd',
  low: '#cfe6f2',
  sunX: 0.78,
  sunY: 0.16,
};

// The three sorties. Rings and the landing are resolved against world.js's
// terrain, so island names here match the islands generated there.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Sortie 1 — Harbour Ring Run',
    brief: 'Thread all 6 sky rings over Pelican Harbour, then the course is yours.',
    kind: 'rings',
    ringCount: 6,
    timeLimit: 150,
  },
  {
    id: 'island-hop',
    name: 'Sortie 2 — Turtle Island Hop',
    brief: 'Cross the strait, thread 5 rings around Turtle Island, mind your fuel.',
    kind: 'rings',
    ringCount: 5,
    timeLimit: 170,
  },
  {
    id: 'final-approach',
    name: 'Sortie 3 — Final Approach',
    brief: 'Bring the Kestrel home: land on the Pelican Harbour runway, slow and gentle.',
    kind: 'landing',
    ringCount: 2,
    timeLimit: 200,
  },
];
