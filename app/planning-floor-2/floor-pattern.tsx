'use client';
import {useId,useMemo} from 'react';
import {tileCells,cellRotation} from '@/lib/floor-2/tile-cells';
import {floorPlacement,floorRegionPath} from '@/lib/measured-plan/measure-floor-finishes';
import {ParquetPattern} from '../measured-plan/editor/measure-parquet-pattern';
import {geometry,regionProduct,type Floor2Region} from '@/lib/floor-2/model';
import type {MeasureDoc} from '@/lib/measured-plan/measure-model';
import {floorTextureUrl} from '../measured-plan/editor/floor-tile-card';
export function Floor2Pattern({region:r,plan,outline=false,onCell,selectedCell}:{onCell?:(key:string)=>void;selectedCell?:string;region:Floor2Region;plan:MeasureDoc;outline?:boolean}){
 const overrides=<IndividualTiles region={r} plan={plan} onCell={onCell} selectedCell={selectedCell}/>;
 const id='f2'+useId().replaceAll(':',''),p=regionProduct(r),shape=geometry(plan,r),path=floorRegionPath(shape.polygons),{origin,angle}=floorPlacement(r);
 if(!p)return <g>{r.layout&&<defs><ParquetPattern id={id+'-legacy'} layout={r.layout} wood={r.wood} placement={{origin,angle}}/></defs>}<path d={path} fill={r.layout?`url(#${id}-legacy)`:'#94162f'} fillOpacity={r.layout?1:outline?.24:.1} fillRule="evenodd" stroke={outline?'#94162f':r.layout?undefined:'#ac5c70'} strokeWidth={outline?2.5:1} strokeDasharray={r.layout?undefined:'7 4'} vectorEffect="non-scaling-stroke"/></g>;
 if(p.repeat)return <g><defs><pattern id={id} width={p.repeat.widthMm} height={p.repeat.heightMm} patternUnits="userSpaceOnUse" patternTransform={`translate(${origin.join(' ')}) rotate(${angle})`}><image href={p.image} width={p.repeat.widthMm} height={p.repeat.heightMm} preserveAspectRatio="none"/></pattern></defs><path d={path} fill={`url(#${id})`} fillRule="evenodd" stroke={outline?'#8f1533':undefined} strokeWidth="2" vectorEffect="non-scaling-stroke"/></g>;
 const w=p.widthMm,h=p.heightMm,j=r.material==='tile'?r.tile?.jointMm||2:1,scheme=r.scheme||'straight',base=p.wood==='walnut'?'#725039':'#cba477',joint=r.tile?.grout||'#705b44';
 const tile=(x:number,y:number,rot=0,key='')=><g key={key||`${x}-${y}-${rot}`} transform={`translate(${x} ${y}) rotate(${rot})`}><rect width={w} height={h} fill={base}/>{p.category==='tile'&&r.tile?<image href={floorTextureUrl(r.tile)} width={w} height={h} preserveAspectRatio="none"/>:<><path d={`M0 ${h*.3} Q ${w*.3} ${h*.05} ${w} ${h*.4} M0 ${h*.7} Q ${w*.6} ${h*.95} ${w} ${h*.6}`} fill="none" stroke="#735436" strokeWidth={1.5} opacity=".28"/><rect width={w} height={h} fill="none" stroke="#705b44" strokeWidth="1"/></>}</g>;
 let pw=w+j,ph=h+j,content=<>{tile(0,0)}</>;
 if(scheme==='offset'){ph=2*(h+j);const shift=(w+j)*(r.rowOffset??1/3);content=<>{tile(0,0)}{tile(-pw+shift,h+j)}{tile(shift,h+j)}</>;}
 if(scheme==='herringbone'){pw=2*(w+j);ph=pw;const boards=[];for(let i=-3;i<=3;i++)for(let k=-Math.ceil(pw/h)-3;k<=Math.ceil(pw/h)+3;k++){const x=i*(w+j)-k*(h+j),y=i*(w+j)+k*(h+j);if(x<pw&&x+w>0&&y<ph&&y+h>0)boards.push(tile(x,y,0,`h${i}-${k}`));if(x+w-h<pw&&x+w>0&&y+h<ph&&y+h+w>0)boards.push(tile(x+w,y+h+j,90,`v${i}-${k}`));}content=<>{boards}</>;}
 if(scheme==='chevron'){pw=2*w;ph=2*h;content=<>{[-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2].flatMap(row=>[0,1].map(side=>{const y=row*h;return <g key={`${row}-${side}`}><polygon points={side===0?`0,${y} ${w},${y+w} ${w},${y+w+h} 0,${y+h}`:`${w},${y+w} ${2*w},${y} ${2*w},${y+h} ${w},${y+w+h}`} fill={row%2?base:p.wood==='walnut'?'#82583c':'#d6b382'} stroke={joint} strokeWidth={1}/></g>;}))}</>;}
 return <g><defs><clipPath id={id+'clip'}><path d={path} fillRule="evenodd" clipRule="evenodd"/></clipPath><pattern id={id} width={pw} height={ph} patternUnits="userSpaceOnUse" patternTransform={`translate(${origin.join(' ')}) rotate(${angle})`}><rect width={pw} height={ph} fill={joint}/>{content}</pattern></defs><path d={path} fill={`url(#${id})`} fillRule="evenodd" stroke={outline?'#8f1533':undefined} strokeWidth="2" vectorEffect="non-scaling-stroke"/>{overrides}</g>;
}

function IndividualTiles({region:r,plan,onCell,selectedCell}:{region:Floor2Region;plan:MeasureDoc;onCell?:(key:string)=>void;selectedCell?:string}){
 const id='cell'+useId().replaceAll(':',''),cells=useMemo(()=>onCell||Object.keys(r.tileCells||{}).length?tileCells(plan,r):[],[plan,r,!!onCell]),placement=floorPlacement(r);
 return <g>{cells.map(cell=>{const edit=r.tileCells?.[cell.key],p=edit?.product||regionProduct(r),clip=id+cell.key.replace(':','_'),path=floorRegionPath(cell.visible),turned=!!edit?.product && Math.abs(edit.product.widthMm-cell.width)>.1,
  imageWidth=turned?cell.height:cell.width,imageHeight=turned?cell.width:cell.height,
  rotation=cellRotation(r,cell.key),rad=rotation*Math.PI/180,scale=Math.max((Math.abs(Math.cos(rad))*cell.width+Math.abs(Math.sin(rad))*cell.height)/cell.width,(Math.abs(Math.sin(rad))*cell.width+Math.abs(Math.cos(rad))*cell.height)/cell.height),image=edit?.product?.tile?floorTextureUrl(edit.product.tile):edit?.product?.image|| (r.tile?floorTextureUrl(r.tile):undefined);return <g key={cell.key}>
  {edit&&<><defs><clipPath id={clip}><path d={path} fillRule="evenodd" clipRule="evenodd"/></clipPath></defs><g clipPath={`url(#${clip})`}><g transform={`translate(${placement.origin.join(' ')}) rotate(${placement.angle}) translate(${cell.x} ${cell.y})`}><rect width={cell.width} height={cell.height} fill="#eee9e0"/>{image&&<svg width={cell.width} height={cell.height} viewBox={`0 0 ${cell.width} ${cell.height}`} overflow="hidden"><image href={image} width={imageWidth} height={imageHeight} preserveAspectRatio="none" transform={`translate(${cell.width/2} ${cell.height/2}) rotate(${rotation+(turned?90:0)}) scale(${scale}) translate(${-imageWidth/2} ${-imageHeight/2})`}/></svg>}</g></g></>}
  {onCell&&<path d={path} role="button" tabIndex={0} aria-label={`Плита ${cell.row+1}, ${cell.col+1}: ${p?.name||'плитка'}`} fill="transparent" fillRule="evenodd" stroke={selectedCell===cell.key?'#94162f':undefined} strokeWidth="3" vectorEffect="non-scaling-stroke" style={{cursor:'pointer'}} onClick={e=>{e.stopPropagation();onCell(cell.key);}} onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();onCell(cell.key);}}}/>}
 </g>;})}</g>;
}
