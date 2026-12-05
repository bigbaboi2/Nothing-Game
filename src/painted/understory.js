import * as T from 'three';
import { mulberry32 } from '../core/rng.js';

const tau = Math.PI * 2;

function clumpGeometry(fern, random) {
  const positions=[], normals=[], colors=[], uv=[], indices=[];
  const count=fern ? 10 : 23;
  const shade=new T.Color(fern?'#87a395':'#718e69');
  const light=new T.Color(fern?'#fff4c9':'#cad38c');
  const segments=10;
  for(let blade=0;blade<count;blade++){
    const first=positions.length/3;
    const angle=blade*2.4+random()*.61;
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const radius=random()*(fern?.07:.13);
    const reach=fern?.33+random()*.58:.08+random()*.36;
    const height=fern?.38+random()*.39:.19+random()*.28;
    const width=fern?.105+random()*.06:.008+random()*.012;
    const twist=(random()-.5)*1.4, sweep=(random()-.5)*reach*.48;
    const droop=fern?.55+random()*.59:.14+random()*.62;
    const tint=random()*.18;
    for(let row=0;row<=segments;row++){
      const t=row/segments, bend=t*t, arc=radius+reach*bend;
      const lateral=sweep*Math.sin(t*Math.PI*.9);
      const y=height*(1.80*t-droop*bend);
      const half=fern?width:width*(1-t*.98)*(1+.4*Math.sin(Math.PI*t));
      for(let col=0;col<3;col++){
        const side=col-1;
        const off=side*half;
        positions.push(dx*arc-dz*(off+lateral),y+off*Math.sin(twist*t)+half*(1-side*side)*.09,dz*arc+dx*(off+lateral));
        // A canopy-like normal keeps narrow blades from alternating black and gold.
        normals.push(dx*.30, .94, dz*.30);
        const c=shade.clone().lerp(light,.12+t*.66+tint+.025*side);
        colors.push(c.r,c.g,c.b);uv.push(col*.5,t);
        if(row<segments && col<2){
          const a=first+row*3+col;
          indices.push(a,a+1,a+3,a+1,a+4,a+3);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(indices);
  for(const [name,array,dim] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,dim));
  return geo;
}

function leafMaterial(clock,texture){
  const material=new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,map:texture,alphaTest:texture?.29:0,alphaToCoverage:!!texture
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.breeze=clock;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec2 anchor=instanceMatrix[3].xz;
      float phase=dot(anchor,vec2(.62,.41))+breeze*1.24;
      float tip=uv.y*uv.y;
      float drift=sin(phase-.85*uv.y)+.24*sin(phase*1.86+position.z*3.);
      float flutter=sin(phase*2.1+position.x*5.-uv.y*1.9);
      transformed.xz+=tip*(vec2(.047,.023)*drift+.017*flutter*position.zx);
      transformed.y+=.016*tip*flutter;
      #include <project_vertex>
    `);
    // Both sides share the painted foliage lighting, including the underside.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return material;
}

export function understory(clock,frond){
  const random=mulberry32(3192), batches=new Map();
  function place(kind,x,z,size){
    const variant=kind+Math.floor(random()*4);
    if(!batches.has(variant))batches.set(variant,{fern:kind==='shrub',transforms:[]});
    const obj=new T.Object3D();obj.position.set(x,0,z);obj.rotation.y=random()*tau;
    obj.scale.set(size,size*(.79+random()*.26),size);obj.updateMatrix();
    batches.get(variant).transforms.push(obj.matrix);
  }
  function meshGroup(){
    const group=new T.Group(), grass=leafMaterial(clock,null), fernMat=leafMaterial(clock,frond);
    for(const {fern,transforms} of batches.values()){
      const mesh=new T.InstancedMesh(clumpGeometry(fern,random),fern?fernMat:grass,transforms.length);
      transforms.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));group.add(mesh);
    }
    return group;
  }
  return {place,meshGroup};
}
