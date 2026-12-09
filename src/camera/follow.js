// High-angle macro follow camera.
//
// - Long lens (fov ~27), ~53 deg down, north up: the look of a tilt-shift macro shot of a miniature.
// - The look target is a critically damped spring (exact integration, so it behaves the same at any
//   frame rate) chasing a point that leads the traveller in its movement direction; the steady-state
//   lag of the spring is pre-compensated, so the lead on screen is exactly `lookAhead`.
// - The target sits `screenUp` units toward the top of the screen from the traveller, so the traveller
//   stands a little below centre and the tiles rising ahead (north) are inside the frame.
// - Camera window (CONFIG.camera.zone, on by default): a still zone / soft zone / hard edge round the traveller replaces
//   the always-chasing spring target; see zoneStep. The spring above still smooths the window's moves.
// - A very slow, tiny drift keeps the frame alive like a hand-set tripod head (deterministic).
// - focusPoint / focusDistance (the traveller chest) feed the depth of field.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { sight } from '../world/world.js';
import { state } from '../core/state.js';

const DEG = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const MIN_PITCH_DEG = -38;
const MAX_PITCH_DEG = 82;

export function createFollowCamera({ aspect = 16 / 9 } = {}) {
  const C = CONFIG.camera;
  const camera = new THREE.PerspectiveCamera(C.fov, aspect, C.near, C.far);
  camera.name = 'follow-camera';
  let basePose = { ...C };
  let pose = { ...C };
  const userGoal = { yaw: 0, pitch: 0, zoom: 0 };
  const userCur = { yaw: 0, pitch: 0, zoom: 0 };
  function syncPose() {
    pose.yawDeg = basePose.yawDeg + userCur.yaw;
    pose.pitchDeg = Math.min(MAX_PITCH_DEG, Math.max(MIN_PITCH_DEG, basePose.pitchDeg + userCur.pitch));
    pose.distance = Math.min(28, Math.max(3.5, basePose.distance + userCur.zoom));
  }
  const target = new THREE.Vector3(); // smoothed look-at point
  const targetVel = new THREE.Vector3(); // spring velocity of the look-at point
  const focusPoint = new THREE.Vector3(); // what must be sharp (the traveller chest)
  const _want = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const prevGoal = new THREE.Vector3(); // goal of the previous update
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _fpFwd = new THREE.Vector3();
  let clock = 0; // drift clock (sum of dt since the last snap)
  let fpActive = false;
  let fpNeedsHeading = false;
  let fpYaw = 180; // north (-Z)
  let fpPitch = -5;
  let coActive = false;
  let coYaw = 0.25;
  let coPitch = 0.34;
  let coDist = 3.2;
  let coGoalYaw = 0.25;
  let coGoalPitch = 0.34;
  let coGoalDist = 3.2;
  const coLook = new THREE.Vector3();
  const CO_TARGET_Y = 0.24;

  // ---- sight assist ---------------------------------------------------------------------------
  // When a LARGE piece (house, tower, stall: what world.js make-room cannot tip aside) hides the traveller for longer than
  // assist.delay seconds, the lens eases a little: up by at most pitchMax degrees and / or round by at most yawMax, the
  // first candidate that clears him. It eases back once the plain view has been clear for assist.release seconds. The
  // offsets are added to the active pose (so they compose with the V views) and are critically damped: no jerk.
  // Off for steep poses (map) and while the atlas page is open.
  const AS = C.assist || { enabled: false };
  const AS_HEIGHTS = [0.35, 0.65, 0.95]; // fractions of TRAVELLER_HEIGHT: thigh, chest, hat
  let aYaw = 0; let aPitch = 0; let aYawV = 0; let aPitchV = 0; // eased offsets (degrees) and their rates
  let gYaw = 0; let gPitch = 0; // goals
  let occT = 0; let clearT = 0; let checkT = 0; let heldT = 0;
  let gate = null; // optional () => boolean: true = assist paused (atlas page open)
  const _cam = new THREE.Vector3();
  /** Rays (of 3) from the figure to where the lens would stand with these offsets that a large piece blocks. */
  function assistBlocked(traveller, yawOff, pitchOff) {
    const w = sight.world;
    if (!w || !w.sightBlocked) return 0;
    const yaw = (pose.yawDeg + yawOff) * DEG;
    const pitch = Math.min(80, pose.pitchDeg + pitchOff) * DEG;
    const h = Math.cos(pitch) * pose.distance;
    _cam.set(target.x + Math.sin(yaw) * h, target.y + Math.sin(pitch) * pose.distance, target.z + Math.cos(yaw) * h);
    let n = 0;
    for (let i = 0; i < AS_HEIGHTS.length; i++) {
      const ox = traveller.position.x; const oy = traveller.position.y + CONFIG.TRAVELLER_HEIGHT * AS_HEIGHTS[i]; const oz = traveller.position.z;
      let dx = _cam.x - ox; let dy = _cam.y - oy; let dz = _cam.z - oz;
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      if (w.sightBlocked(ox, oy, oz, dx, dy, dz, l - camera.near)) n++;
    }
    return n;
  }
  function assistOn() {
    if (AS.enabled === false || pose.pitchDeg > 60) return false;
    return gate === null || !gate();
  }
  function assistPick(traveller, baseN) {
    const P = AS.pitchMax ?? 10; const Y = AS.yawMax ?? 14;
    // gentlest first: a small lift, a small slide either way, then the full amounts, then both together
    const cand = [[0, P * 0.5], [Y * 0.5, 0], [-Y * 0.5, 0], [0, P], [Y, 0], [-Y, 0], [Y * 0.5, P * 0.5], [-Y * 0.5, P * 0.5], [Y, P], [-Y, P]];
    let best = -1; let bestN = baseN;
    for (let i = 0; i < cand.length; i++) {
      if (pose.pitchDeg + cand[i][1] > 62) continue;
      const n = assistBlocked(traveller, cand[i][0], cand[i][1]);
      if (n < bestN) { bestN = n; best = i; if (n === 0) break; }
    }
    // still partly hidden (he stands right behind a house): one wider tier, far x the amounts, taken only when it shows more of him
    if (bestN >= 1 && (AS.far ?? 1) > 1) {
      const f = AS.far; const c2 = [[0, P * f], [Y * f, P], [-Y * f, P], [Y * f, P * f], [-Y * f, P * f]];
      for (let i = 0; i < c2.length; i++) {
        if (pose.pitchDeg + c2[i][1] > 62) continue;
        const n = assistBlocked(traveller, c2[i][0], c2[i][1]);
        if (n < bestN) { bestN = n; best = cand.length; cand.push(c2[i]); if (n === 0) break; }
      }
    }
    if (best >= 0) { gYaw = cand[best][0]; gPitch = cand[best][1]; heldT = 0; }
  }
  /** One step of the assist: decide (10 times a second), then ease. `force` (snap) decides and arrives at once. */
  function updateAssist(dt, traveller, force) {
    if (!assistOn()) { gYaw = 0; gPitch = 0; occT = 0; clearT = 0; } else {
      checkT -= dt; heldT += dt;
      if (checkT <= 0 || force) {
        const step = force ? 0 : (AS.interval ?? 0.1);
        checkT = AS.interval ?? 0.1;
        const baseN = assistBlocked(traveller, 0, 0);
        const hidden = baseN >= 2; // two of thigh / chest / hat covered
        if (hidden) { occT += step; clearT = 0; } else { clearT += step; occT = 0; }
        if (gYaw === 0 && gPitch === 0) {
          if (hidden && (force || occT >= (AS.delay ?? 0.4))) assistPick(traveller, baseN);
        } else if (!hidden) {
          if (clearT >= (AS.release ?? 0.6)) { gYaw = 0; gPitch = 0; }
        } else if (heldT > (AS.rethink ?? 1.2) && assistBlocked(traveller, gYaw, gPitch) >= 2) {
          // the chosen offset no longer clears him (he walked on behind the house): look again, from the gentlest
          const py = gYaw; const pp = gPitch; gYaw = 0; gPitch = 0;
          assistPick(traveller, baseN);
          if (gYaw === 0 && gPitch === 0) { gYaw = py; gPitch = pp; heldT = 0; }
        }
      }
    }
    if (force) { aYaw = gYaw; aPitch = gPitch; aYawV = 0; aPitchV = 0; return; }
    if (dt <= 0) return;
    // critically damped (exact step), like the look target
    const om = 2 / Math.max(0.05, AS.ease ?? 0.7); const e = Math.exp(-om * dt);
    let d = aYaw - gYaw; let tmp = (aYawV + om * d) * dt; aYawV = (aYawV - om * tmp) * e; aYaw = gYaw + (d + tmp) * e;
    d = aPitch - gPitch; tmp = (aPitchV + om * d) * dt; aPitchV = (aPitchV - om * tmp) * e; aPitch = gPitch + (d + tmp) * e;
    if (gYaw === 0 && Math.abs(aYaw) < 1e-3 && Math.abs(aYawV) < 1e-3) { aYaw = 0; aYawV = 0; }
    if (gPitch === 0 && Math.abs(aPitch) < 1e-3 && Math.abs(aPitchV) < 1e-3) { aPitch = 0; aPitchV = 0; }
  }

  function wanted(traveller, steady) {
    const yaw = (pose.yawDeg + aYaw) * DEG;
    // ground-plane screen axes: "up the screen" and "screen right"
    const ux = -Math.sin(yaw);
    const uz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const v = traveller.velocity;
    // lead = look-ahead + compensation of the spring lag (lag of a critically damped follower = v * smoothTime)
    const lead = pose.lookAhead / CONFIG.player.speed + (steady ? 0 : pose.smoothTime);
    // extra lead for the part of the motion that runs down the screen (toward the camera)
    const down = Math.max(0, -(v.x * ux + v.z * uz));
    const extra = (Math.max(pose.lookAheadSouth ?? pose.lookAhead, pose.lookAhead) - pose.lookAhead) * down / CONFIG.player.speed;
    const su = pose.screenUp || 0;
    const sr = pose.screenRight || 0;
    _want.set(
      traveller.position.x + v.x * lead - ux * extra + ux * su + rx * sr,
      traveller.position.y + (pose.targetHeight || 0),
      traveller.position.z + v.z * lead - uz * extra + uz * su + rz * sr,
    );
    return _want;
  }

  // ---- camera window (CONFIG.camera.zone) ---------------------------------------------------------------------------
  // zc = centre of the window on the ground. Each step, per screen axis (right / up): while the traveller moves outward
  // inside the soft zone, zc follows by that step x smoothstep(still edge, hard edge, offset), so the camera is still in
  // the still zone and matches his speed at the hard edge (a hard clamp stops him ever leaving it). Steady walking one
  // way (walkT) also eases zc toward a point ahead of him (the look-ahead), lag-compensated, so he walks with room in front.
  const ZN = C.zone || { enabled: false };
  const zc = new THREE.Vector3();
  const zPrev = new THREE.Vector3(); // traveller position at the previous zone step
  const zDir = new THREE.Vector2(); // smoothed walking direction (x, z)
  let walkT = 0;
  let zoneLive = false; // zc valid (set by snap or the first zone step)
  function zoneOn() {
    return ZN.enabled !== false && pose.zone !== false && pose.pitchDeg + aPitch <= 60;
  }
  function zoneStep(traveller, dt) {
    const p = traveller.position;
    if (!zoneLive) { zc.copy(p); zPrev.copy(p); zDir.set(0, 0); walkT = 0; zoneLive = true; }
    const yaw = (pose.yawDeg + aYaw) * DEG;
    const ux = -Math.sin(yaw); const uz = -Math.cos(yaw); const rx = Math.cos(yaw); const rz = -Math.sin(yaw);
    const k = pose.distance / C.distance;
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // offsets / step of the traveller in screen axes
    let oR = (p.x - zc.x) * rx + (p.z - zc.z) * rz;
    let oU = (p.x - zc.x) * ux + (p.z - zc.z) * uz;
    const dR = (p.x - zPrev.x) * rx + (p.z - zPrev.z) * rz;
    const dU = (p.x - zPrev.x) * ux + (p.z - zPrev.z) * uz;
    zPrev.copy(p);
    const sR = ZN.stillR * k; const hR = ZN.hardR * k;
    const sU = (oU >= 0 ? ZN.stillUp : ZN.stillDown) * k; const hU = (oU >= 0 ? ZN.hardUp : ZN.hardDown) * k;
    // steady walk one way -> w (0..1): the window travels with him and slides ahead of him
    const vx = traveller.velocity.x; const vz = traveller.velocity.z; const v = Math.hypot(vx, vz);
    if (v > 0.25 && dt > 0) {
      const nx = vx / v; const nz = vz / v;
      const a = 1 - Math.exp(-dt / 0.35);
      if (zDir.lengthSq() < 0.01) zDir.set(nx, nz);
      else { zDir.x += (nx - zDir.x) * a; zDir.y += (nz - zDir.y) * a; }
      const dl = zDir.length() || 1;
      walkT = (nx * zDir.x + nz * zDir.y) / dl > 0.7 ? walkT + dt : Math.max(0, walkT - 3 * dt); // a wiggle or a slide round a stone does not reset it
    } else walkT = 0;
    const w = sm(ZN.leadAfter[0], ZN.leadAfter[1], walkT - dt * 0.5); // middle of the step
    // follow his step: x soft-zone factor while he moves outward, x w (carried along) once he walks steadily
    // factor at the middle of the step (second order: the window path does not depend on the frame rate)
    const fR = dR * oR > 0 ? sm(sR, hR, Math.abs(oR - dR * 0.5)) : 0;
    const fU = dU * oU > 0 ? sm(sU, hU, Math.abs(oU - dU * 0.5)) : 0;
    let mR = dR * Math.max(fR, w); let mU = dU * Math.max(fU, w);
    oR -= mR; oU -= mU;
    if (w > 0 && dt > 0) {
      const nx = vx / v; const nz = vz / v;
      const down = Math.max(0, -(nx * ux + nz * uz));
      const look = (pose.lookAhead + (Math.max(pose.lookAheadSouth ?? pose.lookAhead, pose.lookAhead) - pose.lookAhead) * down) * k + v * ZN.smoothTime; // + the lag of the smoothing spring
      // the offset he should have from the centre (centre `look` ahead of him), kept inside the hard edges
      let lR = -(nx * rx + nz * rz) * look; let lU = -(nx * ux + nz * uz) * look;
      lR = Math.max(-(hR - 0.1 * k), Math.min(hR - 0.1 * k, lR));
      lU = Math.max(-(ZN.hardDown - 0.1) * k, Math.min((ZN.hardUp - 0.1) * k, lU));
      // slide toward it: exponential (leadTau) but never faster than leadRate x his speed, so the catch-up is calm
      const gR = oR - lR; const gU = oU - lU; const g = Math.hypot(gR, gU);
      if (g > 1e-5) {
        const d = Math.min(g * (1 - Math.exp(-dt / ZN.leadTau)), (ZN.leadRate ?? 1.2) * v * dt) * w;
        mR += gR / g * d; mU += gU / g * d; oR -= gR / g * d; oU -= gU / g * d;
      }
    }
    // hard edges: he never leaves the window
    const hU2 = (oU >= 0 ? ZN.hardUp : ZN.hardDown) * k;
    if (Math.abs(oR) > hR) { const c = oR - Math.sign(oR) * hR; mR += c; }
    if (Math.abs(oU) > hU2) { const c = oU - Math.sign(oU) * hU2; mU += c; }
    zc.x += mR * rx + mU * ux; zc.z += mR * rz + mU * uz;
    zc.y = p.y;
    const su = pose.screenUp || 0; const sr = pose.screenRight || 0;
    _want.set(zc.x + ux * su + rx * sr, p.y + (pose.targetHeight || 0), zc.z + uz * su + rz * sr);
    return _want;
  }

  function setFocus(traveller) {
    focusPoint.copy(traveller.position);
    focusPoint.y += CONFIG.TRAVELLER_HEIGHT * (pose.focusHeight ?? 0.6);
  }

  function place() {
    const pitch = (pose.pitchDeg + aPitch) * DEG;
    const yaw = (pose.yawDeg + aYaw) * DEG;
    const h = Math.cos(pitch) * pose.distance;
    camera.position.set(target.x + Math.sin(yaw) * h, target.y + Math.sin(pitch) * pose.distance, target.z + Math.cos(yaw) * h);
    camera.up.set(0, 1, 0);
    if (pose.pitchDeg + aPitch >= 88.5) camera.up.set(-Math.sin(yaw), 0, -Math.cos(yaw)); // straight down: keep north up
    const amp = pose.driftAmp || 0;
    if (amp > 0 && pose.pitchDeg < 88.5) {
      // slow drift across and along the lens axis plane; the look target does not move
      const w = TWO_PI * (pose.driftHz || 0.07);
      const a = amp * Math.sin(clock * w);
      const b = amp * 0.6 * Math.sin(clock * w * 1.37 + 1.7);
      _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      _up.set(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
      camera.position.addScaledVector(_right, a).addScaledVector(_up, b);
    }
    // keep lens safely above ground; when pitching upward (pitch <= 0), pivot lookY smoothly up
    const minY = target.y + Math.max(0.22, camera.near + 0.14);
    let lookY = target.y;
    if (camera.position.y < minY) {
      const deficit = minY - camera.position.y;
      camera.position.y = minY;
      lookY += deficit;
    }
    _look.set(target.x, lookY, target.z);
    const fx = _look.x - camera.position.x;
    const fz = _look.z - camera.position.z;
    const fl = Math.hypot(fx, fz);
    if (fl > 1e-4) {
      state.camForwardX = fx / fl;
      state.camForwardZ = fz / fl;
    }
    state.camPitch = pose.pitchDeg + aPitch; // world.js make-room: how steeply the sight line climbs
    camera.lookAt(_look);
    if (camera.fov !== pose.fov) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  /** Exact critically damped spring step for one axis (stable and frame-rate independent). */
  function damp(axis, goal, omega, e, dt) {
    const d = target[axis] - goal;
    const tmp = (targetVel[axis] + omega * d) * dt;
    targetVel[axis] = (targetVel[axis] - omega * tmp) * e;
    target[axis] = goal + (d + tmp) * e;
  }

  function placeFirstPerson(traveller) {
    if (fpNeedsHeading) {
      fpNeedsHeading = false;
      const md = traveller.moveDir;
      fpYaw = md && (md.x || md.z) ? (Math.atan2(md.x, md.z) * 180) / Math.PI : 180;
    }
    const spd = Math.min(1, (traveller.speed || 0) / Math.max(0.1, CONFIG.player.speed));
    const bob = Math.sin(clock * 8.0) * 0.015 * spd;
    camera.position.set(traveller.position.x, traveller.position.y + 0.56 + bob, traveller.position.z);
    const yr = fpYaw * DEG;
    const pr = fpPitch * DEG;
    _fpFwd.set(Math.sin(yr) * Math.cos(pr), Math.sin(pr), Math.cos(yr) * Math.cos(pr));
    target.copy(camera.position).addScaledVector(_fpFwd, 4.5);
    focusPoint.copy(camera.position).addScaledVector(_fpFwd, 5.5);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    state.camForwardX = Math.sin(yr);
    state.camForwardZ = Math.cos(yr);
    state.viewReach = basePose.reach || 0.8;
    const wantFov = pose.fov || 62;
    if (camera.fov !== wantFov) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    state.camPitch = Math.max(0, -fpPitch);
  }

  return {
    /** The THREE.PerspectiveCamera used for rendering and raycasting. */
    camera,
    target,
    focusPoint,
    /** Distance from the camera to focusPoint (world units) - for depth-of-field. */
    get focusDistance() { return camera.position.distanceTo(focusPoint); },
    get pose() { return pose; },
    get isFirstPerson() { return fpActive; },
    get isCreatureOrbit() { return coActive; },
    get firstPersonAngles() { return { yaw: fpYaw, pitch: fpPitch }; },
    /** Pause sight assist when fn() returns true, such as while the atlas page is open. */
    setAssistGate(fn) { gate = fn || null; },
    setCreatureOrbit(active, targetPos = null) {
      const next = !!active;
      if (next && !coActive) {
        coActive = true;
        if (targetPos) {
          coLook.copy(target);
          const dx = camera.position.x - targetPos.x;
          const dz = camera.position.z - targetPos.z;
          const dy = camera.position.y - (targetPos.y + CO_TARGET_Y);
          coYaw = Math.atan2(dx, dz);
          coGoalYaw = coYaw;
          coDist = Math.min(11.0, Math.max(1.8, Math.hypot(dx, dy, dz) * 0.72));
          coGoalDist = 3.2;
          coPitch = Math.min(1.25, Math.max(0.14, Math.atan2(dy, Math.hypot(dx, dz) || 1)));
          coGoalPitch = 0.34;
        }
      } else if (!next && coActive) {
        coActive = false;
        target.copy(coLook);
        prevGoal.copy(coLook);
        targetVel.set(0, 0, 0);
        zoneLive = false;
      }
    },
    addCreatureOrbit(dYawRad, dPitchRad) {
      coGoalYaw += dYawRad;
      coGoalPitch = Math.min(1.28, Math.max(0.10, coGoalPitch + dPitchRad));
    },
    addCreatureZoom(dDist) {
      coGoalDist = Math.min(11.0, Math.max(1.8, coGoalDist + dDist));
    },
    addFirstPersonLook(dYawDeg, dPitchDeg) {
      fpYaw += dYawDeg;
      fpPitch = Math.min(48, Math.max(-42, fpPitch + dPitchDeg));
    },
    update(dt, traveller, creatureTargetPos = null) {
      if (coActive && creatureTargetPos) {
        const ce = dt > 0 ? (1 - Math.exp(-dt * 9.0)) : 1;
        coYaw += (coGoalYaw - coYaw) * ce;
        coPitch += (coGoalPitch - coPitch) * ce;
        coDist += (coGoalDist - coDist) * ce;
        const feXZ = dt > 0 ? (1 - Math.exp(-dt * 8.5)) : 1;
        const feY = dt > 0 ? (1 - Math.exp(-dt * 6.5)) : 1;
        coLook.x += (creatureTargetPos.x - coLook.x) * feXZ;
        coLook.z += (creatureTargetPos.z - coLook.z) * feXZ;
        coLook.y += ((creatureTargetPos.y + CO_TARGET_Y) - coLook.y) * feY;
        const hDist = Math.cos(coPitch) * coDist;
        camera.position.set(
          coLook.x + Math.sin(coYaw) * hDist,
          coLook.y + Math.sin(coPitch) * coDist,
          coLook.z + Math.cos(coYaw) * hDist,
        );
        camera.up.set(0, 1, 0);
        camera.lookAt(coLook);
        focusPoint.copy(coLook);
        target.copy(coLook);
        const fx = coLook.x - camera.position.x;
        const fz = coLook.z - camera.position.z;
        const fl = Math.hypot(fx, fz);
        if (fl > 1e-4) {
          state.camForwardX = fx / fl;
          state.camForwardZ = fz / fl;
        }
        state.camPitch = (coPitch * 180) / Math.PI;
        const wantFov = 40;
        if (camera.fov !== wantFov) {
          camera.fov = wantFov;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld();
        return;
      }
      if (fpActive) {
        if (dt > 0) clock += dt;
        placeFirstPerson(traveller);
        return;
      }
      if (dt > 0) {
        const ua = 1 - Math.exp(-dt / 0.09);
        userCur.yaw += (userGoal.yaw - userCur.yaw) * ua;
        userCur.pitch += (userGoal.pitch - userCur.pitch) * ua;
        userCur.zoom += (userGoal.zoom - userCur.zoom) * ua;
        syncPose();
        const zoomReach = Math.max(0, (pose.distance - 10) * 0.16);
        const effPitch = Math.max(0, pose.pitchDeg + aPitch);
        const lowPitchReach = Math.max(0, (36 - effPitch) * 0.08);
        state.viewReach = Math.max(basePose.reach || 0, Math.min(4.0, zoomReach + lowPitchReach));
        clock += dt;
        const zone = zoneOn();
        if (!zone) zoneLive = false;
        const goal = zone ? zoneStep(traveller, dt) : wanted(traveller);
        const omega = 2 / Math.max(0.01, zone ? ZN.smoothTime : pose.smoothTime);
        const e = Math.exp(-omega * dt);
        // chase the goal at the middle of the step (second-order accurate for a moving goal, so the
        // camera path does not depend on the frame rate)
        damp('x', (goal.x + prevGoal.x) * 0.5, omega, e, dt);
        damp('y', (goal.y + prevGoal.y) * 0.5, omega, e, dt);
        damp('z', (goal.z + prevGoal.z) * 0.5, omega, e, dt);
        prevGoal.copy(goal);
        updateAssist(dt, traveller, false);
      }
      setFocus(traveller);
      place();
    },
    /** Place the camera at the traveller's initial position without smoothing. */
    snap(traveller) {
      if (fpActive) {
        fpNeedsHeading = true;
        clock = 0;
        placeFirstPerson(traveller);
        return;
      }
      aYaw = 0; aPitch = 0; gYaw = 0; gPitch = 0; aYawV = 0; aPitchV = 0; occT = 0; clearT = 0; checkT = 0;
      target.copy(wanted(traveller, true)); // where the spring would sit in steady state
      updateAssist(0, traveller, true);
      if (aYaw !== 0) target.copy(wanted(traveller, true));
      prevGoal.copy(wanted(traveller));
      zoneLive = false;
      if (zoneOn()) {
        // the window starts centred on him, or (walking) already in its steady lead: the frame matches the spring's
        const p = traveller.position;
        zoneStep(traveller, 0);
        const v = Math.hypot(traveller.velocity.x, traveller.velocity.z);
        if (v > 0.25) {
          const su = pose.screenUp || 0; const yaw = (pose.yawDeg + aYaw) * DEG;
          // steady state of the spring path: target = him + screenUp + lead, so the window centre = target - screenUp
          zc.set(target.x + Math.sin(yaw) * su, p.y, target.z + Math.cos(yaw) * su);
          zDir.set(traveller.velocity.x / v, traveller.velocity.z / v);
          walkT = ZN.leadAfter[1];
        }
        target.copy(zoneStep(traveller, 0));
        prevGoal.copy(target);
      }
      targetVel.set(traveller.velocity.x, 0, traveller.velocity.z);
      clock = 0;
      setFocus(traveller);
      place();
    },
    /** Override any of {distance,pitchDeg,yawDeg,fov,lookAhead,smoothTime,screenUp,screenRight,targetHeight,driftAmp,firstPerson}; null restores the defaults. */
    setPose(overrides) {
      const nextFp = Boolean(overrides && overrides.firstPerson);
      if (!fpActive && nextFp) {
        fpActive = true;
        fpNeedsHeading = true;
        fpPitch = -4;
        state.firstPerson = true;
        camera.near = 0.08;
        camera.updateProjectionMatrix();
      } else if (fpActive && !nextFp) {
        fpActive = false;
        state.firstPerson = false;
        camera.near = C.near;
        camera.updateProjectionMatrix();
      }
      basePose = { ...C, ...(overrides || {}) };
      pose = { ...basePose };
      if (!fpActive) syncPose();
    },
    addOrbit(dYaw, dPitch) {
      userGoal.yaw += dYaw;
      userGoal.pitch = Math.min(MAX_PITCH_DEG - basePose.pitchDeg, Math.max(MIN_PITCH_DEG - basePose.pitchDeg, userGoal.pitch + dPitch));
    },
    addZoom(dDist) {
      userGoal.zoom = Math.min(28 - basePose.distance, Math.max(3.5 - basePose.distance, userGoal.zoom + dDist));
    },
    resetCamera() { userGoal.yaw = 0; userGoal.pitch = 0; userGoal.zoom = 0; state.viewReach = basePose.reach || 0; },
    setAspect(a) {
      camera.aspect = a;
      camera.updateProjectionMatrix();
    },
  };
}
