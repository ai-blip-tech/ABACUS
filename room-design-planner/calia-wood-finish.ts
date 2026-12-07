import {MirroredRepeatWrapping,SRGBColorSpace,TextureLoader,type MeshStandardMaterial,type Texture} from 'three';
import type {CaliaBaseFinish} from './calia-metal-finishes';

const woodTextures=new Map<string,Promise<Texture>>();

export function loadCaliaWoodTexture(url:string){
 const cached=woodTextures.get(url);
 if(cached)return cached;
 const loading=new TextureLoader().loadAsync(url).then(texture=>{
  texture.colorSpace=SRGBColorSpace;
  texture.wrapS=texture.wrapT=MirroredRepeatWrapping;
  texture.anisotropy=4;
  return texture;
 }).catch((error:unknown)=>{
  woodTextures.delete(url);
  throw error;
 });
 woodTextures.set(url,loading);
 return loading;
}

function projectWoodGrain(material:MeshStandardMaterial){
 material.onBeforeCompile=shader=>{
  const varyings='varying vec3 vCaliaWoodPosition; varying vec3 vCaliaWoodNormal;\n';
  shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vCaliaWoodPosition = position;
   vCaliaWoodNormal = normal;
  `);
  shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
    // The sample grain runs along U. Follow the height of the legs on upright faces.
    vec2 tile = vec2(0.28, 0.09);
    vec3 blend = pow(abs(normalize(vCaliaWoodNormal)), vec3(4.0));
    vec3 faceX = texture2D(map, vCaliaWoodPosition.yz / tile).rgb;
    vec3 faceY = texture2D(map, vCaliaWoodPosition.xz / tile).rgb;
    vec3 faceZ = texture2D(map, vCaliaWoodPosition.yx / tile).rgb;
    diffuseColor.rgb *= (faceX * blend.x + faceY * blend.y + faceZ * blend.z) / dot(blend, vec3(1.0));
   #endif
  `);
 };
 material.customProgramCacheKey=()=> 'calia-wood-grain';
}

export function applyCaliaBaseFinish(material:MeshStandardMaterial,finish:CaliaBaseFinish,texture:Texture|null){
 material.setValues(finish.material);
 if(texture){
  if(!material.map)projectWoodGrain(material);
  material.color.setHex(0xffffff);
 }
 if(Boolean(material.map)!==Boolean(texture))material.needsUpdate=true;
 material.map=texture;
}
