"""Rebuild the foliage colour pass from the local Paper Trails reference atlas.

Requires Pillow and numpy. Run from the repository root. The atlas layout and
cut shapes stay unchanged, so the existing glTF UVs and fold geometry still work.
"""
import json
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np
source=Path('Reference Game/papertrails/public/textures/art/atlas.webp')
meta=json.loads(Path('public/textures/art/atlas.json').read_text(encoding='utf8'))
im=Image.open(source).convert('RGB')
a=np.asarray(im).copy()
rng=np.random.default_rng(4201)
for name, sprite in meta['sprites'].items():
 if sprite['kind'] not in ('tree','pine','fern') and name not in ('bushes_0', 'bushes_1', 'bushes_4'): continue
 x,y,w,h=sprite['rect']; crop=a[y:y+h,x:x+w]; rgb=crop.astype('float32'); r,g,b=rgb[:,:,0],rgb[:,:,1],rgb[:,:,2]
 # Alter coloured foliage, keeping cream paper, pale cut edges and dark wood.
 mx=rgb.max(axis=2); mn=rgb.min(axis=2)
 paper=(r>215)&(g>195)&(b>125)
 mask=(g>75)&(r>75)&(g>b*1.09)&((mx-mn)>35)&(g/np.maximum(r,1)>0.54)&(g/np.maximum(r,1)<1.5)&~paper
 strength=np.clip((mx-mn-35)/45,0,1)*np.clip((g-75)/45,0,1)*mask*0.65
 if sprite['kind'] == 'tree':
  gold=(r>150)&(g>100)&(b<g*0.72)&(r>g*1.08)&~paper
  strength=np.maximum(strength,gold*0.9)
 # Shift gold and olive pigment towards a varied leaf green; preserve its painted grain.
 rr=r*(1-0.35*strength); gg=np.minimum(255,g*(1+0.16*strength)); bb=np.minimum(255,b*(1+0.30*strength))
 if sprite['kind'] == 'tree':
  # Small vermilion leaf prints become fresh leaf accents; the darker branches
  # and trunk stay their original brown so the cut-paper structure reads.
  redleaf=(r>165)&(g>45)&(g<r*0.58)&(b<g*0.8)
  amount=redleaf*0.75
  rr=rr*(1-amount)+r*0.55*amount
  gg=gg*(1-amount)+(g*0.55+r*0.65)*amount
  bb=bb*(1-amount)+(b*0.8+g*0.25)*amount
 # Broad translucent brush mottles enrich the flat canopy without losing the
 # original paper grain, cut edges, branches or small contrasting leaves.
 noise=(rng.random((max(2,h//14),max(2,w//14)))*255).astype('uint8')
 wash=Image.fromarray(noise).resize((w,h),Image.Resampling.BICUBIC).filter(ImageFilter.GaussianBlur(4))
 shade=(np.asarray(wash,dtype='float32')/255-0.5)*0.24*strength
 crop[:]=np.stack([rr*(1+shade),gg*(1+shade),bb*(1+shade)],axis=2).clip(0,255).astype('uint8')
Image.fromarray(a).save('public/textures/art/atlas.webp','WEBP',quality=96,method=6)
print('Updated foliage atlas')

