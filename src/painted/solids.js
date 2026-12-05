import * as T from 'three';
import { mulberry32 } from '../core/rng.js';

// The eaves, gables and foundation meet at the same wall footprint.
export function cottage(textures) {
  const house = new T.Group();
  const paint = map => new T.MeshLambertMaterial({map});
  const facade = paint(textures.facade), side = paint(textures.sidewall);
  const wood = new T.MeshLambertMaterial({color:'#73543d'});
  const mortar = new T.MeshLambertMaterial({color:'#d4c4a0'});
  const rock = paint(textures.stone);
  function add(geometry, material, x,y,z) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x,y,z); house.add(mesh); return mesh;
  }
  function box(w,h,d,x,y,z,material) {
    return add(new T.BoxGeometry(w,h,d),material,x,y,z);
  }
  box(2.62,1.75,2.12,0,.96,0,[side,side,mortar,mortar,facade,side]);
  box(2.70,.18,2.19,0,.09,0,rock);
  const gable = new T.Shape();
  gable.moveTo(-1.31,0); gable.lineTo(1.31,0); gable.lineTo(0,1.13); gable.closePath();
  add(new T.ExtrudeGeometry(gable,{depth:2.12,bevelEnabled:false}),mortar,0,1.83,-1.06);
  const rise=1.32, run=1.54, slope=Math.atan2(rise,run);
  const tile=paint(textures.shingles);
  // The shingle row axis follows the slope on both faces.
  for (const sign of [-1,1]) {
    const panel = new T.PlaneGeometry(2.52,Math.hypot(run,rise));
    panel.rotateX(-Math.PI/2); panel.rotateY(sign*Math.PI/2);
    const roof = add(panel,tile,sign*run/2,2.30,0);
    roof.rotation.z=-sign*slope;
    for (const z of [-1.25,1.25]) {
      const fascia=box(Math.hypot(run,rise),.10,.095,sign*run/2,2.27,z,wood);
      fascia.rotation.z=-sign*slope;
    }
    box(.09,.13,2.54,sign*run,1.62,0,wood);
  }
  box(.14,.13,2.57,0,2.96,0,wood);
  for (const z of [-1.072,1.072]) {
    box(2.6,.095,.09,0,1.84,z,wood);
    box(.085,1.10,.09,0,2.40,z,wood);
    for(const sign of [-1,1])box(.065,.54,.075,sign*.64,2.10,z,wood);
  }
  box(.38,1.08,.40,.75,2.80,-.60,rock);
  box(.46,.13,.48,.75,3.34,-.60,wood);
  box(.76,.12,.38,0,.08,1.18,rock);
  house.rotation.y=-.35;
  return house;
}

// Cross sections are quarried slabs, split wedges and water-worn cobbles.
const outcrops=[
  [[-1,-.45],[-.38,-.81],[.76,-.60],[1,.04],[.49,.63],[-.73,.57]],
  [[-.91,-.24],[.05,-.86],[.84,-.42],[.68,.49],[-.59,.79]],
  [[-1,-.31],[-.37,-.54],[.79,-.42],[1,.22],[.24,.45],[-.83,.36]]
];
function outcropGeometry(variant) {
  const shape=new T.Shape(outcrops[variant].map(([x,z])=>new T.Vector2(x,z)));
  const geo=new T.ExtrudeGeometry(shape,{depth:[.43,.75,.22][variant],bevelEnabled:true,bevelSegments:4,bevelSize:.14,bevelThickness:.13});
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=[];
  const shade=new T.Color('#77838f'),sun=new T.Color('#d5cec0'),lichen=new T.Color('#9fa978');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const slope=.12*x-.17*z;
    pos.setXYZ(i,x+.19*y,y+slope+.045*Math.sin(x*4+z),z-.14*y);
    const hue=shade.clone().lerp(sun,T.MathUtils.smoothstep(y+.18*x,-.12,.54));
    hue.lerp(lichen,.7*T.MathUtils.smoothstep(y+.2*Math.sin(x*4+z*3),.36,.60));
    colors.push(hue.r,hue.g,hue.b);
  }
  geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
}

export function stoneGarden(texture) {
  const placements=outcrops.map(()=>[]),random=mulberry32(9304);
  function place(x,z,size){
    const variant=Math.floor(random()*placements.length),obj=new T.Object3D();
    obj.position.set(x,.04*size,z);obj.rotation.y=random()*Math.PI*2;
    obj.scale.set(size*(.79+random()*.31),size*(.65+random()*.54),size*(.72+random()*.28));
    obj.updateMatrix();placements[variant].push(obj.matrix);
  }
  function meshGroup(){
    const group=new T.Group();
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    const material=new T.MeshLambertMaterial({map:texture,vertexColors:true});
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 surfacePoint; varying vec3 planeNormal;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfacePoint=position;planeNormal=normal;');
      shader.fragmentShader='varying vec3 surfacePoint; varying vec3 planeNormal;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 w=pow(abs(normalize(planeNormal)),vec3(4.));w/=max(dot(w,vec3(1.)),.001);
        vec3 p=surfacePoint*.55;
        vec3 pigment=texture2D(map,p.yz).rgb*w.x+texture2D(map,p.xz).rgb*w.y+texture2D(map,p.xy).rgb*w.z;
        diffuseColor.rgb*=mix(vec3(.91),pigment,.54);
      `);
    };
    placements.forEach((batch,i)=>{
      if(!batch.length)return;
      const mesh=new T.InstancedMesh(outcropGeometry(i),material,batch.length);
      batch.forEach((matrix,j)=>mesh.setMatrixAt(j,matrix));group.add(mesh);
    });
    return group;
  }
  return {place,meshGroup};
}