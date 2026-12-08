// Keyboard & mouse input controller with pitch-plane raycasting for pass/shot aiming.

import * as THREE from 'three';

export function createInputController(canvas, camera, onStart, onPause) {
  const keys = new Set();
  const mouseNdc = new THREE.Vector2(0.35, 0);
  const raycaster = new THREE.Raycaster();
  const pitchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3(10, 0, 0);

  let pendingKick = null;
  let switchRequested = false;

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    keys.add(code);

    if (code === 'Enter') {
      onStart();
    } else if (code === 'KeyP') {
      onPause();
    } else if (code === 'KeyQ') {
      switchRequested = true;
    } else if (code === 'KeyC') {
      pendingKick = 'loft';
    } else if (code === 'Space') {
      e.preventDefault();
      pendingKick = 'shoot';
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('mousemove', (e) => {
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) pendingKick = 'ground';
    if (e.button === 2) pendingKick = 'loft';
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  function sample(activePlayer) {
    let moveX = 0;
    let moveZ = 0;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;

    raycaster.setFromCamera(mouseNdc, camera);
    const hasHit = raycaster.ray.intersectPlane(pitchPlane, hitPoint);
    let aimDirX = activePlayer.attackDir;
    let aimDirZ = 0;
    if (hasHit) {
      const dx = hitPoint.x - activePlayer.x;
      const dz = hitPoint.z - activePlayer.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.2) {
        aimDirX = dx / dist;
        aimDirZ = dz / dist;
      }
    }

    const state = {
      moveX,
      moveZ,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      press: keys.has('KeyE'),
      kickKind: pendingKick,
      switchRequested,
      aimDirX,
      aimDirZ,
    };

    pendingKick = null;
    switchRequested = false;
    return state;
  }

  return { sample };
}
