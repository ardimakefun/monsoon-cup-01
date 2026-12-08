// Monsoon rain streaks (tilted by real wind), wet-pitch splash rings, and glowing bent ball trail.

import * as THREE from 'three';
import { BALL_RADIUS, PITCH_HALF_X, PITCH_HALF_Z } from './constants.js';
import { createRng } from './rng.js';

const RAIN_COUNT = 410;
const SPLASH_COUNT = 42;
const TRAIL_MAX = 38;

export function createMonsoonWeather(scene) {
  const rng = createRng(404);
  const group = new THREE.Group();

  // 1. Angled 3D rain streaks (thin, NormalBlending, kept away from foreground lens)
  const rainGeo = new THREE.PlaneGeometry(0.03, 1.7);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xc2ecff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rainMesh.frustumCulled = false;

  const drops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    drops.push({
      x: rng.range(-48, 48),
      y: rng.range(0.5, 34),
      z: rng.range(-28, 22),
      speed: rng.range(26, 36),
      scaleY: rng.range(0.85, 1.3),
    });
  }
  group.add(rainMesh);

  // 2. Subtle wet-pitch splash rings with per-ring age fade
  const splashGeo = new THREE.RingGeometry(0.10, 0.16, 16);
  const splashes = [];
  for (let i = 0; i < SPLASH_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbcecff,
      transparent: true,
      opacity: 0.20,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(splashGeo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    const sx = rng.range(-PITCH_HALF_X, PITCH_HALF_X);
    const sz = rng.range(-PITCH_HALF_Z, PITCH_HALF_Z);
    mesh.position.set(sx, 0.03, sz);
    group.add(mesh);

    splashes.push({
      mesh,
      age: rng.range(0, 1),
      speed: rng.range(1.6, 2.7),
      maxScale: rng.range(0.7, 1.1),
    });
  }

  // 3. Glowing bent ball trail (instanced spheres + continuous tube segments)
  const trailSphereGeo = new THREE.SphereGeometry(0.42, 12, 10);
  const trailSphereMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const trailSpheres = new THREE.InstancedMesh(trailSphereGeo, trailSphereMat, TRAIL_MAX);
  trailSpheres.frustumCulled = false;
  group.add(trailSpheres);

  const trailSegGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 8);
  const trailSegMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const trailSegs = new THREE.InstancedMesh(trailSegGeo, trailSegMat, TRAIL_MAX - 1);
  trailSegs.frustumCulled = false;
  group.add(trailSegs);

  // 4. Ball bounce splash ring burst
  const bounceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.56, 20),
    new THREE.MeshBasicMaterial({
      color: 0x7df5ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  bounceRing.rotation.x = -Math.PI * 0.5;
  bounceRing.position.y = 0.04;
  group.add(bounceRing);
  let bounceTimer = 0;

  scene.add(group);

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  const upVec = new THREE.Vector3(0, 1, 0);
  const segDir = new THREE.Vector3();
  const segQuat = new THREE.Quaternion();

  function triggerBounceSplash(x, z) {
    bounceRing.position.set(x, 0.04, z);
    bounceTimer = 0.35;
  }

  function update(dt, windState, ball, camera) {
    const windVelX = windState.dirX * windState.strength * 8.5;
    const tiltAngle = Math.atan2(windVelX, 28);

    // Update rain streaks tilted along wind direction
    for (let i = 0; i < RAIN_COUNT; i++) {
      const d = drops[i];
      d.y -= d.speed * dt;
      d.x += windVelX * dt;
      d.z += windState.crossSwirl * windState.strength * 1.4 * dt;

      if (d.y < 0.2) {
        d.y = 33.5;
        d.x = ((d.x + 48) % 96 + 96) % 96 - 48;
      }
      if (d.x > 48) d.x -= 96;
      if (d.x < -48) d.x += 96;
      if (d.z > 22) d.z -= 50;
      if (d.z < -28) d.z += 50;

      dummy.position.set(d.x, d.y, d.z);
      // Positive rotation.z tilts top-left to bottom-right (\) when wind blows +X (right).
      dummy.rotation.set(0, 0, tiltAngle);
      if (camera) {
        dummy.rotation.y = Math.atan2(camera.position.x - d.x, camera.position.z - d.z) * 0.32;
      }
      dummy.scale.set(1, d.scaleY * (1 + windState.strength * 0.12), 1);
      dummy.updateMatrix();
      rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;

    // Update pitch splashes with expanding scale and fading opacity
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const s = splashes[i];
      s.age += s.speed * dt;
      if (s.age >= 1) {
        s.age -= 1;
      }
      const scale = 0.25 + s.age * s.maxScale;
      s.mesh.scale.setScalar(scale);
      s.mesh.material.opacity = 0.20 * (1 - s.age);
    }

    // Bounce ring animation
    if (bounceTimer > 0) {
      bounceTimer = Math.max(0, bounceTimer - dt);
      const p = 1 - bounceTimer / 0.35;
      bounceRing.scale.setScalar(0.8 + p * 2.5);
      bounceRing.material.opacity = (1 - p) * 0.75;
    } else {
      bounceRing.material.opacity = 0;
    }

    // Update glowing bent ball trail
    const trail = ball.trail ?? [];
    const count = Math.min(TRAIL_MAX, trail.length);

    for (let i = 0; i < TRAIL_MAX; i++) {
      if (i < count) {
        const pt = trail[trail.length - count + i];
        const frac = (i + 1) / count;
        const r = 0.24 + frac * 0.78;
        dummy.position.set(pt.x, Math.max(BALL_RADIUS * 0.85, pt.y), pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(r);
        dummy.updateMatrix();
        trailSpheres.setMatrixAt(i, dummy.matrix);

        if (pt.againstWind) {
          colorObj.setHex(0xffc938).lerp(new THREE.Color(0xff6b1a), 1 - frac);
        } else {
          colorObj.setHex(0x6bf7ff).lerp(new THREE.Color(0x00a8ff), 1 - frac);
        }
        colorObj.multiplyScalar(0.45 + frac * 0.75);
        trailSpheres.setColorAt(i, colorObj);
      } else {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        trailSpheres.setMatrixAt(i, dummy.matrix);
      }
    }
    trailSpheres.instanceMatrix.needsUpdate = true;
    if (trailSpheres.instanceColor) trailSpheres.instanceColor.needsUpdate = true;

    for (let i = 0; i < TRAIL_MAX - 1; i++) {
      if (i < count - 1) {
        const a = trail[trail.length - count + i];
        const b = trail[trail.length - count + i + 1];
        const frac = (i + 1) / count;
        segDir.set(b.x - a.x, b.y - a.y, b.z - a.z);
        const len = segDir.length();
        if (len > 0.001) {
          segDir.normalize();
          segQuat.setFromUnitVectors(upVec, segDir);
          dummy.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
          dummy.quaternion.copy(segQuat);
          const thickness = 0.35 + frac * 0.85;
          dummy.scale.set(thickness, len, thickness);
          dummy.updateMatrix();
          trailSegs.setMatrixAt(i, dummy.matrix);

          if (b.againstWind) {
            colorObj.setHex(0xffb830);
          } else {
            colorObj.setHex(0x36ebff);
          }
          colorObj.multiplyScalar(0.4 + frac * 0.7);
          trailSegs.setColorAt(i, colorObj);
          continue;
        }
      }
      dummy.position.set(0, -50, 0);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      trailSegs.setMatrixAt(i, dummy.matrix);
    }
    trailSegs.instanceMatrix.needsUpdate = true;
    if (trailSegs.instanceColor) trailSegs.instanceColor.needsUpdate = true;
  }

  return { update, triggerBounceSplash };
}
