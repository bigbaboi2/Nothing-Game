// Watercolor Rim Cloud System & Sky Integration:
// World-anchored procedural watercolor clouds that dissolve the outer paper border and horizon cleanly,
// plus watercolor sky dome and layered clouds for low-angle & first-person views.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { state } from '../core/state.js';
import { createWatercolorSky } from './sky.js';

const CLOUD_GRID = 10;
const CLOUD_CELL = 4.8;
const CLOUD_SPAN = CLOUD_GRID * CLOUD_CELL;

const CLOUD_VERT = /* glsl */ `
  attribute vec4 aSlot; // x: grid ix, y: grid iz, z: scale, w: seed
  uniform float uTime;
  uniform vec2 uTravellerXZ;
  uniform vec2 uWindDir;
  varying vec2 vUv;
  varying float vSeed;
  varying float vDistT;
  varying float vDistCam;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  void main() {
    vUv = uv;
    float driftRate = 0.22;
    vec2 drift = normalize(length(uWindDir) > 1e-4 ? uWindDir : vec2(0.85, 0.52)) * (uTime * driftRate);
    vec2 base = aSlot.xy * ${CLOUD_CELL.toFixed(2)};
    vec2 shiftedTrav = uTravellerXZ - drift;
    vec2 wrapIdx = floor((shiftedTrav - base) / ${CLOUD_SPAN.toFixed(2)} + 0.5);
    vec2 id = aSlot.xy + wrapIdx * ${CLOUD_GRID.toFixed(1)};
    float jx = (hash21(id) - 0.5) * 2.2;
    float jz = (hash21(id + 19.3) - 0.5) * 2.2;
    float hRand = hash21(id + 47.1);
    vSeed = fract(aSlot.w + hRand);

    vec2 centerXZ = base + wrapIdx * ${CLOUD_SPAN.toFixed(2)} + vec2(jx, jz) + drift;
    float scale = aSlot.z * (0.85 + hRand * 0.45);
    float elevation = 0.16 + hRand * 0.34;
    vec3 wPos = vec3(centerXZ.x + position.x * scale, elevation + position.z * 0.12, centerXZ.y + position.y * scale);
    vDistT = length(centerXZ - uTravellerXZ);
    vDistCam = length(wPos - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * vec4(wPos, 1.0);
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform float uClearRadius;
  uniform float uOpacity;
  uniform float uNightMix;
  uniform float uFirstPerson;
  uniform vec3 uMistCol;
  varying vec2 vUv;
  varying float vSeed;
  varying float vDistT;
  varying float vDistCam;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float n2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return 0.55 * n2(p) + 0.30 * n2(p * 2.17 + vec2(9.2, 4.1)) + 0.15 * n2(p * 4.41 - vec2(3.7, 8.3));
  }

  void main() {
    float inFade = smoothstep(uClearRadius + 0.6, uClearRadius + 4.8, vDistT);
    float outFade = 1.0 - smoothstep(${(CLOUD_SPAN * 0.38).toFixed(2)}, ${(CLOUD_SPAN * 0.49).toFixed(2)}, vDistT);
    float camFade = smoothstep(2.8, 6.2, vDistCam);
    float maskEnv = inFade * outFade * camFade;
    if (maskEnv <= 0.005) discard;

    vec2 p = vUv * 2.0 - 1.0;
    float ang = vSeed * 6.283185;
    float cs = cos(ang), sn = sin(ang);
    p = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);

    // Multi-lobe watercolor cloud cluster
    float d0 = length(p * vec2(0.95, 1.15));
    float d1 = length((p - vec2(0.32, 0.12)) * vec2(1.15, 1.25));
    float d2 = length((p - vec2(-0.34, -0.08)) * vec2(1.1, 1.3));
    float d3 = length((p - vec2(0.05, -0.26)) * vec2(1.25, 1.35));
    float d = min(min(d0, d1), min(d2, d3));

    float gran = fbm(p * 3.4 + vec2(vSeed * 17.0, vSeed * 9.0));
    float puff = 1.0 - smoothstep(0.28, 0.92, d + (gran - 0.5) * 0.38);
    if (puff <= 0.01) discard;

    // Soft sunlit cream edge vs cool shadow mist underneath
    float lightBias = clamp(0.55 + (-p.x * 0.35 + p.y * 0.25) + (gran - 0.5) * 0.25, 0.0, 1.0);
    vec3 litCloud = mix(uMistCol * vec3(1.18, 1.16, 1.12) + vec3(0.05, 0.045, 0.035), vec3(0.30, 0.38, 0.56), uNightMix);
    vec3 shadeCloud = mix(uMistCol * 0.94, vec3(0.14, 0.20, 0.36), uNightMix);
    vec3 col = mix(shadeCloud, litCloud, lightBias);

    float fpScale = mix(1.0, 0.88, uFirstPerson);
    float alpha = clamp(puff * maskEnv * uOpacity * fpScale * 0.78, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createWatercolorHorizon({ scene, lights, daynight }) {
  const group = new THREE.Group();
  group.name = 'watercolor-horizon';
  scene.add(group);

  const sky = createWatercolorSky({ scene, lights, daynight });

  const settings = {
    cloudsEnabled: true,
    cloudOpacity: 0.92,
  };

  // World-Anchored Rim Clouds (1 InstancedMesh draw call)
  const cloudCount = CLOUD_GRID * CLOUD_GRID;
  const basePlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const cloudGeo = new THREE.InstancedBufferGeometry();
  cloudGeo.index = basePlane.index;
  cloudGeo.attributes.position = basePlane.attributes.position;
  cloudGeo.attributes.uv = basePlane.attributes.uv;
  const slotData = new Float32Array(cloudCount * 4);
  let ptr = 0;
  for (let iz = -5; iz < 5; iz++) {
    for (let ix = -5; ix < 5; ix++) {
      const h = Math.abs(Math.sin(ix * 12.9898 + iz * 78.233) * 43758.5453) % 1;
      slotData[ptr++] = ix;
      slotData[ptr++] = iz;
      slotData[ptr++] = 6.2 + h * 4.2;
      slotData[ptr++] = h;
    }
  }
  cloudGeo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slotData, 4));
  cloudGeo.instanceCount = cloudCount;

  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTravellerXZ: { value: new THREE.Vector2(0, 0) },
      uWindDir: { value: new THREE.Vector2(0.85, 0.52) },
      uClearRadius: { value: 7.5 },
      uOpacity: { value: settings.cloudOpacity },
      uNightMix: { value: 0 },
      uFirstPerson: { value: 0 },
      uMistCol: { value: new THREE.Color('#a0b99b') },
    },
    vertexShader: CLOUD_VERT,
    fragmentShader: CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rimClouds = new THREE.Mesh(cloudGeo, cloudMat);
  rimClouds.name = 'horizon-rim-clouds';
  rimClouds.frustumCulled = false;
  rimClouds.renderOrder = 8;
  group.add(rimClouds);

  const _mist = new THREE.Color();
  let simTime = 1.5;
  let nightMix = daynight && daynight.night ? 1 : 0;

  function update(dt, travellerPos, camera) {
    if (dt > 0) simTime += dt;
    const targetNight = daynight && daynight.night ? 1 : 0;
    if (dt <= 0) nightMix = targetNight;
    else if (nightMix !== targetNight) {
      nightMix = targetNight > nightMix ? Math.min(1, nightMix + dt / 1.6) : Math.max(0, nightMix - dt / 1.6);
    }

    const px = travellerPos ? travellerPos.x : 0;
    const pz = travellerPos ? travellerPos.z : 0;
    const activeR = state.activeWorldRadius || (CONFIG.REVEAL_RADIUS * CONFIG.TILE_SIZE);

    _mist.set(CONFIG.lights.fade.color || '#a0b99b');
    cloudMat.uniforms.uMistCol.value.copy(_mist);

    rimClouds.visible = settings.cloudsEnabled && settings.cloudOpacity > 0.01;
    const cu = cloudMat.uniforms;
    cu.uTime.value = simTime;
    cu.uTravellerXZ.value.set(px, pz);
    cu.uClearRadius.value = activeR + 0.5;
    cu.uOpacity.value = settings.cloudOpacity;
    cu.uNightMix.value = nightMix;
    cu.uFirstPerson.value = state.firstPerson ? 1 : 0;

    sky.update(dt, travellerPos, camera);
  }

  return {
    group,
    sky,
    settings,
    update,
    settle(travellerPos, camera) {
      update(0, travellerPos, camera);
    },
    setSkyEnabled(v) {
      sky.setEnabled(v);
    },
    setCloudsEnabled(v) {
      settings.cloudsEnabled = !!v;
      rimClouds.visible = settings.cloudsEnabled && settings.cloudOpacity > 0.01;
    },
    setCloudOpacity(v) {
      settings.cloudOpacity = Math.max(0, Math.min(1.5, Number(v) || 0));
    },
    dispose() {
      sky.dispose();
      scene.remove(group);
      basePlane.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
    },
  };
}
