import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

export async function parseCaliaPreviewGeometry(bytes:ArrayBuffer){
 const loader=new GLTFLoader();
 loader.setMeshoptDecoder(MeshoptDecoder);
 return (await loader.parseAsync(bytes,'')).scene;
}
