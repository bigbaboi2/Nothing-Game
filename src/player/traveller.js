// Konoha player controller: movement, sliding collision, jump/glide physics, water wetness,
// foliage interaction, and living leaf-spirit animation.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { state } from '../core/state.js';
import { createKonoha } from './konoha.js';
import { createTrailSystem } from './leafTrails.js';
import { createLeafkinManager, calcKinCountFromResource } from './leafkin.js';

const hypot2 = (a, b) => Math.sqrt(a * a + b * b);
const TWO_PI = Math.PI * 2;

export function createTraveller({ scene, world }) {
  const C = CONFIG.player;
  const group = new THREE.Group();
  group.name = 'traveller-root';
  scene.add(group);

  // Living leaf-spirit Konoha + internal firefly-swarm lantern anchor
  const KONOHA_SCALE = 0.68;
  const konoha = createKonoha({ worldScale: KONOHA_SCALE });
  konoha.snapAssembled();
  scene.add(konoha.group);

  const leafTrails = createTrailSystem(scene);
  const lanternAnchor = new THREE.Object3D();
  lanternAnchor.name = 'lantern';
  lanternAnchor.position.set(0, 0.24, 0);
  group.add(lanternAnchor);
  const _coreWorld = new THREE.Vector3();

  // ---- collision & leaf creatures ---------------------------------------------------------------
  const R = C.radius;
  const clearance = typeof world.barrierClearance === 'function' ? (x, z) => world.barrierClearance(x, z) : () => R;
  const room = (x, z) => { const c = clearance(x, z); return c > R ? R : c; };

  const leafkin = createLeafkinManager(scene, {
    worldScale: KONOHA_SCALE,
    maxRoamRadius: 15.0,
    groundAt: (x, z) => world.heightAt(x, z) || 0,
    canPass: (x, z) => clearance(x, z) >= 0.14,
    surfaceAt: typeof world.surfaceAt === 'function' ? (x, z) => world.surfaceAt(x, z) : null,
  });

  // ---- state ------------------------------------------------------------------------------------
  const velocity = new THREE.Vector3();
  const moveDir = new THREE.Vector3(0, 0, -1);
  let heading = Math.PI;
  let yawRate = 0;
  let clock = 0;
  let groundY = 0;
  let actualSpeed = 0;
  let jumpY = 0;
  let jumpVel = 0;
  let isJumping = false;
  let isGliding = false;
  let autoGlideLeft = 0;
  let peakJumpY = 0;
  let idleTime = 0;
  let sprintCharge = 0;
  let sprintBoost = 0;
  let leafResource = 1.0;
  let lastNearTree = null;
  let absorbDelayTimer = 0;
  let lastAllowAbsorb = false;
  let wetness = 0;
  let wetSlowTimer = 0;
  let waterRippleTimer = 0;
  let lastInWater = false;
  let lastSurface = 'grass';
  let trunkBump = 0;
  let wasTouchingTrunk = false;
  let lastTouchingTrunk = false;
  let lastJustLeftTrunk = false;
  let wasInBush = false;
  let lastInBush = false;
  let lastBushOverlap = 0;
  let lastJustEnteredBush = false;
  let lastJustLeftBush = false;
  let lastJustJumped = false;
  let lastJustLanded = false;
  let lastLandImpact = 0;
  let lastJustBrushedTrunk = false;
  let lastSafeX = 0;
  let lastSafeZ = 0;
  let hasLastSafe = false;
  let autoSpawnLeafkin = true;
  let autoSpawnedIdleKin = false;
  let controlledCreatureId = null;
  let selectedKinBehavior = 'auto';
  let pendingArtShift = false;
  let lastKinAudioEvents = {
    justSpawned: false,
    justDissolved: false,
    wadePeak: 0,
    controlledJustJumped: false,
    controlledJustLanded: false,
    artPoked: false,
  };
  let curC = NaN;
  let blocked = false;
  let freeRun = 0;
  let stallRun = 0;
  let sidleSide = 1;
  let flipAt = 0;
  let stepUX = 0;
  let stepUZ = 1;

  const fol = { on: false, done: false, ix: 0, iz: 0, t: 0, slow: 0, flips: 0, left: 0, ux: 0, uz: 1, prog: 0, hand: 1, tx: 1, tz: 0 };
  let folNX = 0;
  let folNZ = 0;
  let folN = 0;
  const FOL_SEE = R + 0.22;
  const FOL_KEEP = R + 0.035;
  const roomF = (x, z) => { const c = clearance(x, z); return c > FOL_SEE ? FOL_SEE : c; };

  function folNormal(x, z) {
    let gx = 0; let gz = 0; let gl = 0;
    for (let e = 0.04; e < 0.2 && gl < 1e-4; e += 0.06) {
      gx = roomF(x + e, z) - roomF(x - e, z);
      gz = roomF(x, z + e) - roomF(x, z - e);
      gl = hypot2(gx, gz);
    }
    if (gl < 1e-4) { folN = 0; return; }
    folNX = gx / gl;
    folNZ = gz / gl;
    folN = 1;
  }

  function findNearestSafeSpot(x, z) {
    if (clearance(x, z) >= R) return null;
    for (let r = 0.16; r <= 4.5; r += 0.22) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TWO_PI;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (clearance(nx, nz) >= R) return { x: nx, z: nz };
      }
    }
    return hasLastSafe ? { x: lastSafeX, z: lastSafeZ } : null;
  }

  function tryStep(dx, dz) {
    const p = group.position;
    const nx = p.x + dx;
    const nz = p.z + dz;
    const c = clearance(nx, nz);
    if (c >= R || c >= curC || (c >= 0.05 && curC >= R && curC - c > hypot2(dx, dz) + 0.06)) {
      p.x = nx;
      p.z = nz;
      curC = c;
      return true;
    }
    return false;
  }

  function trySide(dx, dz) {
    const lat = dx * -stepUZ + dz * stepUX;
    const wrong = blocked && lat * sidleSide < -0.2 * hypot2(dx, dz);
    if (wrong && stallRun < flipAt) return false;
    if (!tryStep(dx, dz)) return false;
    if (wrong) { sidleSide = -sidleSide; flipAt = Math.min(flipAt * 2, 480); }
    stallRun = 0;
    return true;
  }

  function moveSlide(dx, dz) {
    const p = group.position;
    if (curC !== curC) curC = clearance(p.x, p.z);
    if (tryStep(dx, dz)) { stallRun = 0; if (++freeRun > 8) { blocked = false; flipAt = C.stallFlipSteps ?? 24; } return true; }
    freeRun = 0;
    const len = hypot2(dx, dz);
    if (len < 1e-9) return false;
    const ux = dx / len;
    const uz = dz / len;
    stepUX = ux;
    stepUZ = uz;
    if (flipAt === 0) flipAt = C.stallFlipSteps ?? 24;

    const E = 0.06;
    const qx = p.x + ux * 0.04;
    const qz = p.z + uz * 0.04;
    let gx = room(qx + E, qz) - room(qx - E, qz);
    let gz = room(qx, qz + E) - room(qx, qz - E);
    let gl = hypot2(gx, gz);
    if (gl < 1e-4) { gx = room(p.x + E, p.z) - room(p.x - E, p.z); gz = room(p.x, p.z + E) - room(p.x, p.z - E); gl = hypot2(gx, gz); }
    if (gl < 1e-4) { gx = -ux; gz = -uz; gl = 1; }
    const nx = gx / gl;
    const nz = gz / gl;
    const dn = ux * nx + uz * nz;

    let tx = ux - dn * nx;
    let tz = uz - dn * nz;
    let tl = hypot2(tx, tz);
    if (dn < 0 && tl >= 0.3) {
      if (!blocked) sidleSide = tx * -uz + tz * ux >= 0 ? 1 : -1;
    } else {
      if (!blocked) {
        const a = room(p.x - uz * 0.3, p.z + ux * 0.3) + room(p.x - uz * 0.15, p.z + ux * 0.15);
        const b = room(p.x + uz * 0.3, p.z - ux * 0.3) + room(p.x + uz * 0.15, p.z - ux * 0.15);
        if (a > b + 1e-4) sidleSide = 1; else if (b > a + 1e-4) sidleSide = -1;
      }
      tx = -nz;
      tz = nx;
      if ((tx * -uz + tz * ux) * sidleSide < 0) { tx = -tx; tz = -tz; }
      tl = 1;
    }
    const wasBlocked = blocked;
    blocked = true;
    tx /= tl;
    tz /= tl;
    const k = len * Math.max(C.slideMin ?? 0.6, Math.min(1, tl));
    if (tx * ux + tz * uz > -0.05) {
      if (trySide((tx + nx * 0.12) * k, (tz + nz * 0.12) * k) || trySide(tx * k, tz * k) || trySide((tx + nx * 0.35) * k, (tz + nz * 0.35) * k)) return false;
    }
    for (let pass = 0; pass < 2; pass++) {
      const sgn = pass === 0 ? sidleSide : -sidleSide;
      if (pass === 1 && wasBlocked && stallRun < flipAt) break;
      for (let i = 0; i < 3; i++) {
        const a = sgn * (i === 0 ? 0.6 : i === 1 ? 1.05 : 1.45);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const f = len * Math.max(C.slideMin ?? 0.6, ca);
        if (trySide((ux * ca - uz * sa) * f, (ux * sa + uz * ca) * f)) return false;
      }
    }
    stallRun++;
    return false;
  }

  function resetCollision() {
    yawRate = 0;
    actualSpeed = 0;
    curC = NaN;
    blocked = false;
    freeRun = 0;
    stallRun = 0;
    flipAt = 0;
    fol.on = false;
    fol.done = false;
    fol.t = 0;
  }

  function getControlledCreature() {
    if (!controlledCreatureId || !leafkin.isActive()) return null;
    const list = leafkin.getActiveCreatures();
    return list.find((c) => c.id === controlledCreatureId) || null;
  }

  function toggleLeafkinManual(forceOn = null, immediate = false) {
    const active = leafkin.isActive();
    const want = forceOn === null ? !active : !!forceOn;
    if (want) {
      konoha.setForcePile(true);
      leafkin.spawn(konoha.group.position, leafResource, selectedKinBehavior, immediate, konoha.sampleAbsorbedLeafColors);
      autoSpawnedIdleKin = true;
    } else {
      leafkin.dissolveAll();
      controlledCreatureId = null;
      autoSpawnedIdleKin = true;
    }
    return want;
  }

  function cycleControlTarget() {
    if (!leafkin.isActive()) {
      konoha.setForcePile(true);
      leafkin.spawn(konoha.group.position, leafResource, selectedKinBehavior, true, konoha.sampleAbsorbedLeafColors);
      autoSpawnedIdleKin = true;
    } else {
      leafkin.forceReleaseAllPending();
    }
    const list = leafkin.getActiveCreatures();
    if (list.length === 0) {
      controlledCreatureId = null;
      return null;
    }
    if (!controlledCreatureId) {
      controlledCreatureId = list[0].id;
    } else {
      const idx = list.findIndex((c) => c.id === controlledCreatureId);
      controlledCreatureId = (idx >= 0 && idx + 1 < list.length) ? list[idx + 1].id : null;
    }
    if (controlledCreatureId) {
      konoha.setForcePile(true);
    }
    return getControlledCreature();
  }

  function selectCreature(id) {
    if (!id) {
      controlledCreatureId = null;
      return null;
    }
    if (!leafkin.isActive()) {
      konoha.setForcePile(true);
      leafkin.spawn(konoha.group.position, leafResource, selectedKinBehavior, true, konoha.sampleAbsorbedLeafColors);
      autoSpawnedIdleKin = true;
    } else {
      leafkin.forceReleaseAllPending();
    }
    const list = leafkin.getActiveCreatures();
    const match = list.find((c) => c.id === id);
    controlledCreatureId = match ? match.id : null;
    if (controlledCreatureId) konoha.setForcePile(true);
    return match || null;
  }

  function returnToKonoha() {
    const had = controlledCreatureId !== null;
    controlledCreatureId = null;
    return had;
  }

  return {
    group,
    konoha,
    leafkin,
    position: group.position,
    velocity,
    moveDir,
    get heading() { return heading; },
    get speed() { return actualSpeed; },
    get autoSpawnLeafkin() { return autoSpawnLeafkin; },
    setAutoSpawnLeafkin(v) {
      autoSpawnLeafkin = !!v;
      if (autoSpawnLeafkin && !leafkin.isActive()) autoSpawnedIdleKin = false;
      return autoSpawnLeafkin;
    },
    toggleAutoSpawnLeafkin() {
      autoSpawnLeafkin = !autoSpawnLeafkin;
      if (autoSpawnLeafkin && !leafkin.isActive()) autoSpawnedIdleKin = false;
      return autoSpawnLeafkin;
    },
    toggleLeafkinManual,
    cycleControlTarget,
    selectCreature,
    returnToKonoha,
    getControlledCreature,
    getControlledTargetPos(out) {
      if (!controlledCreatureId || !leafkin.isActive()) return null;
      return leafkin.getControlledTargetPos(controlledCreatureId, out);
    },
    setKinBehavior(mode = 'auto') {
      selectedKinBehavior = mode || 'auto';
      if (!leafkin.isActive()) {
        konoha.setForcePile(true);
        leafkin.spawn(konoha.group.position, leafResource, selectedKinBehavior, true, konoha.sampleAbsorbedLeafColors);
        autoSpawnedIdleKin = true;
      } else {
        leafkin.setKinBehavior(selectedKinBehavior);
      }
    },
    getKinBehavior: () => selectedKinBehavior,
    triggerPileStyle(style = 'random') {
      konoha.triggerPileStyle(style);
      pendingArtShift = true;
    },
    triggerIdleArt(shape = 'random', opts = null) {
      konoha.setForcePile(true);
      konoha.triggerIdleArt(shape, opts);
      pendingArtShift = true;
    },
    get collide() { return { c: curC, blocked, side: sidleSide, stall: stallRun, rounding: fol.on, gaveUp: fol.done }; },
    canStand(x, z) { return clearance(x, z) > 0; },
    canPass(x, z) { return clearance(x, z) >= R; },
    groundAt(x, z) { return world.heightAt(x, z) || 0; },
    update(dt, input, extra) {
      if (!(dt > 0)) return;
      clock += dt;
      const ex = extra || null;
      if (controlledCreatureId && !getControlledCreature()) {
        controlledCreatureId = null;
      }
      const controllingKonoha = !controlledCreatureId;
      let ix = controllingKonoha ? ((input && input.x) || 0) : 0;
      let iz = controllingKonoha ? ((input && input.z) || 0) : 0;
      const il = hypot2(ix, iz);
      if (il > 1) { ix /= il; iz /= il; }

      const isRunning = (state.speedMul || 1) > 1.2;
      if (controllingKonoha && isRunning && il > 0.05) {
        sprintCharge = Math.min(3.4, sprintCharge + dt);
        if (sprintCharge >= 3.0) sprintBoost = Math.min(1, sprintBoost + dt * 1.6);
      } else {
        sprintCharge = Math.max(0, sprintCharge - dt * 1.9);
        sprintBoost = Math.max(0, sprintBoost - dt * 1.15);
      }
      const boostSpeedMul = 1 + 0.15 * sprintBoost;
      const leafSpeedMul = 0.52 + 0.48 * leafResource;
      const wetMul = 1.0 - 0.30 * wetness;
      const SPD = C.speed * (state.speedMul || 1) * leafSpeedMul * wetMul * boostSpeedMul;
      let wx = ix; let wz = iz; let wsp = SPD;

      if (C.round !== false) {
        const q = group.position;
        const iN = il > 1 ? 1 : il;
        if (iN < 0.5 || ((fol.on || fol.done) && ix * fol.ux + iz * fol.uz < 0.92 * iN)) { fol.on = false; fol.done = false; fol.t = 0; }
        if (fol.done && q.x * fol.ux + q.z * fol.uz > fol.prog + 0.15) fol.done = false;
        if (!fol.on && !fol.done && iN >= 0.5) {
          const same = ix * fol.ix + iz * fol.iz > 0.92 * iN;
          fol.ix = ix / iN; fol.iz = iz / iN;
          if (same && blocked && actualSpeed < 0.15 * C.speed && room(q.x + fol.ix * 0.1, q.z + fol.iz * 0.1) < R) fol.t += dt;
          else fol.t = 0;
          if (fol.t >= (C.roundAfter ?? 0.3)) {
            fol.on = true; fol.t = 0; fol.slow = 0; fol.flips = 0; fol.left = C.roundMax ?? 4;
            fol.ux = ix / iN; fol.uz = iz / iN; fol.prog = q.x * fol.ux + q.z * fol.uz;
            folNormal(q.x + fol.ux * 0.04, q.z + fol.uz * 0.04);
            if (folN === 0) { folNX = -fol.ux; folNZ = -fol.uz; }
            fol.hand = (-folNZ * -fol.uz + folNX * fol.ux) * sidleSide >= 0 ? 1 : -1;
            fol.tx = -folNZ * fol.hand; fol.tz = folNX * fol.hand;
          }
        }
        if (fol.on) {
          const rc = roomF(q.x, q.z);
          folNormal(q.x, q.z);
          let fx; let fz;
          if (folN > 0 && rc < FOL_SEE) {
            fol.tx = -folNZ * fol.hand; fol.tz = folNX * fol.hand;
            let g = ((FOL_KEEP - rc) / R) * 2.5;
            if (g < -0.8) g = -0.8; else if (g > 1.2) g = 1.2;
            fx = fol.tx + folNX * g; fz = fol.tz + folNZ * g;
          } else {
            fx = fol.tx * 0.75 + fol.ux * 0.65; fz = fol.tz * 0.75 + fol.uz * 0.65;
          }
          const fl = hypot2(fx, fz) || 1;
          wx = (fx / fl) * iN; wz = (fz / fl) * iN; wsp = SPD * (C.roundSpeed ?? 0.8);
          if (q.x * fol.ux + q.z * fol.uz > fol.prog + 0.15 && room(q.x + fol.ux * 0.14, q.z + fol.uz * 0.14) >= R - 1e-3 && room(q.x + fol.ux * 0.28, q.z + fol.uz * 0.28) >= R - 1e-3) {
            fol.on = false; wx = ix; wz = iz; wsp = SPD;
          } else {
            if (actualSpeed < 0.12 * C.speed) {
              fol.slow += dt;
              if (fol.slow > 0.45) {
                if (fol.flips++ === 0) { fol.hand = -fol.hand; fol.tx = -fol.tx; fol.tz = -fol.tz; fol.slow = 0; }
                else { fol.on = false; fol.done = true; }
              }
            } else fol.slow = 0;
            fol.left -= actualSpeed * dt;
            if (fol.left <= 0) { fol.on = false; fol.done = true; }
          }
        }
      }

      // velocity
      const v0x = velocity.x;
      const v0z = velocity.z;
      const dvx = wx * wsp - velocity.x;
      const dvz = wz * wsp - velocity.z;
      const dvl = hypot2(dvx, dvz);
      const maxDv = C.accel * dt;
      if (dvl <= maxDv) { velocity.x = wx * wsp; velocity.z = wz * wsp; }
      else { velocity.x += (dvx / dvl) * maxDv; velocity.z += (dvz / dvl) * maxDv; }

      // heading
      let dh = 0;
      const sp0 = hypot2(velocity.x, velocity.z);
      if (il > 0.05 || sp0 > 0.5) {
        const want = il > 0.05 ? Math.atan2(wx, wz) : Math.atan2(velocity.x, velocity.z);
        let d = want - heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        dh = d * (1 - Math.exp(-C.turnRate * dt));
        heading += dh;
        if (heading > Math.PI) heading -= TWO_PI;
        else if (heading < -Math.PI) heading += TWO_PI;
      }
      yawRate += (dh / dt - yawRate) * (1 - Math.exp(-20 * dt));
      group.rotation.y = heading;

      // move with sliding collision
      const p = group.position;
      const ox = p.x;
      const oz = p.z;
      let moved = 0;
      const airborneFree = isJumping && jumpY > 0.06;
      const mvx = (v0x + velocity.x) * 0.5;
      const mvz = (v0z + velocity.z) * 0.5;
      const mvl = hypot2(mvx, mvz);
      if (mvl > 1e-4 || sp0 > 1e-4) {
        if (airborneFree) {
          p.x += mvx * dt;
          p.z += mvz * dt;
          moved = hypot2(p.x - ox, p.z - oz);
          curC = NaN;
          blocked = false;
        } else {
          const len = mvl * dt;
          const n = Math.max(1, Math.ceil(len / 0.03));
          const sx = (mvx * dt) / n;
          const sz = (mvz * dt) / n;
          let free = true;
          curC = NaN;
          for (let i = 0; i < n; i++) if (!moveSlide(sx, sz)) free = false;
          const mx = p.x - ox;
          const mz = p.z - oz;
          moved = hypot2(mx, mz);
          if (!free) { velocity.x = mx / dt; velocity.z = mz / dt; }
        }
      } else {
        velocity.x = 0;
        velocity.z = 0;
      }
      actualSpeed = moved / dt;
      if (actualSpeed > 0.2) moveDir.set((p.x - ox) / moved, 0, (p.z - oz) / moved);

      // ground height (bridge decks)
      const gy = world.heightAt(p.x, p.z) || 0;
      groundY += (gy - groundY) * (1 - Math.exp(-C.heightRate * dt));
      if (Math.abs(gy - groundY) < 1e-4) groundY = gy;
      p.y = groundY;

      // Konoha jump / glide physics & abilities
      let justJumped = false;
      if (ex && controllingKonoha) {
        if (ex.gust) konoha.triggerGust();
        if (ex.assemble) konoha.triggerAssemble();
        if (ex.dance) konoha.triggerDance();
        if (ex.sprout) { konoha.setForcePile(true); konoha.triggerSprout(); }
        if (ex.pileStyle) { konoha.triggerPileStyle('random'); pendingArtShift = true; }
        if (ex.idleArt) { konoha.setForcePile(true); konoha.triggerIdleArt('random'); pendingArtShift = true; }
        if (ex.jumpPressed && !isJumping) {
          isJumping = true;
          jumpVel = 3.85;
          peakJumpY = 0;
          isGliding = false;
          justJumped = true;
        }
      }
      if (autoGlideLeft > 0) autoGlideLeft = Math.max(0, autoGlideLeft - dt);
      let justLanded = false;
      let landImpact = 0;
      if (isJumping) {
        const prevVy = jumpVel;
        isGliding = jumpVel < -0.1 && (!!(ex && ex.jumpHeld) || autoGlideLeft > 0);
        const grav = jumpVel > 0 ? 10.2 : isGliding ? 2.4 : 8.0;
        jumpY += jumpVel * dt;
        jumpVel -= grav * dt;
        if (isGliding) jumpVel = Math.max(-0.92, jumpVel);
        peakJumpY = Math.max(peakJumpY, jumpY);
        if (jumpY <= 0) {
          if (clearance(p.x, p.z) < R * 0.5) {
            const safe = findNearestSafeSpot(p.x, p.z);
            if (safe) {
              const sdx = safe.x - p.x;
              const sdz = safe.z - p.z;
              const sd = hypot2(sdx, sdz) || 1;
              if (sd < 0.36) {
                p.x = safe.x;
                p.z = safe.z;
                jumpY = 0; jumpVel = 0; isJumping = false; isGliding = false; autoGlideLeft = 0; justLanded = true;
              } else {
                jumpY = 0.07; jumpVel = 2.35;
                velocity.x = (sdx / sd) * Math.max(1.6, C.speed * 1.4);
                velocity.z = (sdz / sd) * Math.max(1.6, C.speed * 1.4);
              }
            } else {
              jumpY = 0; jumpVel = 0; isJumping = false; isGliding = false; autoGlideLeft = 0; justLanded = true;
            }
          } else {
            landImpact = Math.min(1.5, Math.max(0.35, (Math.abs(prevVy) / 4.2) * 0.75 + peakJumpY * 0.55));
            jumpY = 0; jumpVel = 0; isJumping = false; isGliding = false; autoGlideLeft = 0; justLanded = true;
          }
        }
      }

      // water wetness & surface ripples
      const surfaceNow = world.surfaceAt ? world.surfaceAt(p.x, p.z) : 'grass';
      lastSurface = surfaceNow;
      const inWater = surfaceNow === 'water' && jumpY < 0.14;
      lastInWater = inWater;
      if (waterRippleTimer > 0) waterRippleTimer = Math.max(0, waterRippleTimer - dt);
      if (inWater) {
        if (wetness < 0.28) wetness = 0.28;
        wetness = Math.min(1.0, wetness + dt * 0.26);
        wetSlowTimer = 5.0;
        if ((actualSpeed > 0.12 || justLanded) && waterRippleTimer <= 0) {
          leafTrails.ripple?.(p.x, p.z, justLanded ? 0.95 : 0.65);
          waterRippleTimer = 0.30;
        }
      } else {
        if (wetSlowTimer > 0) wetSlowTimer = Math.max(0, wetSlowTimer - dt);
        if (wetness > 0) wetness = Math.max(0, wetness - dt * 0.20);
      }

      // tree trunk brush
      const nearTrunk = (ex && ex.nearTrunk) || null;
      const touchingTrunk = !!(nearTrunk && nearTrunk.dist < nearTrunk.r + 0.34 && jumpY < 0.55);
      const justBrushedTrunk = touchingTrunk && !wasTouchingTrunk && actualSpeed > 0.14;
      const justLeftTrunk = !touchingTrunk && wasTouchingTrunk;
      if (justBrushedTrunk) {
        trunkBump = 1.0;
        if (leafTrails && leafResource > 0.08) {
          for (let k = 0; k < 3; k++) {
            const ang = Math.random() * TWO_PI;
            leafTrails.spawnLeaf(
              p.x + Math.cos(ang) * 0.14,
              groundY + jumpY + 0.22 + Math.random() * 0.16,
              p.z + Math.sin(ang) * 0.14,
              Math.cos(ang) * 0.75,
              0.35 + Math.random() * 0.3,
              Math.sin(ang) * 0.75,
              konoha.config.leafMid,
              0.55,
            );
          }
        }
      }
      wasTouchingTrunk = touchingTrunk;
      lastTouchingTrunk = touchingTrunk;
      lastJustLeftTrunk = justLeftTrunk;
      trunkBump = Math.max(0, trunkBump - dt * 2.8);

      // bush foliage interaction
      const nearBush = (ex && ex.nearBush) || null;
      const inBush = !!(nearBush && nearBush.overlap > 0.02 && jumpY < 0.42);
      const justEnteredBush = inBush && !wasInBush;
      const justLeftBush = !inBush && wasInBush;
      wasInBush = inBush;
      lastInBush = inBush;
      lastBushOverlap = inBush ? nearBush.overlap : 0;
      lastJustEnteredBush = justEnteredBush;
      lastJustLeftBush = justLeftBush;

      lastJustJumped = justJumped;
      lastJustLanded = justLanded;
      lastLandImpact = landImpact;
      lastJustBrushedTrunk = justBrushedTrunk;

      if (actualSpeed > 0.08 || isJumping) {
        idleTime = 0;
        autoSpawnedIdleKin = false;
        if (controllingKonoha && leafkin.isActive()) {
          leafkin.dissolveAll();
        }
      } else {
        idleTime += dt;
        const allowIdleKin = ex ? ex.allowIdleKin !== false : true;
        if (
          controllingKonoha
          && autoSpawnLeafkin
          && allowIdleKin
          && idleTime > 7.5
          && !autoSpawnedIdleKin
          && !leafkin.isActive()
          && konoha.getIdleArtState() === 'idle'
        ) {
          autoSpawnedIdleKin = true;
          konoha.setForcePile(true);
          leafkin.spawn(konoha.group.position, leafResource, selectedKinBehavior, false, konoha.sampleAbsorbedLeafColors);
        }
      }
      if (!isJumping && clearance(p.x, p.z) >= R * 0.5) {
        lastSafeX = p.x;
        lastSafeZ = p.z;
        hasLastSafe = true;
      }

      // shed leaves & absorb from nearby trees
      const nearTree = (ex && ex.nearTree) || null;
      lastNearTree = nearTree;
      const minLeaves = konoha.getMinResource ? konoha.getMinResource() : 0.057;
      if (actualSpeed > 0.14) {
        const boostDrainMul = 1 + 0.10 * sprintBoost;
        const rate = ((state.speedMul || 1) > 1.2 ? 0.045 : 0.024) * konoha.config.shedRate * boostDrainMul;
        leafResource = Math.max(minLeaves, leafResource - rate * dt);
      }
      if (!nearTree) {
        absorbDelayTimer = 1.0;
      } else if (absorbDelayTimer > 0) {
        absorbDelayTimer = Math.max(0, absorbDelayTimer - dt);
      }
      const allowAbsorb = !!(nearTree && absorbDelayTimer <= 0 && leafResource < 0.998);
      lastAllowAbsorb = allowAbsorb;
      if (allowAbsorb) {
        leafResource = Math.min(1.0, leafResource + dt * 0.22);
        if (leafResource >= 0.998) absorbDelayTimer = 1.0;
      }

      const lentLeaves = leafkin.getBorrowedLeafCount ? leafkin.getBorrowedLeafCount() : 0;

      konoha.group.visible = group.visible;
      konoha.group.position.set(p.x, groundY + jumpY, p.z);
      konoha.update(dt, {
        speed: actualSpeed,
        walkSpeed: C.speed,
        runSpeed: C.speed * (C.runMul ?? 1.8),
        maxSpeed: SPD,
        velX: velocity.x,
        velZ: velocity.z,
        isRunning: (state.speedMul || 1) > 1.2,
        sprintBoost,
        isJumping,
        isGliding,
        jumpVel,
        justLanded,
        landImpact,
        jumpHeight: jumpY,
        groundY,
        idleTime,
        nightMix: state.nightMix || 0,
        nearTree,
        allowAbsorb,
        allowShed: actualSpeed > 0.14 && !allowAbsorb,
        trunk: touchingTrunk ? nearTrunk : null,
        trunkBump,
        wetness,
        resource: leafResource,
        lentLeaves,
        trails: leafTrails,
        time: clock,
        camPos: ex && ex.camPos,
        sunDir: ex && ex.sunDir,
      });

      const kinInX = (input && input.x) || 0;
      const kinInZ = (input && input.z) || 0;
      const kinHasInput = Math.hypot(kinInX, kinInZ) > 0.01;
      leafkin.update(dt, {
        konohaPos: konoha.group.position,
        konohaDanceAmt: konoha.getDanceAmt ? konoha.getDanceAmt() : 0,
        konohaIsDancing: konoha.isDancing ? konoha.isDancing() : false,
        getMoundHeightAt: konoha.getMoundHeightAt,
        getIdleArtWorldInfo: konoha.getIdleArtWorldInfo,
        pokeIdleArt: konoha.pokeIdleArt,
        collapseIdleArt: konoha.collapseIdleArt,
        kickArtRingSpin: konoha.kickArtRingSpin,
        setLeafColliders: konoha.setLeafColliders,
        sampleAbsorbedLeafColors: konoha.sampleAbsorbedLeafColors,
        konohaColorRevision: konoha.getColorRevision ? konoha.getColorRevision() : 1,
        updateMoundWade: konoha.updateMoundWade,
        triggerMoundScatter: konoha.triggerMoundScatter,
        nightMix: state.nightMix || 0,
        leafLight: konoha.config.leafLight,
        leafMid: konoha.config.leafMid,
        leafShadow: konoha.config.leafShadow,
        controlledCreatureId,
        playerInput: controlledCreatureId
          ? {
              moveX: kinInX,
              moveZ: kinInZ,
              running: isRunning,
              hasInput: kinHasInput,
              jumpPressed: !!(ex && ex.jumpPressed),
              jumpHeld: !!(ex && ex.jumpHeld),
            }
          : null,
        trails: leafTrails,
        sunDir: ex && ex.sunDir,
        simTime: clock,
      });
      if (controlledCreatureId && !getControlledCreature()) {
        controlledCreatureId = null;
      }
      lastKinAudioEvents = leafkin.consumeAudioEvents();
      leafTrails.update(dt, state.nightMix || 0);

      konoha.getCoreWorldPos(_coreWorld);
      lanternAnchor.position.set(0, Math.max(0.06, _coreWorld.y - p.y), 0);
    },
    getLeafState() {
      const leafSpeedMul = 0.52 + 0.48 * leafResource;
      const wetMul = 1.0 - 0.30 * wetness;
      const artShiftNow = pendingArtShift;
      pendingArtShift = false;
      const activeCtrl = getControlledCreature();
      return {
        resource: leafResource,
        activeLeaves: konoha.getActiveLeafCount ? konoha.getActiveLeafCount() : Math.round(leafResource * konoha.config.leafCount),
        totalOwnedLeaves: konoha.getTotalLeafCount ? konoha.getTotalLeafCount() : Math.round(leafResource * konoha.config.leafCount),
        lentLeaves: leafkin.getBorrowedLeafCount ? leafkin.getBorrowedLeafCount() : 0,
        maxLeaves: konoha.config.leafCount,
        nearTree: lastNearTree,
        allowAbsorb: lastAllowAbsorb,
        absorbDelayLeft: absorbDelayTimer,
        isJumping,
        isGliding,
        jumpVel,
        idleTime,
        inWater: lastInWater,
        surface: lastSurface,
        wetness,
        wetSlowLeft: wetSlowTimer,
        leafSpeedMul,
        wetMul,
        totalSpeedMul: leafSpeedMul * wetMul,
        danceAmt: konoha.getDanceAmt ? konoha.getDanceAmt() : 0,
        sprintCharge,
        sprintBoost,
        yawRate,
        justJumped: lastJustJumped,
        justLanded: lastJustLanded,
        landImpact: lastLandImpact,
        justBrushedTrunk: lastJustBrushedTrunk,
        justLeftTrunk: lastJustLeftTrunk,
        touchingTrunk: lastTouchingTrunk,
        trunkBump,
        inBush: lastInBush,
        bushOverlap: lastBushOverlap,
        justEnteredBush: lastJustEnteredBush,
        justLeftBush: lastJustLeftBush,
        autoSpawnLeafkin,
        leafkinActive: leafkin.isActive(),
        leafkinCount: leafkin.getKinCount(),
        creatureCount: leafkin.getActiveCreatures().length,
        kinCap: calcKinCountFromResource(leafResource),
        kinBehavior: selectedKinBehavior,
        controlledCreature: activeCtrl ? { id: activeCtrl.id, kind: activeCtrl.kind, name: activeCtrl.name } : null,
        selectionRing: leafkin.getSelectionRingState ? leafkin.getSelectionRingState() : { visible: false, alpha: 0, movedSinceSelect: false },
        idleArtState: konoha.getIdleArtState ? konoha.getIdleArtState() : 'idle',
        idleArtShape: konoha.getIdleArtShape ? konoha.getIdleArtShape() : 'smiley',
        pileStyle: konoha.getPileStyle ? konoha.getPileStyle() : 'mound',
        physStats: konoha.getPhysStats ? konoha.getPhysStats() : { disturbedCount: 0, coreRatio: 0, peak: 0 },
        kinAudioEvents: lastKinAudioEvents,
        artShift: artShiftNow,
      };
    },
    setLeafResource(v) {
      const minLeaves = konoha.getMinResource ? konoha.getMinResource() : 0.057;
      leafResource = Math.max(minLeaves, Math.min(1.0, Number(v) || 0));
    },
    clearLeafTrails() {
      leafTrails.clear();
    },
    triggerJumpGlide() {
      if (!isJumping) {
        isJumping = true;
        jumpVel = 3.85;
        peakJumpY = 0;
        isGliding = false;
      }
      autoGlideLeft = 1.35;
    },
    teleport(x, z, dx, dz) {
      groundY = world.heightAt(x, z) || 0;
      jumpY = 0; jumpVel = 0; isJumping = false; isGliding = false; autoGlideLeft = 0; idleTime = 0;
      autoSpawnedIdleKin = false;
      controlledCreatureId = null;
      leafkin.dissolveAll();
      sprintCharge = 0; sprintBoost = 0;
      wetness = 0; wetSlowTimer = 0; waterRippleTimer = 0; lastInWater = false;
      absorbDelayTimer = 0; trunkBump = 0; wasTouchingTrunk = false;
      lastSafeX = x; lastSafeZ = z; hasLastSafe = true;
      group.position.set(x, groundY, z);
      velocity.set(0, 0, 0);
      resetCollision();
      if (dx !== undefined && (dx || dz)) {
        const l = hypot2(dx, dz);
        moveDir.set(dx / l, 0, dz / l);
        heading = Math.atan2(moveDir.x, moveDir.z);
      }
      group.rotation.y = heading;
      konoha.group.position.set(x, groundY, z);
      konoha.snapAssembled();
    },
    setCastShadow(v) {
      konoha.setCastShadow(!!v);
      leafkin.setCastShadow(!!v);
    },
    prepareWarmup(on) {
      konoha.prepareWarmup(on);
      leafkin.prepareWarmup(on);
      leafTrails.prepareWarmup(on);
    },
    prepareEntrance() {
      idleTime = 0;
      autoSpawnedIdleKin = false;
      controlledCreatureId = null;
      konoha.prepareEntrance();
    },
    triggerAssemble() {
      idleTime = 0;
      autoSpawnedIdleKin = false;
      controlledCreatureId = null;
      if (leafkin.isActive()) leafkin.dissolveAll();
      konoha.triggerAssemble();
    },
    dispose() {
      scene.remove(group);
      scene.remove(konoha.group);
      konoha.dispose();
      leafkin.dispose();
      leafTrails.dispose();
    },
  };
}
