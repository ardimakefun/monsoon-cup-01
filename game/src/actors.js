// Articulated BIG 3D player models, team rings, stamina/press indicators, aim arrow, and storm soccer ball.

import * as THREE from 'three';
import { BALL_RADIUS, TEAMS } from './constants.js';

function createBallTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f9ff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0d1b2a';
  const spots = [
    [32, 32],
    [96, 64],
    [160, 32],
    [224, 64],
    [64, 102],
    [192, 102],
  ];
  for (const [sx, sy] of spots) {
    ctx.beginPath();
    ctx.arc(sx, sy, 17, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 56, 256, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(4, 10, 18, 0.36)');
  g.addColorStop(0.55, 'rgba(4, 10, 18, 0.16)');
  g.addColorStop(1.0, 'rgba(4, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function createPlayerMesh(player, teamDef, softShadowTex) {
  const root = new THREE.Group();
  const isGk = player.role === 'GK';
  const jerseyHex = isGk ? teamDef.keeper : teamDef.primary;

  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: teamDef.trim, roughness: 0.38 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: teamDef.shorts, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b494, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: player.index % 2 === 0 ? 0x1a1e29 : 0x4b2e1a,
    roughness: 0.8,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0c131d, roughness: 0.4 });

  // Soft feathered ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 16),
    new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, opacity: 1, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Team ring
  const teamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.74, 0.9, 24),
    new THREE.MeshBasicMaterial({
      color: jerseyHex,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  teamRing.rotation.x = -Math.PI * 0.5;
  teamRing.position.y = 0.03;
  root.add(teamRing);

  // Active controlled player ring
  const activeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.24, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd43b,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  activeRing.rotation.x = -Math.PI * 0.5;
  activeRing.position.y = 0.04;
  activeRing.visible = false;
  root.add(activeRing);

  // Press ring
  const pressRing = new THREE.Mesh(
    new THREE.RingGeometry(1.22, 1.48, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff4d4d,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pressRing.rotation.x = -Math.PI * 0.5;
  pressRing.position.y = 0.045;
  pressRing.visible = false;
  root.add(pressRing);

  // Aim direction triangle on pitch for controlled player
  const aimArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.72, 3),
    new THREE.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.88 }),
  );
  aimArrow.rotation.x = Math.PI * 0.5;
  aimArrow.position.set(0, 0.08, 1.65);
  aimArrow.visible = false;
  root.add(aimArrow);

  // Articulated big body group (scaled 1.28x so players read strongly on wide broadcast camera)
  const rig = new THREE.Group();
  rig.scale.setScalar(1.28);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.44), jerseyMat);
  torso.position.y = 1.44;
  torso.castShadow = true;
  rig.add(torso);

  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.46), trimMat);
  chestBand.position.y = 1.56;
  rig.add(chestBand);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 0.42), shortsMat);
  shorts.position.y = 0.9;
  shorts.castShadow = true;
  rig.add(shorts);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), skinMat);
  head.position.y = 2.12;
  head.castShadow = true;
  rig.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 2.15;
  rig.add(hair);

  // Limbs
  const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.26, 0.16, 0.36);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.2, 0.76, 0);
  const leftLeg = new THREE.Mesh(legGeo, trimMat);
  leftLeg.position.y = -0.34;
  leftLeg.castShadow = true;
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(0, -0.68, 0.05);
  leftLegPivot.add(leftLeg, leftBoot);
  rig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.2, 0.76, 0);
  const rightLeg = new THREE.Mesh(legGeo, trimMat);
  rightLeg.position.y = -0.34;
  rightLeg.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0, -0.68, 0.05);
  rightLegPivot.add(rightLeg, rightBoot);
  rig.add(rightLegPivot);

  const armGeo = new THREE.BoxGeometry(0.2, 0.64, 0.2);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.5, 1.76, 0);
  const leftArm = new THREE.Mesh(armGeo, jerseyMat);
  leftArm.position.y = -0.28;
  leftArmPivot.add(leftArm);
  rig.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.5, 1.76, 0);
  const rightArm = new THREE.Mesh(armGeo, jerseyMat);
  rightArm.position.y = -0.28;
  rightArmPivot.add(rightArm);
  rig.add(rightArmPivot);

  root.add(rig);

  return {
    root,
    rig,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    activeRing,
    pressRing,
    aimArrow,
  };
}

export function createActors(scene, sim) {
  const actorGroup = new THREE.Group();
  const playerViews = new Map();
  const softShadowTex = createSoftShadowTexture();

  for (const p of sim.homePlayers) {
    const view = createPlayerMesh(p, TEAMS.home, softShadowTex);
    playerViews.set(p.id, view);
    actorGroup.add(view.root);
  }
  for (const p of sim.awayPlayers) {
    const view = createPlayerMesh(p, TEAMS.away, softShadowTex);
    playerViews.set(p.id, view);
    actorGroup.add(view.root);
  }

  // Storm soccer ball + glow halo + airborne drop-line
  const ballGroup = new THREE.Group();
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS * 1.15, 18, 14),
    new THREE.MeshStandardMaterial({
      map: createBallTexture(),
      roughness: 0.25,
      emissive: 0x334455,
      emissiveIntensity: 0.35,
    }),
  );
  ballMesh.castShadow = true;
  ballGroup.add(ballMesh);

  const ballHalo = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_RADIUS * 1.75, 14, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffd43b,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ballGroup.add(ballHalo);
  actorGroup.add(ballGroup);

  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 16),
    new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, opacity: 1, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI * 0.5;
  ballShadow.position.y = 0.03;
  actorGroup.add(ballShadow);

  const dropLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  ]);
  const dropLine = new THREE.Line(
    dropLineGeo,
    new THREE.LineBasicMaterial({ color: 0x99f3ff, transparent: true, opacity: 0.55 }),
  );
  actorGroup.add(dropLine);

  scene.add(actorGroup);

  function sync(simulation, aimDirX, aimDirZ, elapsed) {
    const activePlayer = simulation.getActivePlayer();
    const all = [...simulation.homePlayers, ...simulation.awayPlayers];

    for (const p of all) {
      const view = playerViews.get(p.id);
      if (!view) continue;

      view.root.position.set(p.x, 0, p.z);
      view.rig.rotation.y = p.yaw;

      const speed = Math.hypot(p.vx, p.vz);
      const swing = speed > 0.35 ? Math.sin(p.stridePhase) * 0.65 : 0;
      view.leftLegPivot.rotation.x = swing;
      view.rightLegPivot.rotation.x = p.kickTimer > 0 ? -1.05 : -swing;
      view.leftArmPivot.rotation.x = -swing * 0.7;
      view.rightArmPivot.rotation.x = swing * 0.7;

      // Goalkeeper full-stretch dive pose with outstretched arms toward the ball
      if (p.diveTimer > 0) {
        view.rig.rotation.z = p.diveDir * 1.18;
        view.rig.position.y = 0.82;
        view.leftArmPivot.rotation.x = -2.75;
        view.rightArmPivot.rotation.x = -2.75;
        view.leftArmPivot.rotation.z = -p.diveDir * 0.25;
        view.rightArmPivot.rotation.z = p.diveDir * 0.25;
      } else {
        view.rig.rotation.z = 0;
        view.rig.position.y = 0;
        view.leftArmPivot.rotation.z = 0;
        view.rightArmPivot.rotation.z = 0;
      }

      const isActive = p === activePlayer;
      view.activeRing.visible = isActive;
      view.aimArrow.visible = isActive && simulation.phase === 'playing';
      if (isActive) {
        const aimAngle = Math.atan2(aimDirX, aimDirZ);
        view.aimArrow.position.set(Math.sin(aimAngle) * 1.65, 0.08, Math.cos(aimAngle) * 1.65);
        view.aimArrow.rotation.set(Math.PI * 0.5, 0, -aimAngle);
      }

      view.pressRing.visible = Boolean(p.pressRing);
      if (p.pressRing) {
        view.pressRing.scale.setScalar(1 + Math.sin(elapsed * 12) * 0.07);
      }
    }

    const b = simulation.ball;
    ballGroup.position.set(b.x, b.y, b.z);
    ballMesh.rotation.x += b.vz * 0.025;
    ballMesh.rotation.z -= b.vx * 0.025;
    ballHalo.material.color.setHex(b.againstWindKick ? 0xffc938 : 0x45e8ff);
    ballHalo.material.opacity = b.y > BALL_RADIUS + 0.3 ? 0.45 : 0.2;

    ballShadow.position.set(b.x, 0.03, b.z);
    const heightScale = Math.max(0.5, 1.0 - (b.y - BALL_RADIUS) * 0.06);
    ballShadow.scale.setScalar(heightScale);

    if (b.y > BALL_RADIUS + 0.35) {
      dropLine.visible = true;
      const posAttr = dropLine.geometry.getAttribute('position');
      posAttr.setXYZ(0, b.x, 0.04, b.z);
      posAttr.setXYZ(1, b.x, b.y, b.z);
      posAttr.needsUpdate = true;
    } else {
      dropLine.visible = false;
    }
  }

  return { sync };
}
