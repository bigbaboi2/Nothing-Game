import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function blossoms(petalColor){
  const parts=[];
  function part(geometry,color){
    const c=new T.Color(color),values=[];
    for(let i=0;i<geometry.attributes.position.count;i++)values.push(c.r,c.g,c.b);
    geometry.setAttribute('color',new T.Float32BufferAttribute(values,3));parts.push(geometry);
  }
  for(let i=0;i<4;i++){
    const a=i*2.4,h=.24+.1*Math.sin(2*i+1),dx=.11*Math.cos(a),dz=.11*Math.sin(a);
    const end=new T.Vector3(dx,h,dz);
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(),new T.Vector3(dx*.25,h*.86,dz*.25),end);
    part(new T.TubeGeometry(curve,5,.005,4,false),'#587443');
    for(let j=0;j<5;j++){
      const turn=j*Math.PI*2/5+a;
      const petal=new T.SphereGeometry(1,8,5).scale(.028,.011,.043).rotateX(-.3);
      petal.translate(0,.011,.030).rotateY(turn).translate(dx,h,dz);part(petal,petalColor);
    }
    part(new T.SphereGeometry(.018,7,4).translate(dx,h+.014,dz),'#efbb57');
  }
  return mergeGeometries(parts);
}

export function wildflowers(beds,random){
  const group=new T.Group(),material=new T.MeshLambertMaterial({vertexColors:true});
  const palette=['#e9adad','#faf0c9','#d6bdee'];
  palette.forEach((color,k)=>{
    const matrices=[];
    beds.forEach(([x,z],i)=>{
      if(i%3!==k)return;
      for(let j=0;j<8;j++){
        const obj=new T.Object3D();obj.position.set(x+(random()-.5)*.85,0,z+(random()-.5)*.65);
        obj.rotation.y=random()*6.28;obj.scale.setScalar(.72+random()*.68);obj.updateMatrix();matrices.push(obj.matrix);
      }
    });
    const mesh=new T.InstancedMesh(blossoms(color),material,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));group.add(mesh);
  });
  return group;
}
