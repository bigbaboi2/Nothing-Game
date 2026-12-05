import { createPollinators } from '../life/pollinators.js';
import { createControls } from '../player/controls.js';
import { state } from '../core/state.js';
import { wildflowers } from './wildflowers.js';
import * as T from 'three';
import { groveLighting } from './lighting.js';
import { illustratedTrees } from './illustrated-trees.js';
import { understory } from './understory.js';
import { cottage, stoneGarden } from './solids.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mulberry32 } from '../core/rng.js';

const waterline = x => -4 + 0.8 * Math.sin(x * 0.38);
const trail = z => 0.7 * Math.sin((z + 4) * 0.48);
const assetRoot = import.meta.env.BASE_URL + 'painted/';

function landscape(grass) {
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  return new T.Mesh(new T.PlaneGeometry(110, 110).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { meadow: {value: grass}, clock: {value: 0} },
    vertexShader: `varying vec2 land; varying float distanceToEye;
      void main(){land=position.xz;vec4 eye=modelViewMatrix*vec4(position,1.);distanceToEye=-eye.z;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `uniform sampler2D meadow;uniform float clock;varying vec2 land; varying float distanceToEye;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=land;float n=noise(p*2.4), grain=noise(p*40.);
        vec3 grass=texture2D(meadow,p*.19).rgb*(.85+.22*noise(p*.43));
        float path=abs(p.x-.7*sin((p.y+4.)*.48));
        vec3 sand=mix(vec3(.49,.34,.19),vec3(.83,.69,.44),.58*n+.42*grain);
        vec2 slab=p*vec2(2.8,4.8);slab.x+=floor(slab.y)*.47;
        float stone=1.-smoothstep(.29,.46,length((fract(slab)-.5)*vec2(.97,1.14)));
        sand=mix(sand,vec3(.51,.45,.32)*(.88+.2*grain),stone*noise(floor(slab))*.6);
        vec3 c=mix(sand,grass,smoothstep(.62,.96,path+.20*(n-.5)));
        float bank=abs(p.y+4.-.8*sin(p.x*.38))+.065*(n-.5);
        c=mix(sand*.88,c,smoothstep(1.0,1.32,bank));
        float wave=sin(31.*p.y+1.4*sin(p.x*4.+clock*.6)+clock*1.4);
        vec3 water=mix(vec3(.06,.31,.31),vec3(.24,.59,.50),.3*n+.7*smoothstep(.3,1.0,bank));
        water+=vec3(.22,.23,.16)*smoothstep(.89,1.,wave)*smoothstep(.51,.73,noise(p*vec2(2.,11.)));
        c=mix(water,c,smoothstep(.93,1.02,bank));c+=vec3(.17,.18,.12)*(1.-smoothstep(.0,.035,abs(bank-.95)));
        c*=.86+.19*smoothstep(.26,.73,noise(p*.72));
        c=mix(c,vec3(.48,.65,.58),smoothstep(16.,48.,distanceToEye)*.85);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
}

export async function startGrove() {
  const random = mulberry32(42137);
  const renderer = new T.WebGLRenderer({canvas:document.querySelector('#atlas'), antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(31,1,.1,100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minDistance=4; controls.maxDistance=21;
  controls.minPolarAngle=.68; controls.maxPolarAngle=1.28;
  const requested=new URLSearchParams(location.search).get('view'), board=requested==='board';
  scene.background=new T.Color(board?'#e5e2d6':'#c4dbce');
  scene.fog=new T.FogExp2('#bcd6c7',board?0:.034);
  const loader=new T.TextureLoader();
  const names=['oak','birch','facade','sidewall','shingles','stone','traveller','frond','meadow'];
  const textures=Object.fromEntries(await Promise.all(names.map(async name=>{
    const texture=await loader.loadAsync(assetRoot+name+'.webp');
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return [name,texture];
  })));
  const floor=landscape(textures.meadow);
  if(board)floor.material=new T.MeshBasicMaterial({color:'#e5e2d6'});
  scene.add(floor);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
  const ctx=shadowCanvas.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(22,44,39,.48)');fade.addColorStop(.45,'rgba(35,59,43,.23)');fade.addColorStop(1,'rgba(44,67,48,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
  const shadowPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const hero=new T.Group(), trunks=[], flowerBeds=[]; scene.add(hero);
  const materials=new Map();
  const trees=illustratedTrees(textures);
  function plant(name,x,z,height,flip=false){
    const texture=textures[name],width=height*texture.image.width/texture.image.height;
    if(name==='oak'||name==='birch') {trees.place(name,x,z,height,flip);trunks.push([x,z,height*.085]);}
    else {
    if(!materials.has(name))materials.set(name,new T.SpriteMaterial({map:texture,alphaTest:.10,depthWrite:false}));
    const sprite=new T.Sprite(materials.get(name));
    sprite.center.set(.5,0);sprite.position.set(x,.018,z);
    sprite.scale.set(width,height,1);hero.position.set(x,0,z);sprite.position.set(0,.018,0);hero.add(sprite);
    }
    const shadow=new T.Mesh(shadowPlane,shadowMat);
    shadow.scale.set(width*.83,1,width*.37);shadow.position.set(x,.013,z+.04);
    shadow.renderOrder=-1;if(name==='traveller'){shadow.position.set(0,.013,.04);hero.add(shadow);}else scene.add(shadow);

  }
  plant('oak',-3.6,-.35,5.8);const wind={value:0}; const plants=understory(wind,textures.frond); plants.place('shrub',-1.6,1.6,1.15); plants.place('grass',-1.1,2.05,.8);
  const stones=stoneGarden(textures.stone);
  stones.place(2.35,.65,.74); stones.place(1.75,.99,.50); stones.place(2.95,.84,.38);plant('traveller',.25,2.1,1.14);
  if(!board){
    const home=cottage(textures);home.position.set(4.1,0,-5.95);scene.add(home);
    for(let i=0;i<145;i++){
      const x=random()*46-23,z=random()*31-23;
      if(Math.abs(x-trail(z))<2.8||Math.abs(z-waterline(x))<1.75||Math.hypot(x-4.1,z+5.95)<3.4||Math.hypot(x+3.6,z+.35)<3.3||(z>-.5&&Math.abs(x)<8))continue;
      plant(i%3?'birch':'oak',x,z,3.1+random()*2.2,random()>.5);
    }
    for(let i=0;i<245;i++){
      const x=random()*26-13,z=random()*19-13;
      if(Math.abs(x-trail(z))<1.1||Math.abs(z-waterline(x))<1.12||Math.hypot(x-4.1,z+5.95)<1.7)continue;
      const size=.25+random()*.65;
      plants.place('shrub',x,z,size);
    }
    for(let i=0;i<480;i++){
      const x=random()*25-12.5,z=random()*19-13;
      for(let j=0;j<3;j++){
        const gx=x+random()*.68,gz=z+random()*.68;
        if(Math.abs(gx-trail(gz))<.88||Math.abs(gz-waterline(gx))<1.1||Math.hypot(gx-4.1,gz+5.95)<1.85)continue;
        plants.place('grass',gx,gz,.24+random()*.57);
      }
    }
    // Close the skyline in every orbit direction around the clearing.
    for(let i=0;i<54;i++){
      const angle=i*2.4, radius=14+random()*7;
      plant(i%4?'birch':'oak',Math.cos(angle)*radius,Math.sin(angle)*radius,4+random()*2.2,i%2===0);
    }

    for(const [x,bank] of [[-8,1],[-5,-1],[-2.7,1],[2.6,-1],[6,1],[9,-1]]){
      const z=waterline(x)+bank*1.25;
      for(let j=0;j<5;j++){
        const px=x+(random()-.5)*1.5,pz=z+bank*random()*.5;
        plants.place('shrub',px,pz,.64+random()*.56);flowerBeds.push([px,pz]);
      }
      stones.place(x+.32,z-bank*.35,.19+random()*.26);
    }
    flowerBeds.push([-1.35,1.85],[-1.68,1.9],[2,1.1],[2.55,.97]);
    scene.add(wildflowers(flowerBeds,random));
    const beam=(a,b,w,h,color)=>{
      const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,axis.length()),new T.MeshLambertMaterial({color}));
      mesh.position.copy(start).lerp(end,.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());scene.add(mesh);
    };
    for(let j=0;j<17;j++){
      const dz=(j-8)*.158,y=.10+.18*Math.cos(dz*1.18);
      beam([-.71,y,-4+dz],[.71,y,-4+dz],.154,.09,j%3?'#ac8055':'#c29868');
    }
    for(const x of [-.76,.76]){
      for(const dz of [-1.28,0,1.28])beam([x,0,-4+dz],[x,.8+.13*Math.cos(dz),-4+dz],.075,.075,'#866348');
      for(const dz of [-1.28,0])beam([x,.78+.13*Math.cos(dz),-4+dz],[x,.78+.13*Math.cos(dz+1.28),-4+dz+1.28],.09,.09,'#b99366');
    }
  }
  scene.add(stones.meshGroup(), plants.meshGroup(), trees.meshGroup());
  const composer=groveLighting(renderer,scene,camera,floor);
  const options=new URLSearchParams(location.search);
  const insects=!board && options.get('life')!=='0' && options.get('animals')!=='0'
    ? createPollinators(scene,Number(options.get('seed')??42137)) : null;
  function canStand(x,z){
    if(Math.abs(x)>11 || z>5 || z< -12)return false;
    if(Math.abs(z-waterline(x))<1.06 && Math.abs(x)>.56)return false;
    const hx=x-4.1,hz=z+5.95,c=Math.cos(.35),s=Math.sin(.35);
    if(Math.abs(hx*c+hz*s)<1.46 && Math.abs(-hx*s+hz*c)<1.24)return false;
    if(Math.hypot(x-2.35,z-.65)<.82 || Math.hypot(x-1.75,z-.99)<.52 || Math.hypot(x-2.95,z-.84)<.43)return false;
    return !trunks.some(([tx,tz,r])=>Math.hypot(x-tx,z-tz)<r);
  }
  const walker={group:hero,position:hero.position,speed:0,canStand};
  const input=board?null:createControls({domElement:renderer.domElement,camera,traveller:walker});
  if(input){
    controls.mouseButtons.LEFT=null;controls.mouseButtons.RIGHT=T.MOUSE.ROTATE;
    controls.touches.ONE=null;controls.touches.TWO=T.TOUCH.DOLLY_ROTATE;
  }
  function step(dt){
    if(!input)return;
    const dir=input.getInput(dt),p=hero.position,ox=p.x,oz=p.z;
    const stride=dt*2.15*(state.speedMul||1);
    if(canStand(p.x+dir.x*stride,p.z))p.x+=dir.x*stride;
    if(canStand(p.x,p.z+dir.z*stride))p.z+=dir.z*stride;
    const dx=p.x-ox,dz=p.z-oz;
    walker.speed=dt>0?Math.hypot(dx,dz)/dt:0;
    p.y=Math.abs(p.x)<.72 && Math.abs(p.z+4)<1.34?.10+.18*Math.cos((p.z+4)*1.18):0;
    camera.position.x+=dx;camera.position.z+=dz;controls.target.x+=dx;controls.target.z+=dz;
  }
  if(options.get('capture')==='1')window.__grovePosition=()=>hero.position.toArray();
  function view(mode){
    const target=mode==='garden'?[-.45,.6,1.45]:mode==='house'?[4.1,1.3,-5.95]:mode==='stream'?[0,1.15,-4.3]:mode==='close'?[-3.6,2.6,-.35]:[-.45,1.65,-.9];
    const offset=mode==='garden'?[2.1,1.75,4.3]:mode==='house'?[3.7,2.5,5.3]:mode==='close'?[2.8,2.4,5.8]:mode==='rotate'?[9,5.9,6]:[2.1,5.2,12.8];
    controls.target.set(...target);camera.position.set(...offset).add(controls.target);controls.update();
  }
  view(requested);
  const hint=document.querySelector('#hint');
  hint.textContent='WASD hoặc nhấp để đi · Kéo chuột phải để xoay · Cuộn để thu phóng · 1 Bìa rừng · 2 Ven suối · 3 Tán sồi · 4 Bụi cỏ · 5 Nhà · Esc về Atlas';hint.classList.add('on');
  addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      const url=new URL(location.href);
      url.searchParams.delete('style');url.searchParams.delete('view');location.assign(url.href);return;
    }
    const preset=({1:'main',2:'stream',3:'close',4:'garden',5:'house'})[e.key];if(preset)view(preset);});
  function resize(){renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  addEventListener('resize',resize);resize();
  let previous=0;
  renderer.setAnimationLoop(time=>{const dt=previous?Math.min(.05,(time-previous)*.001):0;previous=time;state.time+=dt;step(dt);insects?.update(state.time,flowerBeds);if(!board)floor.material.uniforms.clock.value=time*.001;wind.value=time*.001;composer.render();});
  document.documentElement.dataset.grove='ready';
}

