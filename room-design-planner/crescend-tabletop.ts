import {ExtrudeGeometry,Float32BufferAttribute,Shape} from 'three';

export const crescendWidth={min:1600,max:2200,step:100,original:1800};
export const crescendDepthMm=1000;
export const crescendShapes=[['R','Rectangular'],['BR','Both Edge Round'],['SR','Short Edge Round'],['E','Elliptical']] as const;
export type CrescendShape=typeof crescendShapes[number][0];

export function crescendOutline(code:CrescendShape,widthMm:number) {
 const x=widthMm/2000;
 const z=crescendDepthMm/2000;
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

export function crescendSlab(shape:Shape,widthMm:number,bottom:number,thickness:number) {
 const geometry=new ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:32});
 geometry.rotateX(-Math.PI/2).translate(0,bottom,0);
 geometry.clearGroups();
 const position=geometry.getAttribute('position');
 const uv=[];
 for(let i=0;i<position.count;i++){
  uv.push(.5+position.getZ(i)*1000/crescendDepthMm,.5-position.getX(i)*1000/widthMm);
 }
 geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
 return geometry;
}
