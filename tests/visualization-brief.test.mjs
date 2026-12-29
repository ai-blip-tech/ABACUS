import test from 'node:test';import assert from 'node:assert/strict';import {cameraManifest,cameraRenderManifest,cameraRenderPrompt} from '../lib/visualizations/brief.mjs';
test('material manifest deduplicates tiles while retaining assignments and real joint settings',()=>{const tile={productId:'p',side:-1,angle:90,joint:.01,grout:'#000000',grid:{region:[0,0,4,3]}},scene={nodes:{w:{id:'w',type:'wall',start:[0,0],end:[4,0],height:3,metadata:{roomDesignTiles:Array.from({length:1000},(_,i)=>({...tile,x:i*.01,y:0})),roomDesignFinishes:[{id:'wood',side:1,bounds:[0,0,1,1],surface:{material:'Wood049'}}]}}}},manifest=cameraManifest(scene,{floorRegions:[{finish:'oak'}]},[{id:'p',article:'a',brand:'b',name:'tile',width:1.2,height:2.8,thickness:6}]);assert.equal(manifest.walls[0].tiles.length,1);assert.equal(manifest.walls[0].tiles[0].count,1000);assert.equal(manifest.walls[0].tiles[0].jointMm,10);assert.equal(manifest.samples.length,2);assert.ok(cameraRenderPrompt(manifest).length<32000);assert.match(cameraRenderPrompt(manifest),/CAMERA AND GEOMETRY LOCK/);});
test('camera render only references visible surfaces and uses floor data from the captured scene',()=>{
 const manifest={walls:[{id:'visible-wall'},{id:'hidden-graphite-wall'}],floors:[{id:'stale-floor'}],furniture:[{name:'hidden cabinet'}],samples:[{id:'graphite'}]};
 const capture={scene:{nodes:{slab_roomdesign:{metadata:{roomDesignFloorRegions:[{id:'live-floor',finish:'grey'}]}}}},materials:[{id:'grey',name:'floor'},{id:'dark-cabinet'}],surfaceMap:{image:'data:image/png;base64,AA==',surfaces:[{id:'grey',ownerId:'live-floor',hasSample:true},{id:'wall-light',ownerId:'visible-wall',hasSample:false}]}};
 const actual=cameraRenderManifest(manifest,capture);
 assert.deepEqual(actual.walls,[{id:'visible-wall'}]);assert.deepEqual(actual.floors,[{id:'live-floor',finish:'grey'}]);
 assert.deepEqual(actual.furniture,[]);assert.deepEqual(actual.samples,[{id:'grey',name:'floor'}]);
 const prompt=cameraRenderPrompt(actual);assert.match(prompt,/IMAGE 2 is a flat surface-ID mask/);assert.match(prompt,/grey floor must stay grey/);assert.match(prompt,/Images 3 onwards/);
 assert.throws(()=>cameraRenderManifest(manifest,{}),/привязать материалы/);
});

test('camera matches catalog sheen to the wall mask, floor region and replacement cell, including older plans', async () => {
 const {attachTileFinishes} = await import('../lib/visualizations/tile-finishes.mjs');
 const manifest = {
   visibleSurfaces:[{ownerId:'wall1',tileProductId:'norrmobler:20'}, {ownerId:'wall1',name:'grout'}, {kind:'floor',ownerId:'floor1'}],
   walls:[{id:'wall1',tiles:[{productId:'norrmobler:20'}]}],
   floors:[{id:'floor1',tile:{id:'10',surfaceFinish:'Матовая'},tileCells:{
     '0:1':{product:{id:'20'}}, '1:1':{product:{id:'30'}}, '1:2':{rotation:90}
   }}],
 };
 const result = await attachTileFinishes(manifest, [], async ids => {
   assert.deepEqual(new Set(ids), new Set(['20','30']));
   return [{id:'20',parameters:[{name:'Тип поверхности',value:'Полированная'}]}];
 });
 assert.equal(result.visibleSurfaces[0].surfaceFinish,'Глянцевая');
 assert.equal(result.visibleSurfaces[1].surfaceFinish,undefined);
 assert.equal(result.visibleSurfaces[2].surfaceFinish,'Матовая');
 assert.equal(result.walls[0].tiles[0].surfaceFinish,'Глянцевая');
 assert.equal(result.floors[0].surfaceFinish,'Матовая');
 assert.equal(result.floors[0].tileCells['0:1'].surfaceFinish,'Глянцевая');
 assert.equal(result.floors[0].tileCells['1:1'].surfaceFinish,undefined);
 assert.equal(result.floors[0].tileCells['1:2'].surfaceFinish,undefined);
 assert.match(cameraRenderPrompt(result),/"surfaceFinish":"Глянцевая"/);
});

test('polished tiles render as glossy without changing saved catalog labels', async () => {
 const {attachTileFinishes} = await import('../lib/visualizations/tile-finishes.mjs');
 for (const [label, expected] of [['Полированная','Глянцевая'],['Глянцевая','Глянцевая'],['Лаппатированная','Лаппатированная']]) {
   const tile={id:'42',surfaceFinish:label};
   const source={walls:[],floors:[{id:'floor',tile,product:{id:tile.id,tile}}]};
   const result=await attachTileFinishes(source,[],()=>assert.fail('already in plan'));
   assert.equal(result.floors[0].product.tile.surfaceFinish,expected);
   assert.equal(result.floors[0].tile.surfaceFinish,expected);
   assert.equal(result.floors[0].surfaceFinish,expected);
   assert.equal(tile.surfaceFinish,label);
 }
});
