import {placedProfileSegments,paintedProfileSegments,profileReport} from '../decaro/profiles.mjs';
import {tileShape,tileOutline,polygonArea} from '../tile-shape.mjs';import {shapedPolygons,shapedArea} from '../tile-shape-geometry.mjs';
import {cells} from './geometry.mjs';
export const area=rects=>rects.reduce((s,r)=>s+Math.max(0,r[2]-r[0])*Math.max(0,r[3]-r[1]),0);
export function normalizeWallProduct(p){return {...(/\bALMA\s+SCALE\b/i.test(p.name||'')?{packCount:36,packArea:.53}:{}),...p,width:p.width??p.widthMm/1000,height:p.height??p.heightMm/1000,thickness:p.thickness??p.thicknessMm,price:Number.isFinite(p.price)&&p.price>0?p.price:null,priceUnit:p.priceUnit||null};}
export function wallPurchase(product,count,installedArea){
 const pack=Number.isSafeInteger(product.packCount)&&product.packCount>0?product.packCount:null,packages=pack?Math.ceil(count/pack):null,purchaseCount=pack?packages*pack:count,stockArea=packages&&product.packArea>0?packages*product.packArea:purchaseCount*(tileShape(product)?polygonArea(tileOutline(product)):product.width*product.height),unit=(product.priceUnit||'').toLowerCase();
 const cost=product.price==null?null:['м²','м2','m²','m2'].includes(unit)?stockArea*product.price:['шт','шт.'].includes(unit)?purchaseCount*product.price:['упак','упак.','уп'].includes(unit)&&packages!==null?packages*product.price:null;
 return{packages,purchaseCount,stockArea,wasteArea:Math.max(0,stockArea-installedArea),cost};
}
export function visibleWallTile(tile, product, bounds, holes) {
 const [width,height] = tile.angle % 180 === 90 ? [product.height,product.width] : [product.width,product.height];
 const raw = [tile.x,tile.y,tile.x+width,tile.y+height];
 const region = tile.clipBounds || bounds;
 const clip = [Math.max(raw[0],region[0],bounds[0]), Math.max(raw[1],region[1],bounds[1]),
   Math.min(raw[2],region[2],bounds[2]), Math.min(raw[3],region[3],bounds[3])];
 const rects = clip[2]>clip[0] && clip[3]>clip[1] ? cells(clip,[...holes,...(tile.masks||[])]) : [];
 const shaped = tileShape(product);
 const polygons = shaped ? shapedPolygons(product,tile,bounds,holes,tile.joint/2) : undefined;
 const visible = shaped ? shapedArea(polygons) : area(rects);
 if (!(visible>1e-8)) return null;
 const whole = shaped ? polygonArea(tileOutline(product,{},tile.joint/2)) : product.width*product.height;
 return {width,height,raw,rects,polygons,visible,whole};
}
/** Render and count actual laid cells, not square metres divided by nominal tile area. */
export function wallElevations(scene,products=[],options={}){
 const nodes=scene.nodes||{};return Object.values(nodes).filter(w=>w.type==='wall'&&w.visible!==false).flatMap((w,index)=>{
  const length=Math.hypot(w.end[0]-w.start[0],w.end[1]-w.start[1]),height=w.height;if(!(length>0&&height>0))return[];
  const definitions=[...products,...(w.metadata?.roomDesignTileProducts||[])],get=id=>{const matches=definitions.filter(p=>p.id===id);return matches.length?normalizeWallProduct(Object.assign({},...matches)):null;};
  const scopes=options.surfaces?options.surfaces.flatMap((surface,si)=>surface.parts.filter(p=>'wall_'+p.wallId===w.id).map((p,pi)=>({side:p.side,from:p.from/1000,to:p.to/1000,title:`${surface.roomName} · Стена ${si+1}`+(surface.parts.length>1?` · часть ${pi+1}`:''),id:surface.id+':'+w.id,roomName:surface.roomName,surfaceId:surface.id,temporaryHeight:surface.temporaryHeight}))):[1,-1].map(side=>({side,from:0,to:length,title:(w.name||'Стена '+(index+1))+' · '+(side===1?'А':'Б'),id:w.id+':'+side}));
  return scopes.map(scope=>{const {side,from,to}=scope,bounds=[from,0,to,height],local=r=>[r[0]-from,r[1],r[2]-from,r[3]],clipRect=r=>[Math.max(from,r[0]),Math.max(0,r[1]),Math.min(to,r[2]),Math.min(height,r[3])];
   const holes=(w.children||[]).map(id=>nodes[id]).filter(n=>['door','window'].includes(n?.type)).map(n=>({id:n.id,type:n.type,bounds:clipRect([n.position[0]-n.width/2,n.position[1]-n.height/2,n.position[0]+n.width/2,n.position[1]+n.height/2])})).filter(h=>area([h.bounds])>0),holeRects=holes.map(h=>h.bounds),net=area(cells(bounds,holeRects));
   const tiles=(w.metadata?.roomDesignTiles||[]).filter(t=>t.side===side).flatMap(t=>{const product=get(t.productId);if(!product||!(product.width>0&&product.height>0))return[{...t,unknown:true,rects:[]}];const geometry=visibleWallTile(t,product,bounds,holeRects);
    if(!geometry)return [];
    const {width,height:h,raw,rects,polygons,visible,whole}=geometry;
    const nominal=polygons?shapedPolygons(product,t,bounds,holeRects):undefined;
    return [{...t,shapePolygons:polygons?.map(p=>p.map(r=>r.map(([x,y])=>[x-from,y]))),groutPolygons:nominal?.map(p=>p.map(r=>r.map(([x,y])=>[x-from,y]))),x:t.x-from,grid:t.grid?{...t.grid,region:t.grid.region?local(clipRect(t.grid.region)):undefined}:undefined,width,height:h,product,raw:local(raw),rects:rects.map(local),area:visible,cut:visible<whole-1e-6}];});
   const profiles=(w.metadata?.roomDesignProfiles||[]).filter(p=>p.side===side).flatMap(p=>{const segments=placedProfileSegments(p,holeRects.map(r=>r.map(v=>v*1000)),bounds.map(v=>v*1000));return segments.length?[{...p,segments:paintedProfileSegments(segments,p,w.metadata?.roomDesignFinishes||[]).map(s=>({...s,start:[s.start[0]-from*1000,s.start[1]],end:[s.end[0]-from*1000,s.end[1]]})),sourceWallId:w.id,kerfMm:w.metadata?.roomDesignProfileSettings?.kerfMm||0,reportBounds:bounds.map(v=>v*1000),reportHoles:holeRects.map(r=>r.map(v=>v*1000))}]:[];});
   const finishes=(w.metadata?.roomDesignFinishes||[]).filter(f=>f.side===side&&area([clipRect(f.bounds)])>1e-8).map(f=>({...f,bounds:local(clipRect(f.bounds)),rects:cells(clipRect(f.bounds),[...holeRects,...tiles.flatMap(t=>t.rects.map(r=>[r[0]+from,r[1],r[2]+from,r[3]]))]).map(local)})).filter(f=>area(f.rects)>1e-8),mouldings=(w.metadata?.roomDesignMouldings||[]).filter(m=>m.side===side&&clipRect(m.bounds)[2]>=clipRect(m.bounds)[0]&&clipRect(m.bounds)[3]>=clipRect(m.bounds)[1]).map(m=>({...m,bounds:local(clipRect(m.bounds))})),spec=[];
   for(const t of tiles){if(t.unknown)continue;let row=spec.find(r=>r.id===t.productId);if(!row){row={id:t.productId,product:t.product,count:0,cut:0,area:0,joints:new Set(),grouts:new Set()};spec.push(row);}row.count++;row.cut+=Number(t.cut);row.area+=t.area;row.joints.add(t.joint);row.grouts.add(t.grout);}
   for(const r of spec){Object.assign(r,wallPurchase(r.product,r.count,r.area),{whole:r.count-r.cut,joints:[...r.joints],grouts:[...r.grouts]});}
   return{...scope,id:scope.id,wallId:w.id,side,length:to-from,height,holes:holes.map(h=>({...h,bounds:local(h.bounds)})),net,gross:(to-from)*height,tiles,finishes,mouldings,profiles,spec,decorated:!!(tiles.length||finishes.length||mouldings.length||profiles.length)};
  });
 });
}
/** Aggregate purchase after grouping identical materials over the selected room sides. */
export function wallMaterialReport(walls){const materials=[];for(const w of walls){for(const row of w.spec){const key=JSON.stringify([row.id,row.product.width,row.product.height,row.product.price,row.product.priceUnit]);let m=materials.find(m=>m.id===key);if(!m){m={id:key,productId:row.id,kind:'tile',product:row.product,area:0,count:0,cut:0,walls:[],joints:new Set(),grouts:new Set()};materials.push(m);}m.area+=row.area;m.count+=row.count;m.cut+=row.cut;m.walls.push({id:w.id,title:w.title,area:row.area,count:row.count,cut:row.cut});row.joints.forEach(j=>m.joints.add(j));row.grouts.forEach(g=>m.grouts.add(g));}
 for(const f of w.finishes){const kind=f.surface?.kind||(f.surface?.material?'panel':'paint'),code=f.code||f.hex||f.surface?.wallpaperId||f.surface?.material||'Без артикула',id=kind+':'+code;let m=materials.find(m=>m.id===id);if(!m){m={id,kind,product:{name:code,image:kind==='panel'&&f.surface?.material?'/_next/static/room-design-planner/wall-panels/'+f.surface.material+'_1K-JPG_Color.jpg':f.surface?.image||null,hex:f.hex,price:null},area:0,count:null,cut:null,cost:null,walls:[]};materials.push(m);}m.area+=area(f.rects);m.walls.push({id:w.id,title:w.title,area:area(f.rects)});}
 for(const p of w.mouldings){const id='moulding:'+p.profile+':'+p.colorMode+':'+p.hex;let m=materials.find(m=>m.id===id);if(!m){m={id,kind:'moulding',product:{name:p.profile||'Молдинг',price:null},area:0,length:0,count:null,cut:null,cost:null,walls:[]};materials.push(m);}const b=p.bounds,l=p.shape==='horizontal'?b[2]-b[0]:p.shape==='vertical'?b[3]-b[1]:2*(b[2]-b[0]+b[3]-b[1]);m.length+=l;m.walls.push({id:w.id,title:w.title,length:l});}}
 for(const m of materials)if(m.kind==='tile')Object.assign(m,wallPurchase(m.product,m.count,m.area),{whole:m.count-m.cut,joints:[...m.joints],grouts:[...m.grouts]});
 const profiles=profileReport(walls.flatMap(w=>(w.profiles||[]).map(p=>({record:p,wallId:w.wallId,title:w.title,bounds:p.reportBounds,holes:p.reportHoles}))),Math.max(0,...walls.flatMap(w=>(w.profiles||[]).map(p=>p.kerfMm||0))));for(const g of profiles){materials.push({id:'profile:'+g.id,kind:'profile',product:{name:'Decaro '+g.variant.model+' · '+g.variant.factoryColor,brand:g.variant.brand,article:g.variant.article,image:g.variant.image,price:g.variant.price,priceUnit:'пог. м'},area:0,length:g.installedMm/1000,count:null,purchaseCount:g.barCount,purchaseLength:g.purchaseMm/1000,cost:g.cost,walls:g.locations.map(title=>({title})),profile:g});if(g.ledLengthMm)materials.push({id:'led:'+g.id,kind:'profile-accessory',product:{name:'LED-лента и рассеиватель D007',price:null},area:0,length:g.ledLengthMm/1000,count:null,cost:null,walls:g.locations.map(title=>({title}))});}
 return{profiles,materials,knownCost:materials.reduce((s,m)=>s+(m.cost??0),0),unknown:materials.filter(m=>m.cost==null).length,unknownTiles:walls.reduce((s,w)=>s+w.tiles.filter(t=>t.unknown).length,0)};
}
