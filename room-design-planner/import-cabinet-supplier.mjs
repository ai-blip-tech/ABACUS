import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {link,mkdir,mkdtemp,readFile,rename,rm,stat,writeFile} from 'node:fs/promises';
import {PassThrough} from 'node:stream';
import {basename,join} from 'node:path';
import {cabinetLibraryRoot} from '../lib/cabinet-library.mjs';
import JSZip from 'jszip';
import {Box3,Group,MeshStandardMaterial,Vector3} from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import sonorousCatalogue from '../lib/planning-plan/sonorous-catalog.mjs';

const source = 'https://norrmobler.ru/upload/3dd/custom.zip';
const updateSource = 'https://norrmobler.ru/upload/3dd/sonorous.zip';
const updateDigest = 'b86867fd40038294bc155e69fb551d2d51375fe10f09976b9938204c1271066a';
const approvedModels = new Set([
 '10041F','10041P','10081','10083','10084','10085','10085P','10086','10183',
 '13041F','13041PB','13081','13083','13084','13084P','16041F','16041PB',
 '30102','31101','40102','41101','50102','5086','5087','5088','5089','51101','5186',
 '60102','61101','6581','6582','6583','6584','6586','6587',
]);
const stageUpdate = process.argv[2] === '--stage-sonorous-update';
const storage = process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR;
if (!storage) throw Error('Укажите каталог данных Room Design в ROOM_DESIGN_DATA_DIR.');
const versions = cabinetLibraryRoot(storage);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function readLimited(chunks, limit) {
 const bytes = [];
 let size = 0;
 for await (const chunk of chunks) {
  size += chunk.length;
  if (size > limit) throw Error('Превышен допустимый размер архива или файла.');
  bytes.push(Buffer.from(chunk));
 }
 return Buffer.concat(bytes);
}

async function download(url) {
 const response = await fetch(url, {redirect:'error',signal:AbortSignal.timeout(120_000)});
 if (!response.ok || !response.body) throw Error('Поставщик не отдал архив: ' + response.status);
 return readLimited(response.body, 150 * 1024 ** 2);
}
const archivePath = process.argv[stageUpdate ? 3 : 2];
const previousRevision = stageUpdate ? (await readFile(join(versions,'current'),'utf8')).trim() : '';
if (stageUpdate && !/^[a-f0-9]{64}$/.test(previousRevision)) throw Error('Некорректная активная версия библиотеки.');
const previous = stageUpdate ? JSON.parse(await readFile(join(versions,previousRevision,'manifest.json'),'utf8')) : null;
if (previous?.sonorousUpdate?.sha256 === updateDigest) {
 console.log(previousRevision);
 process.exit(0);
}
const archive = archivePath
 ? await readLimited(createReadStream(archivePath), 150 * 1024 ** 2)
 : await download(stageUpdate ? updateSource : source);
if (stageUpdate && digest(archive) !== updateDigest) throw Error('Архив Sonorous изменился после проверки моделей.');
const formatVersion = 2;
const revision = digest(Buffer.concat([Buffer.from(String(formatVersion)+previousRevision),archive]));
const destination = join(versions, revision);

await mkdir(versions, {recursive:true});
async function activate() {
 const pointer = join(versions, '.current-' + process.pid);
 try {
  await writeFile(pointer, revision+'\n');
  await rename(pointer, join(versions,'current'));
 } finally {
  await rm(pointer,{force:true});
 }
}
try {
 const cached=JSON.parse(await readFile(join(destination,'manifest.json'),'utf8'));
 if (stageUpdate) console.log(revision);
 else {
  await activate();
  console.log(JSON.stringify({revision,directory:destination,models:cached.models.length,textures:cached.textures.length,bytes:cached.bytes}));
 }
 process.exit(0);
} catch (error) {
 if (error.code !== 'ENOENT') throw error;
}

const zip = await JSZip.loadAsync(archive);
const entries = Object.values(zip.files).filter(entry=>!entry.dir);
if (entries.length > 500) throw Error('Слишком много файлов в архиве.');
const stage = await mkdtemp(join(versions,'.import-'));
function readEntry(entry, limit) {
 const source = entry.nodeStream('nodebuffer');
 const stream = new PassThrough();
 source.on('error', error => stream.destroy(error));
 stream.on('close', () => source.pause());
 source.pipe(stream);
 return readLimited(stream, limit);
}
const dimensions = box => box.getSize(new Vector3()).toArray().map(value=>Math.round(value*100)/100);
globalThis.window = {URL:{createObjectURL:()=>''}};
globalThis.FileReader = class {
 readAsArrayBuffer(blob) {
  blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});
 }
};

async function convertModel(bytes) {
 const root = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 root.updateMatrixWorld(true);
 const box = new Box3().setFromObject(root);
 const [widthMm,heightMm,depthMm] = dimensions(box);
 if (![widthMm,heightMm,depthMm].every(n=>Number.isFinite(n)&&n>0)) throw Error('У модели нет габаритов.');
 const center = box.getCenter(new Vector3());
 const result = new Group();
 root.traverse(mesh=>{
  if (!mesh.isMesh) return;
  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry.translate(-center.x,-box.min.y,-center.z);
  geometry.scale(.001,.001,.001);
  const solid = mesh.clone();
  solid.geometry = geometry;
  const neutral = original => new MeshStandardMaterial({name:original.name,color:'#f4f1ec',roughness:.45});
  solid.material = Array.isArray(mesh.material) ? mesh.material.map(neutral) : neutral(mesh.material);
  solid.position.set(0,0,0);
  solid.rotation.set(0,0,0);
  solid.scale.set(1,1,1);
  solid.clear();
  result.add(solid);
 });
 if (!result.children.length) throw Error('В FBX нет геометрии.');
 const output = await new GLTFExporter().parseAsync(result,{binary:true});
 return {bytes:Buffer.from(output),widthMm,heightMm,depthMm};
}

try {
 const manifest = {
  formatVersion,revision,source:previous?.source || source,
  models:previous?.models || [],textures:previous?.textures || [],bytes:0,
  ...(stageUpdate ? {sonorousUpdate:{source:updateSource,sha256:updateDigest}} : {}),
 };
 const files = new Map();
 const models = new Map();
 const existingModels = new Set(manifest.models.map(item=>item.id));
 const existingTextures = new Set(manifest.textures.map(item=>item.name));
 for (const {asset} of [...manifest.models,...manifest.textures]) {
  if (files.has(asset)) continue;
  if (!/^(?:[a-zA-Z0-9_-]{1,80}\.glb|[a-f0-9]{64}\.jpg)$/.test(asset)) throw Error('Некорректный файл в активной библиотеке.');
  const original = join(versions,previousRevision,asset);
  const {size} = await stat(original);
  await link(original,join(stage,asset));
  files.set(asset,size);
  manifest.bytes += size;
 }
 async function addFile(name,bytes) {
  if (files.has(name)) return;
  await writeFile(join(stage,name),bytes);
  files.set(name,bytes.length);
  manifest.bytes += bytes.length;
 }
 for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))) {
  if (entry.unsafeOriginalName && entry.unsafeOriginalName !== entry.name) {
   throw Error('Некорректный путь в архиве поставщика.');
  }
  const name = entry.name.normalize('NFC');
  const model = stageUpdate
   ? /^sonorous\/models\/(sideboards|TV_cabinets)\/models\/([\w-]+)\.fbx$/i.exec(name)
   : /^custom\/(base|models)\/([\w-]+)\.fbx$/i.exec(name);
  if (model) {
   const [,directory,id] = model;
   if (stageUpdate && (!approvedModels.has(id) || existingModels.has(id))) continue;
   const bytes = await readEntry(entry, 10 * 1024 ** 2);
   const hash = digest(bytes);
   if (models.has(id)) {
    if (models.get(id)!==hash) throw Error('Разные модели с одним артикулом: '+id);
    continue;
   }
   models.set(id,hash);
   const kind = directory==='base'?'support':'module';
   const {bytes:glb,...size}=await convertModel(bytes);
   if (stageUpdate && Object.keys(size).some(key=>Math.abs(size[key]-sonorousCatalogue[id][key])>3)) {
    throw Error('Габариты модели расходятся с прайс-листом: '+id);
   }
   const asset=id+'.glb';
   await addFile(asset,glb);
   manifest.models.push({id,kind,asset,...size});
  } else if (stageUpdate
   ? /^sonorous\/texture\/GLASS\/[A-Z]{3}\.jpg$/i.test(name) && !existingTextures.has(basename(name))
   : /^custom\/(?:texture\/|[^/]+\/DECORS\/).+\.jpe?g$/i.test(name)) {
   const bytes=await readEntry(entry, 20 * 1024 ** 2);
   if (bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255) throw Error('Некорректный JPEG: '+name);
   const asset=digest(bytes)+'.jpg';
   await addFile(asset,bytes);
   manifest.textures.push({name:basename(name),kind:stageUpdate||name.startsWith('custom/texture/')?'glass':'ceramic',asset});
  }
 }
 if (!manifest.models.length || !manifest.textures.length) throw Error('Архив не содержит моделей или текстур.');
 if (stageUpdate && [...approvedModels].some(id=>!existingModels.has(id)&&!models.has(id))) {
  throw Error('В архиве отсутствуют согласованные модели Sonorous.');
 }
 await writeFile(join(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 try {
  await rename(stage,destination);
 } catch (error) {
  if (!['EEXIST','ENOTEMPTY'].includes(error.code)) throw error;
  await readFile(join(destination,'manifest.json'));
 }
 if (stageUpdate) console.log(revision);
 else {
  await activate();
  console.log(JSON.stringify({revision,directory:destination,models:manifest.models.length,textures:manifest.textures.length,bytes:manifest.bytes}));
 }
} finally {
 await rm(stage,{recursive:true,force:true});
}
