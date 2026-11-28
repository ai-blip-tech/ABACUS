import test from 'node:test';
import assert from 'node:assert/strict';
import {activeLayoutTile,angleForLayout,layoutDirection,orientTileLayouts,tileLayoutGroups} from '../room-design-planner/tile-orientation.mjs';
import {registerTileProduct} from '../room-design-planner/tile-products.mjs';
import {fillRegion} from '../room-design-planner/tile-wall-fill.mjs';
import {visiblePieceRects} from '../room-design-planner/wall-tile-pieces.mjs';

const portrait=registerTileProduct({id:'test:lixium-grey',name:'LIXIUM GREY',widthMm:1200,heightMm:2800,image:'/test.jpg'});
const landscape=registerTileProduct({...portrait,id:'test:landscape',widthMm:2800,heightMm:1200});
const bounds=[0,0,5.2,2.8],hole=[3,1.1,4,1.9],style={joint:.005,grout:'#171717'};
const lay=(product,direction,side=1,region=bounds)=>fillRegion(5.2,2.8,side,{productId:product.id,angle:angleForLayout(product.id,direction),...style},[hole],region).pieces;

test('a requested direction fixes the grid angle for both catalogue dimension orders',()=>{
 for(const product of [portrait,landscape])for(const direction of ['vertical','horizontal']){
  const tiles=lay(product,direction);
  assert.ok(tiles.length);
  assert.ok(tiles.every(tile=>layoutDirection(tile)===direction));
 }
});

test('reorienting a saved layout regenerates joints and cuts without changing grout, masks or the reverse face',()=>{
 const wall=lay(portrait,'horizontal'),reverse=lay(landscape,'horizontal',-1);
 const mask=[0,0,.25,2.8],tiles=[...wall.map(p=>({...p,masks:[mask]})),...reverse];
 const selected=activeLayoutTile(tiles,1,bounds),groups=tileLayoutGroups(tiles,1,bounds,selected.id);
 assert.equal(layoutDirection(selected),'horizontal');
 const changed=orientTileLayouts(tiles,groups,'vertical',5.2,2.8,[hole],bounds);
 assert.deepEqual(changed.pieces.filter(p=>p.side===-1),reverse);
 const front=changed.pieces.filter(p=>p.side===1);
 assert.ok(front.every(p=>layoutDirection(p)==='vertical'&&p.joint===style.joint&&p.grout===style.grout));
 assert.ok(front.every(p=>p.grid.groupId===selected.grid.groupId&&p.masks[0]===mask));
 assert.equal(changed.report.count,front.length);
 assert.ok(changed.report.cut>0);
 assert.equal(orientTileLayouts(changed.pieces,tileLayoutGroups(changed.pieces,1,bounds),'vertical',5.2,2.8,[hole],bounds),null);
});

test('only the current room is reflowed for a legacy grid that spans a partition',()=>{
 const tiles=lay(portrait,'horizontal'),room=[0,0,2.6,2.8],other=[2.6,0,5.2,2.8];
 const changed=orientTileLayouts(tiles,tileLayoutGroups(tiles,1,room),'vertical',5.2,2.8,[hole],room);
 assert.equal(layoutDirection(activeLayoutTile(changed.pieces,1,room)),'vertical');
 assert.equal(layoutDirection(activeLayoutTile(changed.pieces,1,other)),'horizontal');
 for(const tile of changed.pieces.filter(p=>layoutDirection(p)==='horizontal'))assert.ok(visiblePieceRects(tile).every(rect=>rect[0]>=2.6));
 for(const tile of changed.pieces.filter(p=>layoutDirection(p)==='vertical'))assert.deepEqual(tile.clipBounds,room);
});
