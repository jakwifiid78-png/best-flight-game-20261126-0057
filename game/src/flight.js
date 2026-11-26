// flight.js — the Kestrel's flight model: an arcade model with real habits.
// Throttle spools up instead of snapping, the wing stalls below stall speed,
// a steep bank bleeds lift so turns must be flown, and the ground is only
// forgiving on the runway, slow, flat and lined up.

import { PLANE, WORLD } from './config.js';
import { RUNWAY, elevationAt } from './world.js';

export function createPlane() {
  return {
    x: RUNWAY.x,
    y: RUNWAY.y - RUNWAY.length * 0.32, // parked at the threshold, ready to roll
    alt: RUNWAY.elevation,
    heading: WORLD.startHeading,
    speed: 0,
    throttle: 0,
    thrust: 0,
    pitchAtt: 0, // nose attitude, radians, smoothed toward the elevator input
    roll: 0, // bank, radians, smoothed toward the aileron input
    vspeed: 0, // metres per second, positive climbs
    fuel: PLANE.startFuel,
    damage: 0, // 0 sound, 100 wrecked
    airborne: false,
    landed: false,
    crashed: false,
    crashReason: '',
    propSpin: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Advance the aircraft one step. steering is {roll, pitch} in -1..1 and
// throttleDelta is -1..1 from the lever keys; dt is seconds.
export function stepPlane(p, steering, throttleDelta, dt) {
  if (p.crashed || p.landed) return p;

  p.throttle = clamp(p.throttle + throttleDelta * PLANE.throttleRate * dt, 0, 1);
  p.thrust += (p.throttle - p.thrust) * Math.min(1, PLANE.spoolRate * dt * 3);

  // Controls answer less at low speed, exactly like a real wing in slow air.
  const authority = clamp(p.speed / 34, 0.12, 1);
  p.roll += (steering.roll * PLANE.maxRoll * authority - p.roll) * Math.min(1, dt * 4.2);
  p.pitchAtt += (steering.pitch * PLANE.maxPitch * authority - p.pitchAtt) * Math.min(1, dt * 3.4);

  // Speed: thrust against drag, with gravity's vote on a climb or a dive.
  const accel = p.thrust * 13.5 - PLANE.drag * p.speed * p.speed - Math.sin(p.pitchAtt) * 6.4;
  p.speed = clamp(p.speed + accel * dt, PLANE.minSpeed, PLANE.maxSpeed + 26);

  // Heading follows the bank; a coordinated turn is faster when flown fast,
  // but sloppy steep banks at low speed barely turn at all.
  const turnRate = Math.sin(p.roll) * PLANE.turnPerRoll * clamp(p.speed / 46, 0.25, 1.35);
  p.heading += turnRate * dt;

  // Vertical: pitch converts speed into climb, the bank throws lift away,
  // and below the stall the nose drops and the sink builds on its own.
  const stalled = p.airborne && p.speed < PLANE.stallSpeed;
  let climb = Math.sin(p.pitchAtt) * p.speed * PLANE.climbPerPitch;
  climb -= Math.abs(Math.sin(p.roll)) * PLANE.liftSink * (p.airborne ? 1 : 0);
  if (stalled) climb -= (PLANE.stallSpeed - p.speed) * 0.85;
  if (!p.airborne) climb = 0;
  p.vspeed += (climb - p.vspeed) * Math.min(1, dt * 3.2);

  const ground = elevationAt(p.x, p.y);
  if (!p.airborne) {
    p.alt = ground;
    p.vspeed = 0;
    // Rotation: enough speed and a pull on the stick lifts her off.
    if (p.speed > PLANE.stallSpeed + 7 && p.pitchAtt > 0.1) {
      p.airborne = true;
      p.vspeed = 2.2;
    }
  } else {
    p.alt += p.vspeed * dt;
  }

  p.x += Math.sin(p.heading) * p.speed * dt;
  p.y += Math.cos(p.heading) * p.speed * dt;
  p.x = clamp(p.x, -WORLD.size / 2, WORLD.size / 2);
  p.y = clamp(p.y, -WORLD.size / 2, WORLD.size / 2);

  if (p.airborne) p.fuel = Math.max(0, p.fuel - p.thrust * PLANE.fuelBurn * dt);
  if (p.fuel <= 0 && p.thrust > 0.02) {
    p.thrust = Math.max(0, p.thrust - dt * 0.4); // a dry tank coughs, then quits
    p.throttle = 0;
  }
  p.propSpin += dt * (4 + p.thrust * 55);

  if (p.airborne && p.alt <= ground + 0.4) {
    resolveGroundContact(p, ground);
  }
  return p;
}

// The moment the wheels (or the belly) meet the earth decides everything:
// a landing is judged on the strip, slow, gentle and lined up; anything
// else is damage, and enough of it is a crash.
function resolveGroundContact(p, ground) {
  const onStrip =
    Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 3 &&
    Math.abs(p.y - RUNWAY.y) < RUNWAY.length / 2;
  const headingError = Math.abs(wrapAngle(p.heading - RUNWAY.heading));
  const linedUp = headingError < 0.22 || headingError > Math.PI - 0.22;
  const sink = -p.vspeed;

  if (onStrip && linedUp && p.speed < 46 && sink < 4.5) {
    p.alt = RUNWAY.elevation;
    p.airborne = false;
    p.vspeed = 0;
    if (p.speed < 13) {
      p.landed = true; // rolled to a stop on the strip: sortie complete
    }
    if (sink > 2.6) p.damage = Math.min(100, p.damage + 9); // a firm arrival bends the gear
    return;
  }

  let hurt = 0;
  let reason = 'She came down where no runway was.';
  if (!onStrip) hurt = sink > 5 ? 55 : 26;
  if (onStrip && !linedUp) {
    hurt = 34;
    reason = 'Sideways on the strip — the gear folded.';
  }
  if (onStrip && linedUp && p.speed >= 46) {
    hurt = 40;
    reason = 'Far too fast to land — she ran out of runway.';
  }
  if (sink >= 4.5 && onStrip && linedUp && p.speed < 46) {
    hurt = 38;
    reason = 'An arrival hard enough to bend the airframe.';
  }
  if (ground > RUNWAY.elevation + 14) {
    hurt = 70;
    reason = 'High ground rose up to meet her.';
  }
  p.damage = Math.min(100, p.damage + hurt);
  if (p.damage >= 100 || hurt >= 55) {
    p.crashed = true;
    p.crashReason = reason;
    p.alt = ground;
    return;
  }
  // A survivable bounce: gear thumps, speed scrubs off, she stays airborne
  // just long enough for the pilot to climb away and think it over.
  p.alt = ground + 1.2;
  p.vspeed = Math.max(1.4, sink * 0.3);
  p.speed = Math.max(PLANE.stallSpeed * 0.8, p.speed * 0.72);
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
