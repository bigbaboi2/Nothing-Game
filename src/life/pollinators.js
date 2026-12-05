import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2f } from '../core/rng.js';
import { TILE_SIZE } from '../core/config.js';

function colored(geometry,color){
  const tint=new T.Color(color),rgb=[];
  for(let i=0;i<geometry.attributes.position.count;i++)rgb.push(tint.r,tint.g,tint.b);
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return geometry;
}
function body(bee){
  const ellipsoid=(rx,ry,rz,z,color)=>colored(new T.SphereGeometry(1,10,8).scale(rx,ry,rz).translate(0,0,z),color);
  const pieces=bee?[ellipsoid(.032,.034,.055,0,'#e5ac45'),ellipsoid(.033,.035,.017,-.012,'#53392f')]:
    [ellipsoid(.014,.016,.066,0,'#5f4032')];
  pieces.push(ellipsoid(.022,.024,.023,.047,'#473732'));return mergeGeometries(pieces);
}
function wing(bee){
  const shape=new T.Shape();shape.moveTo(0,0);
  if(bee){shape.bezierCurveTo(.07,-.07,.13,.012,.023,.021);}
  else{
    shape.bezierCurveTo(.06,.11,.175,.13,.137,.034);
    shape.quadraticCurveTo(.13,-.006,.086,-.012);
    shape.bezierCurveTo(.138,-.06,.059,-.115,0,0);
  }
  shape.closePath();
  const geo=new T.ShapeGeometry(shape,9).rotateX(-Math.PI/2);
  const colors=[],pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const c=new T.Color(bee?'#dfede6':x>.113?'#614252':z>.008?'#efa35e':'#ffd997');
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
}

// Flower coordinates come from the scene, so the same flock can feed in either world.
export function createPollinators(scene,seed,{beesOnly=false,capacity=48,scale=1}={}){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const transform=new T.Object3D(),local=new T.Object3D(),matrix=new T.Matrix4();
  const groups=(beesOnly?[true]:[false,true]).map(bee=>{
    const batch=(geo,n)=>{
      const mesh=new T.InstancedMesh(geo,material,n);
      mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh;
    };
    return {bee,bodies:batch(body(bee),capacity),wings:batch(wing(bee),capacity*2)};
  });
  function update(time,beds){
    for(const {bee,bodies,wings} of groups){
      let n=0;
      for(let j=0;j<beds.length && n<capacity;j++){
        if(!beesOnly && (j%3===0)!==bee)continue;
        const [x,z]=beds[j],phase=hash2f(Math.round(x*100),Math.round(z*100),seed)*6.283;
        const t=time*(bee?1.58:.95)+phase;
        const flight=.5+.5*Math.sin(t*.62),r=scale*(bee?.22:.48)*(.25+.75*flight);
        transform.position.set(x+r*Math.sin(t),scale*(.35+flight*(bee?.22:.58)+.034*Math.sin(4*t)),z+r*.62*Math.sin(2*t));
        transform.rotation.set(0,Math.atan2(Math.cos(t),1.24*Math.cos(2*t)),.14*Math.sin(t));transform.scale.setScalar(scale);
        transform.updateMatrix();bodies.setMatrixAt(n,transform.matrix);
        const flap=.65+.57*Math.sin(time*(bee?54:16)+phase);
        for(const sign of [-1,1]){
          local.rotation.set(0,sign===1?0:Math.PI,sign*flap,'ZYX');
          local.updateMatrix();
          matrix.multiplyMatrices(transform.matrix,local.matrix);wings.setMatrixAt(2*n+(sign===1?1:0),matrix);
        }
        n++;
      }
      bodies.count=n;wings.count=2*n;bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
    }
  }
  return {update};
}

// Paper Trails already supplies ambient butterflies. Add bees to nearby flowering tiles.
export function createWorldBees(scene,wfc,seed){
  const flock=createPollinators(scene,seed,{beesOnly:true,capacity:25,scale:.63});
  let lastX,lastZ;const beds=[],empty=[];
  return (time,p,night)=>{
    const cx=Math.round(p.x/TILE_SIZE),cz=Math.round(p.z/TILE_SIZE);
    if(cx!==lastX||cz!==lastZ){
      beds.length=0;lastX=cx;lastZ=cz;
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        const x=cx+i,z=cz+j;
        if(/flower|garden|orchard|blossom/i.test(wfc.get(x,z)?.model??''))
          beds.push([(x+.22)*TILE_SIZE,(z-.22)*TILE_SIZE]);
      }
    }
    flock.update(time,night?empty:beds);
  };
}
