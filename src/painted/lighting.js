import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function groveLighting(renderer,scene,camera,floor) {
  const groundShadow=new T.Mesh(floor.geometry,new T.ShadowMaterial({color:'#2c4a55',opacity:.44,depthWrite:false}));
  groundShadow.position.y=.006;
  groundShadow.receiveShadow=true;
  groundShadow.renderOrder=-2;
  scene.traverse(mesh=>{
    if(mesh.isMesh && mesh!==floor && mesh.material.depthWrite!==false){
      mesh.castShadow=true;mesh.receiveShadow=true;
    }
  });
  scene.add(groundShadow,new T.HemisphereLight('#f5f8e9','#90a9a1',1.58));
  const sun=new T.DirectionalLight('#ffebc7',1.82);
  sun.position.set(-8,13,6);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.2,far:58});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.023;sun.shadow.bias=-.00024;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  // Grounded silhouettes stay stable through camera turns and gentle tip motion.
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  scene.add(sun);
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer=new EffectComposer(renderer,target);
  composer.addPass(new RenderPass(scene,camera));
  composer.addPass(new UnrealBloomPass(new T.Vector2(1,1),.19,.45,.77));
  composer.addPass(new ShaderPass({
    uniforms:{tDiffuse:{value:null}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D tDiffuse;varying vec2 coord;
      void main(){vec3 c=texture2D(tDiffuse,coord).rgb;
        float lum=dot(c,vec3(.2126,.7152,.0722));
        c*=mix(vec3(.945,1.018,1.055),vec3(1.052,1.012,.967),smoothstep(.10,.78,lum));
        c*=1.-.074*smoothstep(.24,.72,length(coord-.5));
        gl_FragColor=vec4(c,1.);}`
  }));
  composer.addPass(new OutputPass());
  return composer;
}
