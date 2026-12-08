import {Shape} from 'three';

export const fixedTableDepthMm=1000;
export const fixedTableShapes=[['R','Прямоугольная'],['BR','Две скруглённые стороны'],['SR','Скруглённые торцы'],['E','Эллиптическая']] as const;
export type FixedTableShape=typeof fixedTableShapes[number][0];

export function tabletopOutline(code:FixedTableShape,widthMm:number) {
 const x=widthMm/2000;
 const z=fixedTableDepthMm/2000;
 const shape=new Shape();
 if(code==='R'){
  shape.moveTo(-x,z);
  shape.lineTo(x,z);
  shape.lineTo(x,-z);
  shape.lineTo(-x,-z);
 }else if(code==='BR'){
  // Normalized silhouette of BR on page 81 of the Sonorous price list.
  shape.moveTo(-.904*x,.892*z);
  shape.quadraticCurveTo(0,1.108*z,.904*x,.892*z);
  shape.bezierCurveTo(.953*x,.886*z,.975*x,.853*z,.981*x,.716*z);
  shape.quadraticCurveTo(1.019*x,0,.981*x,-.716*z);
  shape.bezierCurveTo(.975*x,-.853*z,.953*x,-.886*z,.904*x,-.892*z);
  shape.quadraticCurveTo(0,-1.108*z,-.904*x,-.892*z);
  shape.bezierCurveTo(-.953*x,-.886*z,-.975*x,-.853*z,-.981*x,-.716*z);
  shape.quadraticCurveTo(-1.019*x,0,-.981*x,.716*z);
  shape.bezierCurveTo(-.975*x,.853*z,-.953*x,.886*z,-.904*x,.892*z);
 }else if(code==='SR'){
  const center=x-z;
  shape.moveTo(-center,z);
  shape.lineTo(center,z);
  shape.absarc(center,0,z,Math.PI/2,-Math.PI/2,true);
  shape.lineTo(-center,-z);
  shape.absarc(-center,0,z,-Math.PI/2,Math.PI/2,true);
 }else{
  shape.absellipse(0,0,x,z,0,2*Math.PI,false,0);
 }
 shape.closePath();
 return shape;
}
