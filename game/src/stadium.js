// Tempest Bowl 3D stadium: storm sky dome, wet reflective pitch, LED boards, goals, stands, and floodlights.

import * as THREE from 'three';
import {
  CENTER_RADIUS,
  GOAL_BOX_DEPTH,
  GOAL_BOX_HALF_W,
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  PENALTY_DEPTH,
  PENALTY_HALF_W,
  PITCH_HALF_X,
  PITCH_HALF_Z,
} from './constants.js';
import { createRng } from './rng.js';

function createPitchTextures() {
  const w = 2048;
  const h = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d');

  // Wet storm turf stripes
  const stripes = 14;
  const stripeW = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0f4c36' : '#135940';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, h);
  }

  // Subtle wet darkening near center & touchlines
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.62);
  vig.addColorStop(0, 'rgba(30, 145, 115, 0.10)');
  vig.addColorStop(1, 'rgba(4, 22, 18, 0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Pitch markings
  const padX = 56;
  const padY = 48;
  const pitchW = w - padX * 2;
  const pitchH = h - padY * 2;
  const scaleX = pitchW / (PITCH_HALF_X * 2);
  const scaleZ = pitchH / (PITCH_HALF_Z * 2);

  const px = (x) => padX + (x + PITCH_HALF_X) * scaleX;
  const pz = (z) => padY + (z + PITCH_HALF_Z) * scaleZ;

  ctx.strokeStyle = 'rgba(232, 248, 255, 0.92)';
  ctx.lineWidth = 5;

  // Outer boundary & halfway line
  ctx.strokeRect(px(-PITCH_HALF_X), pz(-PITCH_HALF_Z), pitchW, pitchH);
  ctx.beginPath();
  ctx.moveTo(px(0), pz(-PITCH_HALF_Z));
  ctx.lineTo(px(0), pz(PITCH_HALF_Z));
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.ellipse(px(0), pz(0), CENTER_RADIUS * scaleX, CENTER_RADIUS * scaleZ, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8f8ff';
  ctx.beginPath();
  ctx.arc(px(0), pz(0), 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, 6-yard boxes, penalty spots, arcs, and corner arcs
  for (const side of [-1, 1]) {
    const lineX = side * PITCH_HALF_X;
    const penEdge = lineX - side * PENALTY_DEPTH;
    const boxEdge = lineX - side * GOAL_BOX_DEPTH;

    ctx.strokeRect(
      Math.min(px(lineX), px(penEdge)),
      pz(-PENALTY_HALF_W),
      Math.abs(px(lineX) - px(penEdge)),
      PENALTY_HALF_W * 2 * scaleZ,
    );
    ctx.strokeRect(
      Math.min(px(lineX), px(boxEdge)),
      pz(-GOAL_BOX_HALF_W),
      Math.abs(px(lineX) - px(boxEdge)),
      GOAL_BOX_HALF_W * 2 * scaleZ,
    );

    const spotX = lineX - side * 8.5;
    ctx.beginPath();
    ctx.arc(px(spotX), pz(0), 6, 0, Math.PI * 2);
    ctx.fill();

    // Corner arcs
    for (const cz of [-PITCH_HALF_Z, PITCH_HALF_Z]) {
      const startAng =
        side < 0
          ? cz < 0
            ? 0
            : -Math.PI * 0.5
          : cz < 0
            ? Math.PI * 0.5
            : Math.PI;
      ctx.beginPath();
      ctx.arc(px(lineX), pz(cz), 26, startAng, startAng + Math.PI * 0.5);
      ctx.stroke();
    }
  }

  // Soft satin roughness map: subtle wet grass variation without bright specular hotspots
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 512, 256);

  const rng = createRng(77);
  for (let i = 0; i < 42; i++) {
    const cx = rng.range(24, 488);
    const cy = rng.range(18, 238);
    const rx = rng.range(18, 52);
    const ry = rng.range(10, 26);
    const grad = rctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    grad.addColorStop(0, 'rgba(135, 135, 135, 0.55)');
    grad.addColorStop(1, 'rgba(200, 200, 200, 0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.ellipse(cx, cy, rx, ry, rng.range(0, Math.PI), 0, Math.PI * 2);
    rctx.fill();
  }

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 4;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  return { albedoTex, roughTex };
}

function createNetTexture(repeatX = 5, repeatY = 2.5) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Subtle woven mesh body so the net reads as real semi-transparent volume
  ctx.fillStyle = 'rgba(222, 236, 246, 0.22)';
  ctx.fillRect(0, 0, 256, 256);

  // Dense 16x16 cord grid with shadow backing + crisp white-silver twine
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(85, 104, 122, 0.52)';
  for (let i = 0; i <= 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i + 1, 0);
    ctx.lineTo(i + 1, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i + 1);
    ctx.lineTo(256, i + 1);
    ctx.stroke();
  }

  ctx.lineWidth = 2.8;
  ctx.strokeStyle = 'rgba(244, 250, 255, 0.92)';
  for (let i = 0; i <= 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Twine knots at cord intersections
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  for (let x = 0; x <= 256; x += 16) {
    for (let y = 0; y <= 256; y += 16) {
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function createBannerTexture(label, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#091422';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 18, 96);
  ctx.fillRect(494, 0, 18, 96);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFasciaSignTexture(title, subtitle, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a1626';
  ctx.fillRect(0, 0, 512, 112);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 104);
  ctx.fillStyle = accent;
  ctx.fillRect(4, 4, 16, 104);
  ctx.fillRect(492, 4, 16, 104);

  ctx.fillStyle = '#f2f9ff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 44 : 56);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 84);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudLayerTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const blobs = [
    [68, 76, 52, 28, 'rgba(18, 34, 54, 0.72)'],
    [128, 62, 66, 36, 'rgba(22, 42, 66, 0.78)'],
    [186, 78, 48, 26, 'rgba(18, 34, 54, 0.70)'],
    [128, 84, 72, 18, 'rgba(84, 134, 170, 0.25)'],
  ];
  for (const [bx, by, rx, ry, col] of blobs) {
    const g = ctx.createRadialGradient(bx, by, 4, bx, by, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(12, 24, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStormSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#040a14');
  grad.addColorStop(0.42, '#0b1a2d');
  grad.addColorStop(0.74, '#183450');
  grad.addColorStop(1.0, '#091422');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle distant horizon lightning shimmer (soft, moody, never a harsh flash)
  for (const [lx, ly, lr] of [
    [128, 152, 74],
    [392, 148, 68],
  ]) {
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, lr);
    lg.addColorStop(0, 'rgba(150, 218, 255, 0.16)');
    lg.addColorStop(1, 'rgba(18, 40, 64, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(lx, ly, lr * 1.4, lr * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layered dark storm cloud silhouettes + silver cloud undersides
  const rng = createRng(31);
  for (let i = 0; i < 30; i++) {
    const x = rng.range(0, 512);
    const y = rng.range(48, 170);
    const r = rng.range(42, 118);
    const isDark = i % 2 === 0;
    const cg = ctx.createRadialGradient(x, y, 4, x, y, r);
    cg.addColorStop(0, isDark ? 'rgba(22, 42, 66, 0.55)' : 'rgba(74, 118, 152, 0.24)');
    cg.addColorStop(1, 'rgba(12, 24, 40, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.9, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTubeBetween(pA, pB, radius, mat, segs = 12) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segs), mat);
  mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function buildNetPatch(p00, p10, p11, p01, segU, segV, sagVec, mat) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const bot = new THREE.Vector3().lerpVectors(p00, p10, v);
    const top = new THREE.Vector3().lerpVectors(p01, p11, v);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const pt = new THREE.Vector3().lerpVectors(bot, top, u);
      const sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      pt.addScaledVector(sagVec, sag);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(v, u);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function buildGoal(sideSign) {
  const group = new THREE.Group();
  const xFront = sideSign * PITCH_HALF_X;
  const visualH = GOAL_HEIGHT;
  const frontHalfW = GOAL_HALF_W;

  // Tapered & sloped-down rear silhouette (narrower & lower at the back than the mouth)
  const xTopBack = sideSign * (PITCH_HALF_X + 1.85);
  const xBotBack = sideSign * (PITCH_HALF_X + GOAL_DEPTH);
  const rearTopY = visualH - 0.90;
  const rearTopHalfW = GOAL_HALF_W - 0.80;
  const rearBotHalfW = GOAL_HALF_W - 0.55;

  const FBL = new THREE.Vector3(xFront, 0, -frontHalfW);
  const FBR = new THREE.Vector3(xFront, 0, frontHalfW);
  const FTL = new THREE.Vector3(xFront, visualH, -frontHalfW);
  const FTR = new THREE.Vector3(xFront, visualH, frontHalfW);
  const RTL = new THREE.Vector3(xTopBack, rearTopY, -rearTopHalfW);
  const RTR = new THREE.Vector3(xTopBack, rearTopY, rearTopHalfW);
  const RBL = new THREE.Vector3(xBotBack, 0.08, -rearBotHalfW);
  const RBR = new THREE.Vector3(xBotBack, 0.08, rearBotHalfW);

  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.22,
    metalness: 0.12,
    emissive: 0x1e2e3d,
    emissiveIntensity: 0.22,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0x9bb0c4,
    roughness: 0.42,
    metalness: 0.45,
  });
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c3a,
    roughness: 0.6,
    metalness: 0.4,
  });

  // Thick solid white cylindrical front posts + crossbar + corner joints + ground sockets
  const leftPost = buildTubeBetween(FBL, FTL, 0.28, postMat, 16);
  const rightPost = buildTubeBetween(FBR, FTR, 0.28, postMat, 16);
  const crossbar = buildTubeBetween(FTL, FTR, 0.28, postMat, 16);
  leftPost.castShadow = true;
  leftPost.receiveShadow = true;
  rightPost.castShadow = true;
  rightPost.receiveShadow = true;
  crossbar.castShadow = true;
  crossbar.receiveShadow = true;
  group.add(leftPost, rightPost, crossbar);

  const cornerGeo = new THREE.SphereGeometry(0.29, 14, 12);
  const socketGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.14, 14);
  for (const [topPt, botPt] of [
    [FTL, FBL],
    [FTR, FBR],
  ]) {
    const corner = new THREE.Mesh(cornerGeo, postMat);
    corner.position.copy(topPt);
    group.add(corner);

    const socket = new THREE.Mesh(socketGeo, socketMat);
    socket.position.set(botPt.x, 0.07, botPt.z);
    group.add(socket);
  }

  // Brushed-steel tapered rear stanchions & ground U-base
  const supportEdges = [
    [FTL, RTL],
    [FTR, RTR],
    [RTL, RBL],
    [RTR, RBR],
    [RTL, RTR],
    [FBL, RBL],
    [FBR, RBR],
    [RBL, RBR],
  ];
  for (const [a, b] of supportEdges) {
    group.add(buildTubeBetween(a, b, 0.11, stanchionMat, 10));
  }

  const makeNetMat = (repX, repY) =>
    new THREE.MeshStandardMaterial({
      map: createNetTexture(repX, repY),
      transparent: true,
      opacity: 0.90,
      roughness: 0.82,
      metalness: 0.05,
      emissive: 0x1d2d3a,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

  // Sloped downward tapered roof net
  const roofNet = buildNetPatch(
    FTL,
    FTR,
    RTR,
    RTL,
    8,
    12,
    new THREE.Vector3(0, -0.14, 0),
    makeNetMat(6, 1.8),
  );
  group.add(roofNet);

  // Sloped tapered back net (waves gently on goal ripple)
  const backNet = buildNetPatch(
    RTL,
    RTR,
    RBR,
    RBL,
    10,
    14,
    new THREE.Vector3(sideSign * 0.18, 0, 0),
    makeNetMat(6, 2.8),
  );
  group.add(backNet);

  // Inward-sloping left & right side nets
  const leftSideNet = buildNetPatch(
    FBL,
    RBL,
    RTL,
    FTL,
    8,
    8,
    new THREE.Vector3(0, 0, -0.08),
    makeNetMat(2.2, 2.8),
  );
  const rightSideNet = buildNetPatch(
    FBR,
    RBR,
    RTR,
    FTR,
    8,
    8,
    new THREE.Vector3(0, 0, 0.08),
    makeNetMat(2.2, 2.8),
  );
  group.add(leftSideNet, rightSideNet);

  return { group, backNet };
}

export function createStadium(scene) {
  const root = new THREE.Group();

  // Storm Sky Dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(220, 32, 20),
    new THREE.MeshBasicMaterial({ map: createStormSkyTexture(), side: THREE.BackSide }),
  );
  root.add(sky);

  // Dark wet outer stadium ground
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(165, 130),
    new THREE.MeshStandardMaterial({ color: 0x0b1520, roughness: 0.35, metalness: 0.15 }),
  );
  apron.rotation.x = -Math.PI * 0.5;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  root.add(apron);

  // Wet reflective pitch (soft satin sheen, zero harsh specular hotspot dots)
  const { albedoTex, roughTex } = createPitchTextures();
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_HALF_X * 2 + 4.4, PITCH_HALF_Z * 2 + 4.4),
    new THREE.MeshStandardMaterial({
      map: albedoTex,
      roughnessMap: roughTex,
      roughness: 0.78,
      metalness: 0.03,
    }),
  );
  pitch.rotation.x = -Math.PI * 0.5;
  pitch.receiveShadow = true;
  root.add(pitch);

  // Goals
  const leftGoal = buildGoal(-1);
  const rightGoal = buildGoal(1);
  root.add(leftGoal.group);
  root.add(rightGoal.group);

  // LED perimeter ad boards
  const labels = [
    ['TEMPEST BOWL', '#00cbb8'],
    ['WITH WIND +1', '#38d9ff'],
    ['AGAINST WIND +2', '#ff9f1c'],
    ['MONSOON CUP', '#00cbb8'],
    ['STORM ARENA', '#ff9f1c'],
  ];
  const boardGeo = new THREE.BoxGeometry(11.5, 1.55, 0.35);
  for (let i = 0; i < 5; i++) {
    const [text, accent] = labels[i];
    const mat = new THREE.MeshBasicMaterial({ map: createBannerTexture(text, accent) });
    const board = new THREE.Mesh(boardGeo, mat);
    board.position.set(-25 + i * 12.5, 0.85, -(PITCH_HALF_Z + 4.4));
    root.add(board);
  }
  const sideBoardGeo = new THREE.BoxGeometry(0.35, 1.55, 10.5);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const [text, accent] = labels[(j + (side > 0 ? 2 : 0)) % labels.length];
      const board = new THREE.Mesh(
        sideBoardGeo,
        new THREE.MeshBasicMaterial({ map: createBannerTexture(text, accent) }),
      );
      board.position.set(side * (PITCH_HALF_X + 6.4), 0.85, -13 + j * 26);
      root.add(board);
    }
  }

  // Stadium concrete stands (7 tightly stepped tiers on North, West & East + rear walls + club rail banners)
  const standMat = new THREE.MeshStandardMaterial({ color: 0x101926, roughness: 0.88 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b121c, roughness: 0.9 });
  const tierRows = [];

  for (let tier = 0; tier < 7; tier++) {
    const stepH = 1.2;
    const y = 0.6 + tier * 1.15;
    const northZ = -(PITCH_HALF_Z + 6.4 + tier * 1.75);
    const northTier = new THREE.Mesh(new THREE.BoxGeometry(92, stepH, 2.0), standMat);
    northTier.position.set(0, y, northZ);
    root.add(northTier);
    tierRows.push({
      axis: 'x',
      count: 82,
      y: y + stepH * 0.5,
      fixed: northZ,
      min: -43.5,
      max: 43.5,
      yaw: 0,
      block: 'north',
    });

    for (const side of [-1, 1]) {
      const sideX = side * (PITCH_HALF_X + 8.6 + tier * 1.75);
      const sideTier = new THREE.Mesh(new THREE.BoxGeometry(2.0, stepH, 54), standMat);
      sideTier.position.set(sideX, y, -1.5);
      root.add(sideTier);
      tierRows.push({
        axis: 'z',
        count: 50,
        y: y + stepH * 0.5,
        fixed: sideX,
        min: -26.0,
        max: 23.0,
        yaw: side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        block: side < 0 ? 'home' : 'away',
      });
    }
  }

  // Rear concrete stadium walls + upper fascia & readable tournament signage
  const northWallZ = -(PITCH_HALF_Z + 6.4 + 6 * 1.75 + 1.4);
  const sideWallX = PITCH_HALF_X + 8.6 + 6 * 1.75 + 1.4;
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(96, 9.6, 1.2), wallMat);
  northWall.position.set(0, 4.8, northWallZ);
  root.add(northWall);
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9.6, 58), wallMat);
    sideWall.position.set(side * sideWallX, 4.8, -1.5);
    root.add(sideWall);
  }

  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x0d1724, roughness: 0.65, metalness: 0.35 });
  const northFascia = new THREE.Mesh(new THREE.BoxGeometry(96, 2.8, 1.4), fasciaMat);
  northFascia.position.set(0, 10.6, northWallZ);
  root.add(northFascia);

  const northTealTrim = new THREE.Mesh(
    new THREE.BoxGeometry(47.5, 0.2, 1.5),
    new THREE.MeshBasicMaterial({ color: 0x00cbb8 }),
  );
  northTealTrim.position.set(-24, 12.1, northWallZ);
  const northAmberTrim = new THREE.Mesh(
    new THREE.BoxGeometry(47.5, 0.2, 1.5),
    new THREE.MeshBasicMaterial({ color: 0xff9f1c }),
  );
  northAmberTrim.position.set(24, 12.1, northWallZ);
  root.add(northTealTrim, northAmberTrim);

  for (const side of [-1, 1]) {
    const sideFascia = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 58), fasciaMat);
    sideFascia.position.set(side * sideWallX, 10.6, -1.5);
    root.add(sideFascia);

    const sideTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.2, 58),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0x00cbb8 : 0xff9f1c }),
    );
    sideTrim.position.set(side * sideWallX, 12.1, -1.5);
    root.add(sideTrim);
  }

  // Large readable MONSOON CUP / TEMPEST BOWL boards & ad banners behind top stands
  const northLeftBoard = new THREE.Mesh(
    new THREE.BoxGeometry(22, 3.0, 0.3),
    new THREE.MeshBasicMaterial({ map: createFasciaSignTexture('MONSOON CUP', '7v7 STORM SERIES', '#00cbb8') }),
  );
  northLeftBoard.position.set(-25.5, 11.1, northWallZ + 0.85);
  root.add(northLeftBoard);

  const northRightBoard = new THREE.Mesh(
    new THREE.BoxGeometry(22, 3.0, 0.3),
    new THREE.MeshBasicMaterial({ map: createFasciaSignTexture('TEMPEST BOWL', 'WIND +1 / AGAINST +2', '#ff9f1c') }),
  );
  northRightBoard.position.set(25.5, 11.1, northWallZ + 0.85);
  root.add(northRightBoard);

  for (const [bx, title, sub, acc] of [
    [-42.0, 'STORM 7v7', 'LIVE ARENA', '#38d9ff'],
    [0, 'MONSOON CUP', 'TEMPEST BOWL', '#00cbb8'],
    [42.0, 'GALE CUP', 'FLOODLIT NIGHT', '#ff9f1c'],
  ]) {
    const wingBoard = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 2.1, 0.3),
      new THREE.MeshBasicMaterial({ map: createFasciaSignTexture(title, sub, acc) }),
    );
    wingBoard.position.set(bx, 10.8, northWallZ + 0.85);
    root.add(wingBoard);
  }

  for (const side of [-1, 1]) {
    for (const [bz, title, sub, acc] of [
      [-17, 'MONSOON CUP', 'STORM SOCCER', '#00cbb8'],
      [-1.5, 'TEMPEST BOWL', 'OFFICIAL PITCH', '#ff9f1c'],
      [14, 'STORM ARENA', 'AGAINST WIND +2', '#38d9ff'],
    ]) {
      const sideBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 2.4, 13.5),
        new THREE.MeshBasicMaterial({ map: createFasciaSignTexture(title, sub, acc) }),
      );
      sideBoard.position.set(side * (sideWallX - 0.85), 11.0, bz);
      root.add(sideBoard);
    }
  }

  // Draped supporter rail banners on North, West (MONSOON), and East (TYPHOON) stands
  const northHomeBanner = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.15, 0.2),
    new THREE.MeshBasicMaterial({ map: createBannerTexture('MONSOON ULTRAS', '#00cbb8') }),
  );
  northHomeBanner.position.set(-22, 1.35, -(PITCH_HALF_Z + 5.3));
  root.add(northHomeBanner);

  const northAwayBanner = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.15, 0.2),
    new THREE.MeshBasicMaterial({ map: createBannerTexture('TYPHOON CREW', '#ff9f1c') }),
  );
  northAwayBanner.position.set(22, 1.35, -(PITCH_HALF_Z + 5.3));
  root.add(northAwayBanner);

  const westRailBanner = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 1.15, 13),
    new THREE.MeshBasicMaterial({ map: createBannerTexture('MONSOON END', '#00cbb8') }),
  );
  westRailBanner.position.set(-(PITCH_HALF_X + 7.5), 1.35, -1.5);
  root.add(westRailBanner);

  const eastRailBanner = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 1.15, 13),
    new THREE.MeshBasicMaterial({ map: createBannerTexture('TYPHOON END', '#ff9f1c') }),
  );
  eastRailBanner.position.set(PITCH_HALF_X + 7.5, 1.35, -1.5);
  root.add(eastRailBanner);

  // Packed, diverse, deterministic multi-part crowd (seeded PRNG)
  const crowdSlots = [];
  const armSlots = [];
  const scarfSlots = [];
  const flagSlots = [];
  const crowdRng = createRng(909);

  const homeTealPalette = [0x00cbb8, 0x16e8d4, 0x009e94, 0x4ff7e8, 0x0f766e, 0x2dd4bf, 0x0891b2];
  const awayAmberPalette = [0xff9f1c, 0xffb833, 0xf97316, 0xfacc15, 0xd97706, 0xfb923c, 0xea580c];
  const neutralPalette = [0xe2f1ff, 0x1e293b, 0x334155, 0x475569, 0x94a3b8, 0x2563eb, 0xdc2626, 0x10b981, 0x7c3aed, 0xf1f5f9];
  const skinPalette = [0xf5d0b5, 0xe8b896, 0xd69a72, 0xb97a52, 0x8d5524, 0x6b3e1f, 0x4a2a14];
  const hairPalette = [0x11151d, 0x241913, 0x3d281a, 0x5c3b24, 0x8c6239, 0xc9a86a, 0x9aa4b2, 0x00a896, 0xe08a1e];

  for (let rIdx = 0; rIdx < tierRows.length; rIdx++) {
    const row = tierRows[rIdx];
    const stagger = (rIdx % 2) * 0.22;
    for (let i = 0; i < row.count; i++) {
      if (crowdRng.chance(0.04)) continue; // 96% packed stands
      const t = i / Math.max(1, row.count - 1);
      const pos = row.min + (row.max - row.min) * t + stagger + crowdRng.range(-0.18, 0.18);
      const x = row.axis === 'x' ? pos : row.fixed + crowdRng.range(-0.24, 0.24);
      const z = row.axis === 'z' ? pos : row.fixed + crowdRng.range(-0.24, 0.24);

      let faction = 'neutral';
      if (row.block === 'home' || (row.block === 'north' && x < -4)) faction = 'home';
      else if (row.block === 'away' || (row.block === 'north' && x > 4)) faction = 'away';

      let shirtColor;
      if (faction === 'home') {
        shirtColor = crowdRng.chance(0.72) ? crowdRng.pick(homeTealPalette) : crowdRng.pick(neutralPalette);
      } else if (faction === 'away') {
        shirtColor = crowdRng.chance(0.72) ? crowdRng.pick(awayAmberPalette) : crowdRng.pick(neutralPalette);
      } else {
        const roll = crowdRng.next();
        if (roll < 0.34) shirtColor = crowdRng.pick(homeTealPalette);
        else if (roll < 0.68) shirtColor = crowdRng.pick(awayAmberPalette);
        else shirtColor = crowdRng.pick(neutralPalette);
      }

      const standing = crowdRng.chance(0.58);
      const hScale = standing ? crowdRng.range(0.95, 1.24) : crowdRng.range(0.72, 0.88);
      const wScale = crowdRng.range(0.84, 1.16);
      const baseY = row.y + (standing ? 0.42 * hScale : 0.24 * hScale);
      const yaw = row.yaw + crowdRng.range(-0.22, 0.22);
      const phase = crowdRng.range(0, Math.PI * 2);

      const slotIdx = crowdSlots.length;
      crowdSlots.push({
        x,
        y: baseY,
        z,
        yaw,
        hScale,
        wScale,
        phase,
        shirtColor,
        skinColor: crowdRng.pick(skinPalette),
        hairColor: crowdRng.pick(hairPalette),
      });

      if (standing && crowdRng.chance(0.32)) {
        const twoArms = crowdRng.chance(0.55);
        armSlots.push({ slotIdx, side: -1, tilt: crowdRng.range(0.25, 0.55), shirtColor });
        if (twoArms) {
          armSlots.push({ slotIdx, side: 1, tilt: crowdRng.range(0.25, 0.55), shirtColor });
        }
      }

      if (standing && faction !== 'neutral' && crowdRng.chance(0.09)) {
        const scarfColor = faction === 'home' ? 0x1ff5de : 0xffb72b;
        scarfSlots.push({ slotIdx, color: scarfColor });
      } else if (standing && faction !== 'neutral' && crowdRng.chance(0.065)) {
        const flagColor = faction === 'home' ? 0x00e5cf : 0xffa61a;
        flagSlots.push({
          slotIdx,
          color: flagColor,
          tiltMag: crowdRng.range(0.24, 0.42),
          swayPhase: crowdRng.range(0, Math.PI * 2),
        });
      }
    }
  }

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();

  const torsoMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.62, 0.84, 0.38),
    new THREE.MeshStandardMaterial({ roughness: 0.72 }),
    crowdSlots.length,
  );
  const headMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.23, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.65 }),
    crowdSlots.length,
  );
  const hairMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.245, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    crowdSlots.length,
  );

  const armMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.15, 0.62, 0.15),
    new THREE.MeshStandardMaterial({ roughness: 0.7 }),
    Math.max(1, armSlots.length),
  );
  const scarfMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.18, 0.19, 0.06),
    new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0x102028, emissiveIntensity: 0.2 }),
    Math.max(1, scarfSlots.length),
  );
  const flagPoleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6),
    new THREE.MeshStandardMaterial({ color: 0xdce8f2, roughness: 0.4, metalness: 0.4 }),
    Math.max(1, flagSlots.length),
  );
  const flagClothMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.08, 0.70),
    new THREE.MeshStandardMaterial({
      roughness: 0.55,
      emissive: 0x16242c,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    }),
    Math.max(1, flagSlots.length),
  );

  for (let i = 0; i < crowdSlots.length; i++) {
    const s = crowdSlots[i];
    colorObj.setHex(s.shirtColor);
    torsoMesh.setColorAt(i, colorObj);
    colorObj.setHex(s.skinColor);
    headMesh.setColorAt(i, colorObj);
    colorObj.setHex(s.hairColor);
    hairMesh.setColorAt(i, colorObj);
  }
  for (let i = 0; i < armSlots.length; i++) {
    colorObj.setHex(armSlots[i].shirtColor);
    armMesh.setColorAt(i, colorObj);
  }
  for (let i = 0; i < scarfSlots.length; i++) {
    colorObj.setHex(scarfSlots[i].color);
    scarfMesh.setColorAt(i, colorObj);
  }
  for (let i = 0; i < flagSlots.length; i++) {
    colorObj.setHex(flagSlots[i].color);
    flagClothMesh.setColorAt(i, colorObj);
  }

  for (const m of [torsoMesh, headMesh, hairMesh, armMesh, scarfMesh, flagClothMesh]) {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  root.add(torsoMesh, headMesh, hairMesh);
  if (armSlots.length > 0) root.add(armMesh);
  if (scarfSlots.length > 0) root.add(scarfMesh);
  if (flagSlots.length > 0) root.add(flagPoleMesh, flagClothMesh);

  function syncCrowdMatrices(elapsed, crowdExcitement, windDirX = 1) {
    const bounceAmp = 0.06 + crowdExcitement * 0.46;
    const bounceFreq = 4.2 + crowdExcitement * 6.5;

    for (let i = 0; i < crowdSlots.length; i++) {
      const s = crowdSlots[i];
      const hop = Math.max(0, Math.sin(elapsed * bounceFreq + s.phase)) * bounceAmp;
      const curY = s.y + hop;

      dummy.position.set(s.x, curY, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(s.wScale, s.hScale, s.wScale);
      dummy.updateMatrix();
      torsoMesh.setMatrixAt(i, dummy.matrix);

      const headY = curY + 0.56 * s.hScale;
      dummy.position.set(s.x, headY, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      headMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, headY + 0.03, s.z);
      dummy.updateMatrix();
      hairMesh.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < armSlots.length; i++) {
      const a = armSlots[i];
      const s = crowdSlots[a.slotIdx];
      const hop = Math.max(0, Math.sin(elapsed * bounceFreq + s.phase)) * bounceAmp;
      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const localX = a.side * 0.38 * s.wScale;
      dummy.position.set(s.x + localX * cosY, s.y + hop + 0.58 * s.hScale, s.z - localX * sinY);
      dummy.rotation.set(0, s.yaw, -a.side * a.tilt);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armMesh.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < scarfSlots.length; i++) {
      const sc = scarfSlots[i];
      const s = crowdSlots[sc.slotIdx];
      const hop = Math.max(0, Math.sin(elapsed * bounceFreq + s.phase)) * bounceAmp;
      dummy.position.set(s.x, s.y + hop + 0.96 * s.hScale, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      scarfMesh.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < flagSlots.length; i++) {
      const f = flagSlots[i];
      const s = crowdSlots[f.slotIdx];
      const hop = Math.max(0, Math.sin(elapsed * bounceFreq + s.phase)) * bounceAmp;
      const poleTiltZ = -windDirX * (f.tiltMag + Math.sin(elapsed * 3.5 + f.swayPhase) * 0.06);
      const cosY = Math.cos(s.yaw);
      const sinY = Math.sin(s.yaw);
      const offsetX = 0.34;
      const px = s.x + offsetX * cosY;
      const pz = s.z - offsetX * sinY;
      const basePoleY = s.y + hop + 0.35 * s.hScale;

      dummy.position.set(
        px - Math.sin(poleTiltZ) * 1.15,
        basePoleY + Math.cos(poleTiltZ) * 1.15,
        pz,
      );
      dummy.rotation.set(0, 0, poleTiltZ);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      flagPoleMesh.setMatrixAt(i, dummy.matrix);

      // Flag cloth mounted near top of pole, streaming horizontally with windDirX
      const topX = px - Math.sin(poleTiltZ) * 1.95;
      const topY = basePoleY + Math.cos(poleTiltZ) * 1.95;
      dummy.position.set(topX + windDirX * 0.54, topY, pz);
      dummy.rotation.set(0, Math.sin(elapsed * 5 + f.swayPhase) * 0.14, poleTiltZ * 0.45);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      flagClothMesh.setMatrixAt(i, dummy.matrix);
    }

    for (const m of [torsoMesh, headMesh, hairMesh, armMesh, scarfMesh, flagPoleMesh, flagClothMesh]) {
      m.instanceMatrix.needsUpdate = true;
    }

    // Orient upper-rim pennant flags with windDirX
    if (rimFlagSlots.length > 0) {
      for (let i = 0; i < rimFlagSlots.length; i++) {
        const rf = rimFlagSlots[i];
        const leanZ = -windDirX * (0.18 + Math.sin(elapsed * 3.2 + rf.phase) * 0.05);
        dummy.position.set(rf.x, rf.y + 0.9, rf.z);
        dummy.rotation.set(0, 0, leanZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rimPoleMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(rf.x + windDirX * 0.44, rf.y + 1.45, rf.z);
        dummy.rotation.set(0, Math.sin(elapsed * 5.2 + rf.phase) * 0.14, leanZ * 0.4);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rimClothMesh.setMatrixAt(i, dummy.matrix);
      }
      rimPoleMesh.instanceMatrix.needsUpdate = true;
      rimClothMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Small pennant flags along the upper lip of the North, West, and East stands
  const rimFlagSlots = [];
  const rimColors = [0x00cbb8, 0xff9f1c, 0x38d9ff, 0xe8f6ff];
  for (let i = 0; i < 21; i++) {
    const rx = -44 + i * 4.4;
    rimFlagSlots.push({
      x: rx,
      y: 12.2,
      z: northWallZ,
      color: rimColors[i % rimColors.length],
      phase: i * 0.45,
    });
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      rimFlagSlots.push({
        x: side * sideWallX,
        y: 12.2,
        z: -24 + j * 7.2,
        color: side < 0 ? (j % 2 === 0 ? 0x00cbb8 : 0x38d9ff) : (j % 2 === 0 ? 0xff9f1c : 0xffd43b),
        phase: j * 0.6 + (side > 0 ? 1.5 : 0),
      });
    }
  }
  const rimPoleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6),
    new THREE.MeshStandardMaterial({ color: 0xbfd4e6, roughness: 0.4, metalness: 0.5 }),
    rimFlagSlots.length,
  );
  const rimClothMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.95, 0.56),
    new THREE.MeshStandardMaterial({
      roughness: 0.55,
      emissive: 0x16242c,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    }),
    rimFlagSlots.length,
  );
  for (let i = 0; i < rimFlagSlots.length; i++) {
    colorObj.setHex(rimFlagSlots[i].color);
    rimClothMesh.setColorAt(i, colorObj);
  }
  if (rimClothMesh.instanceColor) rimClothMesh.instanceColor.needsUpdate = true;
  root.add(rimPoleMesh, rimClothMesh);

  syncCrowdMatrices(1.4, 0.35);

  // Distant city skyline silhouettes + faint beacon strips + layered storm cloud banks behind the stadium
  const skyRng = createRng(707);
  const skylineSlots = [];
  for (let i = 0; i < 34; i++) {
    const sx = -96 + i * 5.8 + skyRng.range(-1.4, 1.4);
    const sz = skyRng.range(-92, -62);
    const sw = skyRng.range(3.8, 7.6);
    const sd = skyRng.range(4.0, 7.5);
    const sh = skyRng.range(16, 36);
    skylineSlots.push({ x: sx, z: sz, w: sw, d: sd, h: sh, color: [0x112033, 0x162940, 0x1b324c][i % 3] });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const sx = side * skyRng.range(74, 96);
      const sz = -52 + i * 7.8 + skyRng.range(-1.5, 1.5);
      skylineSlots.push({
        x: sx,
        z: sz,
        w: skyRng.range(4.2, 7.0),
        d: skyRng.range(4.2, 7.0),
        h: skyRng.range(16, 30),
        color: [0x112033, 0x162940, 0x1b324c][i % 3],
      });
    }
  }

  const cityMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    skylineSlots.length,
  );
  const beaconMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 0.35, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48 }),
    skylineSlots.length,
  );
  for (let i = 0; i < skylineSlots.length; i++) {
    const b = skylineSlots[i];
    dummy.position.set(b.x, b.h * 0.5 - 2, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    cityMesh.setMatrixAt(i, dummy.matrix);
    colorObj.setHex(b.color);
    cityMesh.setColorAt(i, colorObj);

    dummy.position.set(b.x, b.h - 2.3, b.z + b.d * 0.42);
    dummy.scale.set(b.w * 0.55, 0.5, 0.5);
    dummy.updateMatrix();
    beaconMesh.setMatrixAt(i, dummy.matrix);
    colorObj.setHex(i % 3 === 0 ? 0xffc878 : 0x72d4ff);
    beaconMesh.setColorAt(i, colorObj);
  }
  cityMesh.instanceMatrix.needsUpdate = true;
  beaconMesh.instanceMatrix.needsUpdate = true;
  if (cityMesh.instanceColor) cityMesh.instanceColor.needsUpdate = true;
  if (beaconMesh.instanceColor) beaconMesh.instanceColor.needsUpdate = true;
  root.add(cityMesh, beaconMesh);

  const cloudTex = createCloudLayerTexture();
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 10; i++) {
    const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(54, 24), cloudMat);
    cloudPlane.position.set(-76 + i * 17, 22 + (i % 3) * 3.5, -68 - (i % 2) * 18);
    root.add(cloudPlane);
  }

  // Visible corner floodlight towers + soft halos, feathered volumetric beams & elliptical pitch light pools
  function createRadialGlowTexture(r, g, b) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 0.95)`);
    grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.42)`);
    grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.12)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBeamFalloffTexture(r, g, b) {
    const w = 128;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      const t = y / (h - 1);
      const falloffY = Math.pow(1 - t, 2.2);
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const featherX = Math.pow(Math.sin(Math.PI * u), 2.1);
        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = Math.round(255 * falloffY * featherX);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createLampBankTexture(bulbHex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#122030';
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillStyle = bulbHex;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillRect(5 + col * 14, 4 + row * 13, 10, 9);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildFeatheredBeamMesh(topW, botW, length, mat) {
    const positions = new Float32Array([
      -topW * 0.5, 0, 0,
      topW * 0.5, 0, 0,
      -botW * 0.5, -length, 0,
      botW * 0.5, -length, 0,
    ]);
    const uvs = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex([0, 2, 1, 1, 2, 3]);

    const group = new THREE.Group();
    const p1 = new THREE.Mesh(geo, mat);
    const p2 = new THREE.Mesh(geo, mat);
    p2.rotation.y = Math.PI * 0.5;
    group.add(p1, p2);
    return group;
  }

  const towerMat = new THREE.MeshStandardMaterial({ color: 0x26384d, metalness: 0.55, roughness: 0.42 });
  const braceMat = new THREE.MeshStandardMaterial({ color: 0x45607a, metalness: 0.6, roughness: 0.35 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x101c2a, metalness: 0.5, roughness: 0.4 });

  const coolGlowTex = createRadialGlowTexture(195, 234, 255);
  const warmGlowTex = createRadialGlowTexture(255, 235, 198);
  const coolBeamTex = createBeamFalloffTexture(185, 228, 255);
  const warmBeamTex = createBeamFalloffTexture(255, 232, 192);
  const coolBankMat = new THREE.MeshBasicMaterial({ map: createLampBankTexture('#dff5ff') });
  const warmBankMat = new THREE.MeshBasicMaterial({ map: createLampBankTexture('#fff4de') });

  const floodCorners = [
    { fx: -47, fz: -40, px: -18, pz: -7, hex: 0xcbeeff, glowTex: coolGlowTex, beamTex: coolBeamTex, bankMat: coolBankMat },
    { fx: 47, fz: -40, px: 18, pz: -7, hex: 0xfff0d4, glowTex: warmGlowTex, beamTex: warmBeamTex, bankMat: warmBankMat },
    { fx: -47, fz: 26, px: -18, pz: 7, hex: 0xcbeeff, glowTex: coolGlowTex, beamTex: coolBeamTex, bankMat: coolBankMat },
    { fx: 47, fz: 26, px: 18, pz: 7, hex: 0xfff0d4, glowTex: warmGlowTex, beamTex: warmBeamTex, bankMat: warmBankMat },
  ];

  for (const fc of floodCorners) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 17.6, 8), towerMat);
    tower.position.set(fc.fx, 8.8, fc.fz);
    root.add(tower);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.55, 8), braceMat);
    collar.position.set(fc.fx, 17.2, fc.fz);
    root.add(collar);

    const headGroup = new THREE.Group();
    headGroup.position.set(fc.fx, 18.0, fc.fz);
    headGroup.lookAt(fc.px, 0, fc.pz);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 0.9), housingMat);
    headGroup.add(housing);

    const lampFace = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.9), fc.bankMat);
    lampFace.position.z = 0.47;
    headGroup.add(lampFace);

    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({
        map: fc.glowTex,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    halo.position.z = 0.65;
    headGroup.add(halo);
    root.add(headGroup);

    // Feathered volumetric falloff beam spreading softly toward quadrant pool
    const beamMat = new THREE.MeshBasicMaterial({
      map: fc.beamTex,
      transparent: true,
      opacity: 0.27,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = buildFeatheredBeamMesh(3.4, 26, 38, beamMat);
    beam.position.set(fc.fx, 18.0, fc.fz);
    beam.lookAt(fc.px, 0, fc.pz);
    beam.rotateX(-Math.PI * 0.5);
    root.add(beam);

    // Elliptical pool of light on the pitch
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshBasicMaterial({
        map: fc.glowTex,
        transparent: true,
        opacity: 0.17,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(fc.px, 0.015, fc.pz);
    root.add(pool);

    const spotPoint = new THREE.PointLight(fc.hex, 4.2, 62, 1.5);
    spotPoint.position.set(fc.px, 20.0, fc.pz);
    root.add(spotPoint);
  }

  scene.add(root);

  function update(elapsed, crowdExcitement, goalNetRipple, windDirX = 1) {
    syncCrowdMatrices(elapsed, crowdExcitement, windDirX);

    leftGoal.backNet.position.x = -Math.sin(elapsed * 26) * 0.22 * goalNetRipple.home;
    rightGoal.backNet.position.x = Math.sin(elapsed * 26) * 0.22 * goalNetRipple.away;
  }

  return { update };
}
