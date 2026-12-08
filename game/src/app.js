// Three.js scene setup, wide broadcast camera, main simulation loop, and deterministic shot bootstrap.

import * as THREE from 'three';
import { createActors } from './actors.js';
import { MonsoonAudio } from './audio.js';
import { createHudController } from './hud.js';
import { createInputController } from './input.js';
import { MatchSimulation } from './match.js';
import { applyShotPreset } from './shots.js';
import { createStadium } from './stadium.js';
import { createMonsoonWeather } from './weather.js';

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1a2a, 0.0052);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 360);
camera.position.set(0, 31, 43);
camera.lookAt(0, 0, -2);

// Storm lighting: softer ambient + directional key so stadium pools of light stand out naturally
const hemi = new THREE.HemisphereLight(0x8bc9ff, 0x0b261e, 0.58);
scene.add(hemi);

const mainKey = new THREE.DirectionalLight(0xdaf2ff, 1.32);
mainKey.position.set(-24, 38, 22);
mainKey.castShadow = true;
mainKey.shadow.mapSize.set(1024, 1024);
mainKey.shadow.radius = 4;
mainKey.shadow.bias = -0.0005;
mainKey.shadow.camera.near = 5;
mainKey.shadow.camera.far = 120;
mainKey.shadow.camera.left = -45;
mainKey.shadow.camera.right = 45;
mainKey.shadow.camera.top = 34;
mainKey.shadow.camera.bottom = -34;
scene.add(mainKey);

const fillLight = new THREE.DirectionalLight(0x55b4ff, 0.48);
fillLight.position.set(32, 26, -24);
scene.add(fillLight);

const sim = new MatchSimulation(seedParam);
const stadium = createStadium(scene);
const weather = createMonsoonWeather(scene);
const actors = createActors(scene, sim);
const audio = new MonsoonAudio();

function handleStartOrRematch() {
  audio.unlock();
  if (sim.startPlay()) {
    audio.playWhistle();
  }
}

function handlePause() {
  sim.togglePause();
}

const hud = createHudController(handleStartOrRematch);
const inputCtrl = createInputController(canvas, camera, handleStartOrRematch, handlePause);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const camTargetPos = new THREE.Vector3(0, 31, 43);
const camTargetLook = new THREE.Vector3(0, 0, -2);
const camCurrentLook = new THREE.Vector3(0, 0, -2);

function updateBroadcastCamera(dt) {
  if (sim.phase === 'kickoff' || sim.phase === 'fulltime') {
    camTargetPos.set(0, 31, 43);
    camTargetLook.set(0, 0, -2.0);
  } else {
    const bx = Math.max(-18, Math.min(18, sim.ball.x * 0.58));
    const bz = Math.max(-6, Math.min(8, sim.ball.z * 0.32));
    camTargetPos.set(bx, 23.5, 32.5 + bz * 0.45);
    camTargetLook.set(bx * 1.12, 0.8, bz * 0.4);
  }
  const blend = Math.min(1, dt * 4.5);
  camera.position.lerp(camTargetPos, blend);
  camCurrentLook.lerp(camTargetLook, blend);
  camera.lookAt(camCurrentLook);
}

if (shotParam) {
  const preset = applyShotPreset(shotParam, sim);
  camera.position.set(preset.camPos.x, preset.camPos.y, preset.camPos.z);
  camera.lookAt(preset.camLook.x, preset.camLook.y, preset.camLook.z);
  for (let i = 0; i < preset.weatherWarmupSteps; i++) {
    weather.update(1 / 60, sim.windState, sim.ball, camera);
  }
  stadium.update(1.4, sim.crowdExcitement, sim.goalNetRipple, sim.windState.dirX);
  actors.sync(sim, 1, -0.25, 1.4);
  hud.update(sim, preset.pressActive);

  // Render settled frames for SwiftShader WebGL capture
  for (let f = 0; f < 3; f++) {
    renderer.render(scene, camera);
  }
  window.__MONSOON_READY = true;
} else {
  let lastTs = performance.now();
  let accumulator = 0;
  let elapsed = 0;
  const fixedDt = 1 / 120;

  function frame(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    elapsed += rawDt;

    const activePlayer = sim.getActivePlayer();
    const input = inputCtrl.sample(activePlayer);

    accumulator += rawDt;
    while (accumulator >= fixedDt) {
      const ev = sim.step(fixedDt, input);
      input.kickKind = null;
      input.switchRequested = false;

      if (ev.kicked) audio.playKick(ev.kicked);
      if (ev.whistle) audio.playWhistle();
      if (ev.goal) audio.playCrowdRoar();
      if (ev.bounced) weather.triggerBounceSplash(sim.ball.bouncePos.x, sim.ball.bouncePos.z);

      accumulator -= fixedDt;
    }

    audio.updateStorm(sim.windState.strength);
    updateBroadcastCamera(rawDt);
    weather.update(rawDt, sim.windState, sim.ball, camera);
    stadium.update(elapsed, sim.crowdExcitement, sim.goalNetRipple, sim.windState.dirX);
    actors.sync(sim, input.aimDirX, input.aimDirZ, elapsed);
    hud.update(sim, input.press);

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
