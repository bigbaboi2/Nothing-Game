import * as T from 'three';

// Two fixed orthographic illustrations share a root. Dither the overlap only
// near a diagonal view so the second illustration takes over before edge-on.
export function illustratedTrees(textures) {
  const placements = new Map();
  function place(name,x,z,height,flip) {
    if(!placements.has(name)) placements.set(name,[]);
    const transform = new T.Object3D();
    transform.position.set(x,.018,z);
    transform.rotation.y = .18*Math.sin(x*1.7+z*.9);
    transform.scale.setScalar(height);
    // Mirroring the UV silhouette through a half turn keeps the matrix right handed.
    if(flip) transform.rotation.y+=Math.PI;
    transform.updateMatrix(); placements.get(name).push(transform.matrix);
  }

  function meshGroup() {
    const group = new T.Group();
    for(const [name,instances] of placements) {
      const map = textures[name], aspect = map.image.width/map.image.height;
      const material = new T.MeshBasicMaterial({map,alphaTest:.40,side:T.DoubleSide});
      material.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute float sideView; varying float viewMix; varying float isSide;\n'+shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec2 root = instanceMatrix[3].xz;
          vec2 direction = normalize(cameraPosition.xz-root);
          vec2 front = normalize(instanceMatrix[2].xz);
          viewMix = 1.0-smoothstep(.50,.71,abs(dot(front,direction)));
          isSide = sideView;
        `);
        shader.fragmentShader = 'varying float viewMix; varying float isSide;\n'+shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          float threshold = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if ((threshold < viewMix) != (isSide > .5)) discard;
        `);
      };
      const positions=[],uv=[],sideView=[],indices=[];
      for(let side=0;side<2;side++) {
        const first=positions.length/3;
        for(let row=0;row<=8;row++)for(let col=0;col<=12;col++) {
          const u=col/12,v=row/8;
          const x=(u-(name==='oak'?.31:.49))*aspect*(side?.85:1);
          const depth=.18*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
          positions.push(side?depth:x,v,side?-x:depth);
          uv.push(u,v);sideView.push(side);
          if(row<8&&col<12){
            const a=first+row*13+col;
            indices.push(a,a+1,a+13,a+1,a+14,a+13);
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('sideView',new T.Float32BufferAttribute(sideView,1));
      geo.setIndex(indices);
      const mesh=new T.InstancedMesh(geo,material,instances.length);
      instances.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));group.add(mesh);
    }
    return group;
  }
  return {place,meshGroup};
}
