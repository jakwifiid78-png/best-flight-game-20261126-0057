// main.js — boot and the frame loop. It wires input, physics, the sortie
// director, rendering and sound into one loop, and owns the screens that are
// not flight: title, briefing, pause, debrief and the wreck report.

import { initInput, takePresses, readSteering, readThrottleDelta } from './input.js';
import { stepPlane } from './flight.js';
import {
  createGameState,
  startSortie,
  launchSortie,
  directSortie,
  currentMission,
  hasNextSortie,
} from './missions.js';
import { buildScenery, buildClouds, RUNWAY, elevationAt } from './world.js';
import { renderScene } from './render.js';
import { drawHud, drawOverlay, bearingTo } from './instruments.js';
import { readShotRequest, applyShotScene, demoPlane } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const view = { width: 0, height: 0 };

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  view.width = Math.floor(innerWidth);
  view.height = Math.floor(innerHeight);
  canvas.width = Math.floor(view.width * dpr);
  canvas.height = Math.floor(view.height * dpr);
  canvas.style.width = `${view.width}px`;
  canvas.style.height = `${view.height}px`;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();
initInput(canvas);

const scenery = buildScenery();
const clouds = buildClouds();
const shotRequest = readShotRequest();

let state = createGameState();
let scoreAtSortieStart = 0;
let demo = demoPlane();
let time = 0;

if (shotRequest) {
  applyShotScene(state, shotRequest);
  if (shotRequest.shot === 'start') demo = state.plane;
} else {
  state.plane = demo;
}

function enterTitle() {
  state = createGameState();
  demo = demoPlane();
  state.plane = demo;
  scoreAtSortieStart = 0;
}

function beginSortie(index) {
  scoreAtSortieStart = state.score;
  startSortie(state, index);
  state.score = scoreAtSortieStart;
}

function handlePresses() {
  for (const code of takePresses()) {
    if (code === 'KeyM') {
      audio.setMuted(!audio.isMuted());
      continue;
    }
    audio.initAudio();
    if (state.screen === 'title' && (code === 'Enter' || code === 'Space' || code === 'MouseDown')) {
      beginSortie(0);
    } else if (state.screen === 'briefing' && (code === 'Enter' || code === 'Space' || code === 'MouseDown')) {
      launchSortie(state);
    } else if (state.screen === 'flying' && (code === 'KeyP' || code === 'Escape')) {
      state.screen = 'paused';
    } else if (state.screen === 'paused' && (code === 'KeyP' || code === 'Escape' || code === 'Enter')) {
      state.screen = 'flying';
    } else if (state.screen === 'debrief' && (code === 'Enter' || code === 'Space' || code === 'MouseDown')) {
      if (hasNextSortie(state)) beginSortie(state.missionIndex + 1);
      else enterTitle();
    } else if (state.screen === 'wrecked' && (code === 'KeyR' || code === 'Enter' || code === 'MouseDown')) {
      state.score = scoreAtSortieStart;
      beginSortie(state.missionIndex);
      launchSortie(state);
    }
  }
}

// The title-screen autopilot: a lazy circuit of the harbour that shows off
// the terrain while the player reads the menu.
function flyDemo(dt) {
  const target = { x: Math.sin(time * 0.05) * 950, y: 500 + Math.cos(time * 0.05) * 950 };
  const rel = bearingTo(demo, target).relative;
  const steering = {
    roll: Math.max(-0.7, Math.min(0.7, rel * 1.4)),
    pitch: Math.max(-0.4, Math.min(0.5, (150 - demo.alt) * 0.012)),
  };
  stepPlane(demo, steering, 0, dt);
  demo.throttle = 0.64;
  if (demo.crashed || demo.alt < elevationAt(demo.x, demo.y) + 3) demo = demoPlane();
  state.plane = demo;
}

function flyPlayer(dt) {
  const prev = { ...state.plane };
  const prevScreen = state.screen;
  const prevRing = state.nextRingIndex;
  stepPlane(state.plane, readSteering(), readThrottleDelta(), dt);
  directSortie(state, prev, dt);
  if (state.nextRingIndex !== prevRing) audio.playRingChime();
  if (prevScreen === 'flying' && state.screen === 'debrief') audio.playSuccess();
  if (prevScreen === 'flying' && state.screen === 'wrecked') audio.playCrash();
  audio.updateEngine(state.plane.thrust, state.plane.speed);
}

function guideFor(proj) {
  const mission = currentMission(state);
  let target = null;
  let label = '';
  const ring = state.rings[state.nextRingIndex];
  if (ring) {
    target = ring;
    label = 'RING';
  } else if (mission.kind === 'landing') {
    target = { x: RUNWAY.x, y: RUNWAY.y - RUNWAY.length / 2, alt: RUNWAY.elevation };
    label = 'RUNWAY';
  }
  if (!target) return null;
  const info = bearingTo(state.plane, target);
  const p = proj.project(target.x, target.y, target.alt ?? state.plane.alt);
  if (p && p.sx > 30 && p.sx < view.width - 30 && p.sy > 30 && p.sy < view.height - 30) {
    return { onScreen: true, sx: p.sx, sy: p.sy };
  }
  return {
    onScreen: false,
    angle: info.relative - Math.PI / 2,
    label: `${label} ${Math.round(info.distance)} m`,
  };
}

function overlays() {
  const mission = currentMission(state);
  if (state.screen === 'title') {
    drawOverlay(g, view, state, [
      { text: 'KESTREL SKIES' },
      { text: 'Island Ring Run — a harbour pilot\u2019s three sorties', color: '#cfe6f2' },
      { text: 'Thread the sky rings, mind your fuel, bring her home to the strip.' },
      { text: 'W/S throttle · Arrows pitch & roll · A/D roll · Mouse steers too' },
      { text: 'P pause · M mute · R retry after a wreck' },
      { text: 'Press ENTER or click to take off', color: '#ffe1a1', font: '700 17px system-ui, sans-serif' },
    ]);
  } else if (state.screen === 'briefing') {
    drawOverlay(g, view, state, [
      { text: mission.name },
      { text: mission.brief, color: '#cfe6f2' },
      { text: `Time ${mission.timeLimit}s · ${mission.ringCount} rings${mission.kind === 'landing' ? ' · then land' : ''} · Score so far ${state.score}` },
      { text: 'Press ENTER to fly', color: '#ffe1a1', font: '700 17px system-ui, sans-serif' },
    ]);
  } else if (state.screen === 'paused') {
    drawOverlay(g, view, state, [
      { text: 'PAUSED' },
      { text: 'The Kestrel holds her course. Press P to resume.' },
    ]);
  } else if (state.screen === 'debrief') {
    const lines = [
      { text: 'SORTIE COMPLETE' },
      { text: state.message, color: '#cfe6f2' },
      { text: `Score ${state.finalScore} · Sorties flown ${state.sortiesWon}` },
    ];
    if (shotRequest?.shot === 'end') {
      lines[0] = { text: 'ALL SORTIES COMPLETE' };
      lines.push({ text: 'Three sorties, one harbour, zero bent props worth mentioning.' });
    }
    lines.push({
      text: hasNextSortie(state) ? 'Press ENTER for the next sortie' : 'Press ENTER to return to the title',
      color: '#ffe1a1',
      font: '700 17px system-ui, sans-serif',
    });
    drawOverlay(g, view, state, lines, '#57d977');
  } else if (state.screen === 'wrecked') {
    drawOverlay(g, view, state, [
      { text: 'SORTIE LOST' },
      { text: state.message, color: '#ffb0a5' },
      { text: `The Kestrel took ${Math.round(state.plane.damage)}% damage. Score kept: ${scoreAtSortieStart}` },
      { text: 'Press R to fly the sortie again', color: '#ffe1a1', font: '700 17px system-ui, sans-serif' },
    ], '#ff6b5e');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotRequest) {
    time += dt;
    handlePresses();
    if (state.screen === 'title') flyDemo(dt);
    else if (state.screen === 'flying') flyPlayer(dt);
    for (const cloud of clouds) {
      cloud.x += cloud.drift * dt;
      if (cloud.x > 2300) cloud.x = -2300;
    }
  } else {
    time = 2.4; // frozen, composed frame for the maker's screenshots
    takePresses();
  }

  const proj = renderScene(g, view, {
    plane: state.plane,
    scenery,
    clouds,
    rings: state.screen === 'title' ? [] : state.rings,
    nextRingIndex: state.nextRingIndex,
    time,
  });
  if (state.screen === 'flying' || state.screen === 'paused') {
    drawHud(g, view, state, guideFor(proj));
  }
  overlays();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A still parked Kestrel should never sit with a dead stick: expose the
// state for the maker's own debugging in dev tools.
window.__kestrel = { get state() { return state; } };
