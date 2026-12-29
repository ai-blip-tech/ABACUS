const mod=(v,p)=>((v%p)+p)%p;
const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-p[1]*q[0];},0))/2;
function clip(ring,axis,bound,sign){if(!ring.length)return[];const out=[];let a=ring.at(-1),insideA=sign*(a[axis]-bound)>=-1e-7;for(const b of ring){const insideB=sign*(b[axis]-bound)>=-1e-7;if(insideA!==insideB){const t=(bound-a[axis])/(b[axis]-a[axis]);out.push(axis===0?[bound,a[1]+t*(b[1]-a[1])]:[a[0]+t*(b[0]-a[0]),bound]);}if(insideB)out.push(b);a=b;insideA=insideB;}return out;}
function cutRing(r,x,y,w,h){return clip(clip(clip(clip(r,0,x,1),0,x+w,-1),1,y,1),1,y+h,-1);}
export function evaluateTileGrid(polygons,width,height,joint,origin=[0,0],angle=0,rowOffset=0){
 const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),shape=polygons.map(poly=>poly.map(r=>r.map(([x,y])=>[(x-origin[0])*c+(y-origin[1])*s,-(x-origin[0])*s+(y-origin[1])*c]))),points=shape.flat(2);if(!points.length)return{count:0,cut:0,waste:0,narrow:0,tileArea:0};
 const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1])),px=width+joint,py=height+joint,x0=Math.floor(minX/px),x1=Math.floor(maxX/px),y0=Math.floor(minY/py),y1=Math.floor(maxY/py);if((x1-x0+1)*(y1-y0+1)>100000)throw Error('Слишком много плит для подбора раскладки');
 let count=0,cut=0,waste=0,tileArea=0,narrow=0;for(let row=y0;row<=y1;row++)for(let col=x0-(rowOffset?1:0);col<=x1;col++){
 const x=col*px+(Math.abs(row%2)?rowOffset*px:0),y=row*py;if(x+width<=minX+1e-6||y+height<=minY+1e-6||x>=maxX-1e-6||y>=maxY-1e-6)continue;let visible=0;for(const poly of shape)for(let i=0;i<poly.length;i++)visible+=(i?-1:1)*area(cutRing(poly[i],x,y,width,height));if(visible<=.1)continue;count++;const isCut=visible<width*height-1;cut+=Number(isCut);waste+=width*height-visible;tileArea+=visible;narrow+=Number(isCut&&visible<width*height*.08);}
 return{count,cut,waste,narrow,tileArea};
}
export function betterTileScore(a,b){const left=[a.count,a.cut,a.waste,a.narrow],right=[b.count,b.cut,b.waste,b.narrow];for(let i=0;i<left.length;i++){if(left[i]<right[i]-.01)return true;if(left[i]>right[i]+.01)return false;}return false;}
function phases(values,size,pitch,limit,preferred){let result=[0,mod(preferred,pitch),...values.flatMap(x=>[mod(x,pitch),mod(x-size,pitch)])];result=[...new Set(result.map(x=>Math.round(x*1e5)/1e5))].sort((a,b)=>a-b);const mids=result.map((x,i)=>mod((x+(result[i+1]??result[0]+pitch))/2,pitch));result=[...result,...mids];if(result.length>limit){const keep=[0,mod(preferred,pitch)];for(let i=0;i<limit-2;i++)keep.push(result[Math.floor(i*result.length/(limit-2))]);return{values:[...new Set(keep)],limited:true};}return{values:result,limited:false};}
/** Search actual grid boundary events, both orientations, and interval samples. No offcut nesting. */
export function optimizeTileGrid({polygons,width,height,joint,origin=[0,0],angle=0,rotate=true,rowOffset=0}){
 if(![width,height,joint].every(Number.isFinite)||width<10||height<10||joint<.5||joint>20)throw Error('Проверьте формат плитки и шов');
 const before=evaluateTileGrid(polygons,width,height,joint,origin,angle,rowOffset);let best={...before,origin:[...origin],angle},candidates=1,limited=false;
 for(const candidateAngle of [...new Set(rotate?[angle,(angle+90)%180]:[angle])]){const rad=candidateAngle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),points=polygons.flat(2).map(([x,y])=>[x*c+y*s,-x*s+y*c]);if(!points.length)continue;const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),cells=Math.max(1,Math.ceil((Math.max(...xs)-Math.min(...xs))/(width+joint)+2)*Math.ceil((Math.max(...ys)-Math.min(...ys))/(height+joint)+2)),limit=Math.min(40,Math.max(4,Math.floor(Math.sqrt(180000/cells))));
 const localOrigin=[origin[0]*c+origin[1]*s,-origin[0]*s+origin[1]*c],px=width+joint,py=height+joint;
 // The offset pattern repeats every two rows. Include alignments for both
 // parities, including odd rows on the negative side of the grid origin.
 const periodY=rowOffset?2*py:py;
 const x=phases(rowOffset?xs.flatMap(v=>[v,v-rowOffset*px]):xs,width,px,limit,localOrigin[0]);
 const y=phases(rowOffset?ys.flatMap(v=>[v,v-py]):ys,height,periodY,limit,localOrigin[1]);
 limited||=x.limited||y.limited;
 for(const ox of x.values)for(const oy of y.values){const ax=ox+Math.floor(Math.min(...xs)/px)*px,ay=oy+Math.floor(Math.min(...ys)/periodY)*periodY,position=[ax*c-ay*s,ax*s+ay*c],score=evaluateTileGrid(polygons,width,height,joint,position,candidateAngle,rowOffset);candidates++;if(betterTileScore(score,best))best={...score,origin:position.map(n=>Math.round(n*1e6)/1e6),angle:candidateAngle};}}
 return{...best,before,candidates,limited,method:'grid-search-no-offcut-reuse'};
}
