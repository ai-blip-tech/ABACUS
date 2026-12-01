import {Color,MeshPhysicalMaterial,SRGBColorSpace,type Texture} from 'three';

function swatchColor(image:HTMLImageElement) {
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=16;
 const context=canvas.getContext('2d');
 if(!context)return new Color('#45464a');
 // Exclude the border and average the swatch so its photographed lighting stays out of the material.
 const inset=.08;
 context.drawImage(image,image.width*inset,image.height*inset,image.width*(1-2*inset),image.height*(1-2*inset),0,0,16,16);
 const pixels=context.getImageData(0,0,16,16).data;
 let red=0,green=0,blue=0;
 for(let i=0;i<pixels.length;i+=4){
  red+=pixels[i];
  green+=pixels[i+1];
  blue+=pixels[i+2];
 }
 const normalization=255*pixels.length/4;
 return new Color().setRGB(red/normalization,green/normalization,blue/normalization,SRGBColorSpace);
}

export function tableMetalMaterial(id:string,texture:Texture,textured=id.endsWith('T')) {
 if(!textured)return new MeshPhysicalMaterial({map:texture,roughness:.45,metalness:.65});
 const material=new MeshPhysicalMaterial({color:swatchColor(texture.image),roughness:.96,metalness:0,specularIntensity:.16});
 // The finish is a fine powder coat. Sample grain in model space so the FBX UVs cannot stretch it into stripes.
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vPowderPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvPowderPosition = transformed;');
  shader.fragmentShader='varying vec3 vPowderPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 grainPosition = vPowderPosition * 700.0;
   vec3 grainCell = floor(grainPosition);
   float grain = fract(sin(dot(grainCell, vec3(12.9898, 78.233, 34.521))) * 43758.5453);
   float pixelFootprint = max(length(dFdx(grainPosition)), length(dFdy(grainPosition)));
   float grainVisibility = 1.0 - smoothstep(0.6, 1.5, pixelFootprint);
   diffuseColor.rgb *= 1.0 + (grain - 0.5) * 0.07 * grainVisibility;
  `);
 };
 return material;
}
