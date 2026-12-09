import * as THREE from 'three';
import {
  makeBotanicalLeafAtlas,
  LEAF_ATLAS_COLS,
  LEAF_ATLAS_ROWS,
  LEAF_TILE_COUNT,
} from './konoha.js';

function makeTileLeafGeo(tileIdx) {
  const geo = new THREE.PlaneGeometry(0.22, 0.18, 4, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / 0.11;
    const ny = pos.getY(i) / 0.09;
    pos.setZ(i, ny * ny * 0.015 - nx * nx * 0.011);
  }
  geo.computeVertexNormals();

  const col = tileIdx % LEAF_ATLAS_COLS;
  const row = Math.floor(tileIdx / LEAF_ATLAS_COLS);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = 0.015 + uv.getX(i) * 0.97;
    const v = 0.015 + uv.getY(i) * 0.97;
    uv.setXY(i, (col + u) / LEAF_ATLAS_COLS, ((LEAF_ATLAS_ROWS - 1 - row) + v) / LEAF_ATLAS_ROWS);
  }
  return geo;
}

const TRAIL_LEAF_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TRAIL_LEAF_FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uColor;
  uniform vec3 uSunDir;
  uniform float uOpacity;
  uniform float uNightMix;
  uniform float uWilt;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorldPos;
  void main() {
    vec4 tex = texture2D(uTex, vUv);
    float a = smoothstep(0.30, 0.64, tex.a) * uOpacity;
    if (a < 0.01) discard;

    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float shade = (0.78 + tex.r * 0.30) * mix(0.78, 1.04, tex.b);
    float lit = clamp(dot(N, L) * 0.30 + 0.86, 0.62, 1.12);
    vec3 col = uColor * shade * lit;

    // Back-lit glow when the sun is behind the leaf
    float back = pow(clamp(-dot(V, L), 0.0, 1.0), 1.6) * abs(dot(N, L));
    col += uColor * vec3(1.0, 1.0, 0.6) * back * 0.30 * (1.0 - uNightMix);

    // Leaves lying on the ground slowly dry out: warmer, browner, a little darker
    col = mix(col, col * vec3(1.28, 0.86, 0.46), uWilt);
    col *= 1.0 - uWilt * 0.16;

    float edge = 1.0 - smoothstep(0.55, 0.95, tex.a);
    col = mix(col, col * vec3(0.78, 0.86, 0.80), edge * 0.32);
    col = mix(col, col * vec3(0.40, 0.54, 0.82), uNightMix * 0.75);
    gl_FragColor = vec4(col, a);
  }
`;

const RIPPLE_FRAG = /* glsl */ `
  uniform float uAge;      // 0..1
  uniform float uStrength;
  uniform float uNight;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float front = uAge;
    float ring = smoothstep(0.16, 0.0, abs(r - front)) ;
    float ring2 = smoothstep(0.10, 0.0, abs(r - front * 0.72)) * 0.55;
    float fade = (1.0 - uAge) * (1.0 - uAge);
    float inside = 1.0 - smoothstep(0.92, 1.0, r);
    float a = (ring + ring2) * fade * inside * uStrength;
    vec3 col = mix(vec3(0.86, 0.98, 0.95), vec3(0.55, 0.85, 0.95), uNight);
    gl_FragColor = vec4(col, a * 0.8);
  }
`;
const RIPPLE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Pooled falling & swirling botanical leaf trail system for Konoha:
 * - 'leaf': 8-species leaves riding a soft shared wind field, pendulum gliding, damped settle,
 *           slow wilting on the ground, floating on the pond, kicked up by passing feet and gusts
 * - 'absorb': leaves pulled swirling inward from nearby trees
 * - 'ripple': expanding rings on the pond surface
 */
export function createTrailSystem(scene) {
  const group = new THREE.Group();
  group.name = 'persona-trails';
  scene.add(group);

  const leafAtlas = makeBotanicalLeafAtlas();
  const tileGeos = Array.from({ length: LEAF_TILE_COUNT }, (_, i) => makeTileLeafGeo(i));
  const sunDir = new THREE.Vector3(-10, 16, 8).normalize();

  const makeLeafMat = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: leafAtlas },
        uColor: { value: new THREE.Color('#6ec441') },
        uSunDir: { value: sunDir },
        uOpacity: { value: 0 },
        uNightMix: { value: 0 },
        uWilt: { value: 0 },
      },
      vertexShader: TRAIL_LEAF_VERT,
      fragmentShader: TRAIL_LEAF_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

  // Pond (set by the scene)
  const water = { x: 0, z: 0, r: 0, on: false };
  const disturber = { x: 0, z: 0, vx: 0, vz: 0, spd: 0, rippleT: 0 };
  let time = 0;
  let windGust = 0;
  let windGustX = 0;
  let windGustZ = 0;

  // Soft, spatially varying breeze: a slowly turning base direction plus gentle eddies
  function windAt(x, z, out) {
    const ang = 0.7 + Math.sin(time * 0.071) * 0.9 + Math.sin(time * 0.173 + x * 0.05) * 0.35;
    const s = 0.10 + 0.07 * Math.sin(time * 0.31 + x * 0.17 + z * 0.11);
    out.x = Math.cos(ang) * s + Math.sin(z * 0.55 + time * 0.8) * 0.06 + windGustX * windGust;
    out.z = Math.sin(ang) * s + Math.cos(x * 0.55 + time * 0.7) * 0.06 + windGustZ * windGust;
    return out;
  }
  const _w = { x: 0, z: 0 };

  // ---- 1. Shed leaves ----
  const leafCount = 240;
  const leaves = [];
  let leafIdx = 0;

  for (let i = 0; i < leafCount; i++) {
    const mat = makeLeafMat();
    const mesh = new THREE.Mesh(tileGeos[i % LEAF_TILE_COUNT], mat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    leaves.push({
      mesh,
      mat,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      yawVel: 0,
      swayAxisX: 1,
      swayAxisZ: 0,
      swayFreq: 4.5,
      swayAmp: 0.55,
      fall: 0.62,
      targetScale: 1,
      age: 0,
      life: 8.2,
      groundT: 0, // time spent resting
      landed: false,
      floating: false,
      lowSkim: false,
      settleT: 0,
      kick: 0,
      landRotX: -Math.PI / 2,
      landRotY: 0,
      landRotZ: 0,
      startLandX: 0,
      startLandY: 0,
      startLandZ: 0,
      active: false,
      phase: Math.random() * 6.28,
      tile: i % LEAF_TILE_COUNT,
    });
  }

  // ---- 2. Tree-absorption leaves ----
  const absorbCount = 40;
  const absorbs = [];
  let absorbIdx = 0;

  for (let i = 0; i < absorbCount; i++) {
    const mat = makeLeafMat();
    const mesh = new THREE.Mesh(tileGeos[i % LEAF_TILE_COUNT], mat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    absorbs.push({
      mesh,
      mat,
      start: new THREE.Vector3(),
      getTarget: null,
      age: 0,
      dur: 0.75,
      swirlDir: 1,
      targetScale: 1,
      active: false,
    });
  }

  // ---- 3. Water ripples ----
  const rippleCount = 14;
  const rippleGeo = new THREE.PlaneGeometry(1, 1);
  rippleGeo.rotateX(-Math.PI / 2);
  const ripples = [];
  let rippleIdx = 0;
  for (let i = 0; i < rippleCount; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 }, uStrength: { value: 1 }, uNight: { value: 0 } },
      vertexShader: RIPPLE_VERT,
      fragmentShader: RIPPLE_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 2.5;
    group.add(mesh);
    ripples.push({ mesh, mat, age: 0, dur: 1.6, size: 1.2, active: false });
  }

  function ripple(x, z, strength = 1) {
    const rp = ripples[rippleIdx];
    rippleIdx = (rippleIdx + 1) % rippleCount;
    rp.active = true;
    rp.age = 0;
    rp.dur = 1.3 + Math.random() * 0.7;
    rp.size = (0.9 + Math.random() * 0.5) * (0.7 + strength * 0.6);
    rp.mat.uniforms.uStrength.value = Math.min(1.2, 0.5 + strength * 0.6);
    rp.mesh.visible = true;
    rp.mesh.position.set(x, 0.016, z);
    rp.mesh.scale.setScalar(0.01);
  }

  const inWater = (x, z, pad = 0) => water.on && Math.hypot(x - water.x, z - water.z) < water.r - 0.08 + pad;

  function spawnLeaf(x, y, z, vx, vy, vz, colorHex = '#6ec441', scale = 1, opts = null) {
    const l = leaves[leafIdx];
    leafIdx = (leafIdx + 1) % leafCount;
    l.active = true;
    l.landed = false;
    l.floating = false;
    l.lowSkim = !!(opts && opts.lowSkim);
    l.settleT = 0;
    l.groundT = 0;
    l.kick = 0;
    l.age = 0;
    const lifeScale = opts && opts.lifeScale ? opts.lifeScale : 1;
    l.life = (9 + Math.random() * 4) * lifeScale;
    l.vx = vx;
    l.vy = vy;
    l.vz = vz;
    l.yaw = Math.random() * Math.PI * 2;
    l.yawVel = (Math.random() - 0.5) * (l.lowSkim ? 4.4 : 2.2);
    const swayAng = Math.random() * Math.PI * 2;
    l.swayAxisX = Math.cos(swayAng);
    l.swayAxisZ = Math.sin(swayAng);
    // Species personality: slim leaves dive and spin, broad ones sway and parachute
    const slim = l.tile === 6 || l.tile === 2;
    const fan = l.tile === 4 || l.tile === 1;
    l.swayFreq = (slim ? 5.4 : 3.6) + Math.random() * 2.2;
    l.swayAmp = l.lowSkim
      ? 0.22 + Math.random() * 0.14
      : (slim ? 0.30 : fan ? 0.62 : 0.48) + Math.random() * 0.35;
    l.fall = (slim ? 0.86 : fan ? 0.46 : 0.62) + Math.random() * 0.14;
    l.targetScale = scale;
    l.landRotX = -Math.PI / 2 + (Math.random() - 0.5) * 0.22;
    l.landRotY = (Math.random() - 0.5) * 0.18;
    l.landRotZ = Math.random() * Math.PI * 2;

    l.mesh.visible = true;
    l.mesh.position.set(x, y, z);
    l.mesh.rotation.set(l.lowSkim ? -Math.PI * 0.38 : 0.3, l.yaw, 0.2);
    l.mesh.scale.setScalar(scale * 0.45);
    l.mat.uniforms.uColor.value.set(colorHex);
    l.mat.uniforms.uOpacity.value = 1.0;
    l.mat.uniforms.uWilt.value = 0;
  }

  /**
   * Spawn a ground-skimming ring of leaves flowing outward on landing impact.
   */
  function spawnLandingSpill(x, z, vx = 0, vz = 0, intensity = 0.7, getColorHex = '#6ec441', getScale = 1) {
    const clampedI = Math.min(1.5, Math.max(0.2, intensity));
    const count = Math.round(10 + Math.min(1, clampedI) * 6);
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const rad = 0.14 + Math.random() * 0.24;
      const outSpd = (0.85 + Math.random() * 1.5) * (0.65 + 0.55 * clampedI);
      const swirlSpd = (Math.random() - 0.5) * 0.85;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const col = typeof getColorHex === 'function' ? getColorHex() : getColorHex;
      const sc = typeof getScale === 'function' ? getScale() : getScale;
      spawnLeaf(
        x + cosA * rad,
        0.03 + Math.random() * 0.08,
        z + sinA * rad,
        vx * 0.35 + cosA * outSpd - sinA * swirlSpd,
        0.10 + Math.random() * 0.26,
        vz * 0.35 + sinA * outSpd + cosA * swirlSpd,
        col,
        sc,
        { lowSkim: true, lifeScale: 0.75 },
      );
    }
    if (inWater(x, z, 0.2)) {
      ripple(x, z, 0.7 + clampedI * 0.5);
    }
  }

  function spawnAbsorbLeaf(startPos, getTargetPos, colorHex = '#88df4e', scale = 1.05) {
    const a = absorbs[absorbIdx];
    absorbIdx = (absorbIdx + 1) % absorbCount;
    a.active = true;
    a.age = 0;
    a.dur = 0.65 + Math.random() * 0.25;
    a.start.copy(startPos);
    a.getTarget = getTargetPos;
    a.swirlDir = Math.random() < 0.5 ? -1 : 1;
    a.targetScale = scale;
    a.mesh.visible = true;
    a.mesh.position.copy(startPos);
    a.mesh.scale.setScalar(scale * 0.5);
    a.mat.uniforms.uColor.value.set(colorHex);
    a.mat.uniforms.uOpacity.value = 0.98;
    a.mat.uniforms.uWilt.value = 0;
  }

  // Lift a resting leaf back into the air (feet, gusts)
  function liftLeaf(l, vx, vy, vz) {
    l.landed = false;
    l.floating = false;
    l.settleT = 0;
    l.vx = vx;
    l.vy = vy;
    l.vz = vz;
    l.yawVel = (Math.random() - 0.5) * 4.2;
    l.yaw = l.mesh.rotation.z;
    const sa = Math.random() * Math.PI * 2;
    l.swayAxisX = Math.cos(sa);
    l.swayAxisZ = Math.sin(sa);
    l.phase = Math.random() * 6.28;
    l.kick = 0.5; // short cooldown
    l.age = Math.min(l.age, l.life * 0.45); // a lifted leaf gets a fresh lease on life
    l.groundT = 0;
    l.mat.uniforms.uWilt.value *= 0.5;
  }

  function setDisturber(x, z, vx, vz, spd) {
    disturber.x = x;
    disturber.z = z;
    disturber.vx = vx;
    disturber.vz = vz;
    disturber.spd = spd;
  }

  /** A gust sweeps resting leaves into the air and shoves airborne ones along. */
  function gust(x, z, dx, dz, strength = 1) {
    windGust = Math.max(windGust, 0.55 * strength);
    windGustX = dx;
    windGustZ = dz;
    const R = 6.5 * (0.5 + 0.6 * strength);
    for (const l of leaves) {
      if (!l.active) continue;
      const px = l.mesh.position.x - x;
      const pz = l.mesh.position.z - z;
      const d = Math.hypot(px, pz);
      if (d > R) continue;
      const fall = 1 - d / R;
      if (l.landed || l.floating) {
        if (Math.random() < 0.35 + 0.5 * fall * strength) {
          liftLeaf(l, dx * (0.9 + Math.random() * 0.9) * strength, 0.55 + Math.random() * 0.8, dz * (0.9 + Math.random() * 0.9) * strength);
        }
      } else {
        l.vx += dx * 0.9 * strength * fall;
        l.vz += dz * 0.9 * strength * fall;
        l.vy += 0.25 * strength * fall;
      }
    }
  }

  const _tmpTarget = new THREE.Vector3();

  function update(dt, nightMix = 0) {
    time += dt;
    windGust = Math.max(0, windGust - dt * 0.42);
    const dsp = disturber.spd;

    // Passing through the pond makes ripples
    if (dsp > 0.1 && inWater(disturber.x, disturber.z, 0.15)) {
      disturber.rippleT -= dt;
      if (disturber.rippleT <= 0) {
        disturber.rippleT = 0.34 - dsp * 0.14;
        ripple(disturber.x, disturber.z, 0.5 + dsp * 0.6);
      }
    }

    for (let i = 0; i < leafCount; i++) {
      const l = leaves[i];
      if (!l.active) continue;
      l.age += dt;
      const lifeEff = l.floating ? l.life * 1.5 : l.life;
      const t = l.age / lifeEff;
      if (t >= 1) {
        l.active = false;
        l.mesh.visible = false;
        continue;
      }
      if (l.kick > 0) l.kick -= dt;

      const scIn = Math.min(1, l.age / 0.14);
      const scEase = 0.45 + 0.55 * (scIn * scIn * (3 - 2 * scIn));
      l.mesh.scale.setScalar(l.targetScale * scEase);
      l.mat.uniforms.uNightMix.value = nightMix;

      // Feet (and the spirit's wake) flick resting leaves up
      if ((l.landed || l.floating) && l.kick <= 0 && dsp > 0.22) {
        const px = l.mesh.position.x - disturber.x;
        const pz = l.mesh.position.z - disturber.z;
        const d2 = px * px + pz * pz;
        if (d2 < 0.55 * 0.55 && Math.random() < dt * 9) {
          const d = Math.sqrt(d2) || 1;
          liftLeaf(
            l,
            disturber.vx * 0.32 + (px / d) * (0.5 + Math.random() * 0.6),
            0.5 + Math.random() * 0.7 + dsp * 0.4,
            disturber.vz * 0.32 + (pz / d) * (0.5 + Math.random() * 0.6),
          );
        }
      }

      if (!l.landed && !l.floating) {
        // Soft terminal glide speed that varies by species (or low-skimming landing spill)
        l.vy -= (l.lowSkim ? 1.65 : 1.25) * dt;
        l.vy = Math.max(l.lowSkim ? -0.95 : -l.fall, l.vy);
        const drag = Math.pow(l.lowSkim ? 0.28 : 0.18, dt);
        l.vx *= drag;
        l.vz *= drag;

        const swing = Math.sin(l.age * l.swayFreq + l.phase);
        const swingVel = Math.cos(l.age * l.swayFreq + l.phase);
        const amp = l.lowSkim ? l.swayAmp * 0.45 : l.swayAmp;
        const glideSpeed = swingVel * amp;

        windAt(l.mesh.position.x, l.mesh.position.z, _w);
        const wm = (l.lowSkim ? 0.55 : 0.9) + 0.5 * Math.max(0, 0.7 - l.vy);

        l.mesh.position.x += (l.vx + l.swayAxisX * glideSpeed + _w.x * wm) * dt;
        l.mesh.position.y += l.vy * dt;
        l.mesh.position.z += (l.vz + l.swayAxisZ * glideSpeed + _w.z * wm) * dt;

        l.yaw += l.yawVel * dt;
        if (l.lowSkim) {
          l.mesh.rotation.set(
            -Math.PI * 0.44 + swing * 0.24,
            l.yaw,
            swingVel * 0.34,
          );
        } else {
          l.mesh.rotation.set(
            -Math.PI * 0.36 + swing * 0.42,
            l.yaw,
            swingVel * 0.52,
          );
        }

        if (l.mesh.position.y <= 0.024) {
          const onWater = inWater(l.mesh.position.x, l.mesh.position.z);
          l.mesh.position.y = onWater ? 0.026 : 0.024;
          l.landed = !onWater;
          l.floating = onWater;
          l.settleT = 0;
          l.startLandX = l.mesh.rotation.x;
          l.startLandY = l.mesh.rotation.y;
          l.startLandZ = l.mesh.rotation.z;
          if (onWater) {
            l.yawVel = (Math.random() - 0.5) * 0.5;
            l.landRotZ = l.mesh.rotation.z;
            ripple(l.mesh.position.x, l.mesh.position.z, 0.45);
          }
        }
      } else if (l.settleT < 1) {
        // Damped cushion settle (never snaps)
        l.settleT = Math.min(1, l.settleT + dt / (l.lowSkim ? 0.38 : 0.32));
        const e = 1 - Math.pow(1 - l.settleT, 3);
        const y0 = l.floating ? 0.026 : 0.024;
        const y1 = l.floating ? 0.024 : 0.018;
        l.mesh.position.y = THREE.MathUtils.lerp(y0, y1, e);
        l.mesh.rotation.x = THREE.MathUtils.lerp(l.startLandX, l.landRotX, e);
        l.mesh.rotation.y = THREE.MathUtils.lerp(l.startLandY, l.landRotY, e);
        l.mesh.rotation.z = THREE.MathUtils.lerp(l.startLandZ, l.landRotZ, e);
        // a little skid while it settles (longer for landing spill leaves)
        const skid = (1 - e) * dt * (l.lowSkim ? 1.45 : 1.0);
        l.mesh.position.x += l.vx * skid;
        l.mesh.position.z += l.vz * skid;
        if (l.lowSkim) {
          l.mesh.rotation.z += l.yawVel * (1 - e) * dt * 0.65;
        }
      }

      if (l.floating) {
        // Drift on the water: slow breeze, gentle bob, lazy spin; stay on the pond
        windAt(l.mesh.position.x, l.mesh.position.z, _w);
        l.mesh.position.x += (_w.x * 0.35 + Math.cos(l.age * 0.7 + l.phase) * 0.025) * dt;
        l.mesh.position.z += (_w.z * 0.35 + Math.sin(l.age * 0.6 + l.phase) * 0.025) * dt;
        const dx = l.mesh.position.x - water.x;
        const dz = l.mesh.position.z - water.z;
        const dd = Math.hypot(dx, dz);
        const lim = water.r - 0.18;
        if (dd > lim) {
          l.mesh.position.x = water.x + (dx / dd) * lim;
          l.mesh.position.z = water.z + (dz / dd) * lim;
        }
        l.landRotZ += l.yawVel * 0.4 * dt;
        l.mesh.rotation.z = l.landRotZ;
        l.mesh.position.y = 0.024 + Math.sin(l.age * 1.6 + l.phase) * 0.003;
        l.mesh.rotation.x = l.landRotX + Math.sin(l.age * 1.3 + l.phase) * 0.05;
        l.mesh.rotation.y = l.landRotY + Math.cos(l.age * 1.1 + l.phase) * 0.04;
        if (Math.random() < dt * 0.25) ripple(l.mesh.position.x, l.mesh.position.z, 0.25);
      } else if (l.landed) {
        // Resting leaves slowly dry out; a breeze can still tug at them
        l.groundT += dt;
        l.mat.uniforms.uWilt.value = Math.min(0.6, l.groundT / 14);
        windAt(l.mesh.position.x, l.mesh.position.z, _w);
        const lift = Math.max(0, Math.sin(time * 1.9 + l.phase * 3.0)) * windGust;
        l.mesh.rotation.x = l.landRotX + lift * 0.35;
      }

      l.mat.uniforms.uOpacity.value = t > 0.76 ? Math.max(0, 1 - (t - 0.76) / 0.24) : 1.0;
    }

    for (let i = 0; i < absorbCount; i++) {
      const a = absorbs[i];
      if (!a.active) continue;
      a.age += dt;
      const t = Math.min(1, a.age / a.dur);
      if (t >= 1 || !a.getTarget) {
        a.active = false;
        a.mesh.visible = false;
        continue;
      }
      a.getTarget(_tmpTarget);
      const ease = t * t * (3 - 2 * t);
      const bx = THREE.MathUtils.lerp(a.start.x, _tmpTarget.x, ease);
      const by = THREE.MathUtils.lerp(a.start.y, _tmpTarget.y + 0.55, ease) + Math.sin(t * Math.PI) * 0.38;
      const bz = THREE.MathUtils.lerp(a.start.z, _tmpTarget.z, ease);

      const swirlR = (1 - ease) * 0.72;
      const ang = t * Math.PI * 3.5 * a.swirlDir;
      a.mesh.position.set(bx + Math.cos(ang) * swirlR, by, bz + Math.sin(ang) * swirlR);
      a.mesh.rotation.x += dt * 6.5;
      a.mesh.rotation.y += dt * 8.5;
      const sc = a.targetScale * (0.5 + 0.5 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5));
      a.mesh.scale.setScalar(sc);
      a.mat.uniforms.uNightMix.value = nightMix;
      a.mat.uniforms.uOpacity.value = t > 0.8 ? (1 - t) * 5 : 0.98;
    }

    for (const rp of ripples) {
      if (!rp.active) continue;
      rp.age += dt;
      const u = rp.age / rp.dur;
      if (u >= 1) {
        rp.active = false;
        rp.mesh.visible = false;
        continue;
      }
      rp.mesh.scale.setScalar(rp.size * (0.15 + 0.85 * (1 - Math.pow(1 - u, 2))));
      rp.mat.uniforms.uAge.value = u;
      rp.mat.uniforms.uNight.value = nightMix;
    }
  }

  function clear() {
    for (const l of leaves) { l.active = false; l.mesh.visible = false; }
    for (const a of absorbs) { a.active = false; a.mesh.visible = false; }
    for (const r of ripples) { r.active = false; r.mesh.visible = false; }
  }

  let warmupSaved = null;
  function prepareWarmup(on) {
    if (on) {
      if (warmupSaved) return;
      const targets = [leaves[0]?.mesh, ripples[0]?.mesh].filter(Boolean);
      warmupSaved = targets.map((m) => [m, m.visible]);
      for (const m of targets) m.visible = true;
    } else if (warmupSaved) {
      for (const [m, vis] of warmupSaved) m.visible = vis;
      warmupSaved = null;
    }
  }

  return {
    spawnLeaf,
    spawnLandingSpill,
    spawnAbsorbLeaf,
    setWater(x, z, r) {
      water.x = x;
      water.z = z;
      water.r = r;
      water.on = true;
    },
    setDisturber,
    gust,
    // Public ripple only draws on the pond (landing a jump on grass makes none)
    ripple(x, z, strength = 1) {
      if (inWater(x, z, 0.2)) ripple(x, z, strength);
    },
    update,
    clear,
    prepareWarmup,
    dispose() {
      scene.remove(group);
      for (const g of tileGeos) g.dispose();
      rippleGeo.dispose();
      for (const l of leaves) l.mat.dispose();
      for (const a of absorbs) a.mat.dispose();
      for (const r of ripples) r.mat.dispose();
    },
  };
}
