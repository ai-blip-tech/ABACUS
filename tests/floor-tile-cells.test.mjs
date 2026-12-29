import test from 'node:test';
import assert from 'node:assert/strict';
import {blankDoc} from '../lib/measured-plan/measure-model.ts';
import {tileCells,replaceCell} from '../lib/floor-2/tile-cells.ts';
import {validateExtraRegions} from '../lib/floor-2/model.ts';
import {floorMaterialSpecification} from '../lib/floor-2/print-spec.ts';
import {validateFloorRegions} from '../lib/measured-plan/measure-floor-finishes.ts';
function fixture(){const plan=blankDoc({name:'test',mime:'application/x-room-plan',hash:'test',width:1,height:1,page:1,pages:1,method:'manual',image:'',words:[],pixelScale:1});plan.floor=[[0,0],[2002,0],[2002,2002],[0,2002]];const tile={id:'gray',name:'Gray',image:'/gray.jpg',widthMm:1000,heightMm:1000,jointMm:2,grout:'#aaaaaa',price:100,priceUnit:'шт'};const region={id:'r',polygon:plan.floor,wood:'oak',layout:null,material:'tile',scheme:'straight',origin:[0,0],angle:0,tile};plan.floorRegions=[region];const green={id:'green',variantId:'green',externalId:'green',partner:'test',category:'tile',brand:'Test',name:'Green',widthMm:1000,heightMm:1000,image:'/green.jpg',schemes:['straight'],price:200,priceUnit:'шт',tile:{...tile,id:'green',name:'Green',image:'/green.jpg',price:200}};return {plan,region,green};}
test('individual cells have exact stock dimensions and exclude joints and holes',()=>{const {plan,region}=fixture();let cells=tileCells(plan,region);assert.equal(cells.length,4);assert.ok(cells.every(c=>c.width===1000&&c.height===1000));region.holes=[[[0,0],[1000,0],[1000,1000],[0,1000]]];cells=tileCells(plan,region);assert.equal(cells.length,3);assert.ok(!cells.some(c=>c.key==='0:0'));});
test('cell identities follow a translated and rotated grid',()=>{const {plan,region}=fixture();const a=tileCells(plan,region).find(c=>c.key==='0:0');region.origin=[100,100];region.angle=90;const b=tileCells(plan,region).find(c=>c.key==='0:0');assert.ok(b);assert.equal(b.polygon[0][0],100);assert.equal(b.polygon[0][1],100);assert.notDeepEqual(a.polygon,b.polygon);});
test('replacement touches only one tile, retains physical size and survives validation',()=>{const {plan,region,green}=fixture();region.tileCells={'0:0':{rotation:180}};const next=replaceCell(region,'0:0',green);assert.equal(region.tileCells['0:0'].product,undefined);assert.equal(next.tileCells['0:0'].rotation,180);assert.equal(Object.keys(next.tileCells).length,1);validateExtraRegions([next]);assert.deepEqual(validateFloorRegions([next])[0].tileCells,next.tileCells);assert.throws(()=>replaceCell(region,'0:0',{...green,widthMm:600}),/того же размера/);assert.throws(()=>validateExtraRegions([{...next,tileCells:{'0:0':{rotation:NaN}}}]),/поворот/);assert.throws(()=>validateExtraRegions([{...next,tileCells:{'0:0':{product:{...green,tile:undefined}}}}]),/формат/);});
test('specification buys three gray tiles and one replacement instead of four gray tiles',()=>{const {plan,region,green}=fixture();plan.floorRegions=[replaceCell(region,'0:0',green)];const report=floorMaterialSpecification(plan);const gray=report.materials.find(m=>m.product.id==='gray'),replacement=report.materials.find(m=>m.product.id==='green');assert.equal(gray.quantity.count,3);assert.equal(replacement.quantity.count,1);assert.equal(report.knownCost,500);assert.ok(Math.abs(report.materials.reduce((n,m)=>n+m.area,0)-2002*2002/1e6)<1e-6);});

test('a reversed rectangular replacement fits the original grid and survives validation',()=>{
 const {region,green}=fixture();
 region.tile.heightMm=500;
 const replacement={...green,widthMm:500,tile:{...green.tile,widthMm:500}};
 const changed=replaceCell(region,'0:0',replacement);
 assert.doesNotThrow(()=>validateExtraRegions([changed]));
 assert.throws(()=>replaceCell(region,'0:0',green),/того же размера/);
});
