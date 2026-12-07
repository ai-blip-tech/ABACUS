import source from './calia-armchairs.json' with {type:'json'};

export type CaliaFactoryPart={
  file:string;
  dimensions:readonly [number,number,number];
  offset:readonly [number,number];
  rotationY?:number;
  elevation?:number;
  moves?:boolean;
  mirrored?:boolean;
  baseMaterials?:readonly string[];
  basePartHeight?:number;
  basePartBottomLimit?:number;
  accentMaterials?:readonly string[];
  accentMaterial?:{color:number;metalness:number;roughness:number};
};

export type CaliaFactoryOption={
  id:string;
  label:string;
  article:string;
  dimensions:readonly (number|null)[];
  categories:Readonly<Record<string,string|undefined>>;
  removable:boolean;
  seatSize?:Readonly<Record<string,number|undefined>>;
  asset:string;
  baseMaterials?:readonly string[];
  baseMeshes?:readonly string[];
  basePartHeight?:number;
  basePartBottomLimit?:number;
  ignoredMeshes?:readonly string[];
  accentMaterials?:readonly string[];
  accentMaterial?:{color:number;metalness:number;roughness:number};
  upholsteryCategories?:readonly string[];
  openBaseMaterials?:readonly string[];
  openHeight?:number;
  openAsset?:string;
  animatedRecliner?:boolean;
  independentRecliners?:boolean;
  openDepth?:number;
  swivel?:boolean;
  group?:string;
  baseFinishIds?:readonly string[];
  upholsteryExclusions?:readonly string[];
  upholsteryCollections?:readonly string[];
  parts?:readonly CaliaFactoryPart[];
  openParts?:readonly CaliaFactoryPart[];
  poseLabel?:string;
  openWidth?:number;
  mirrored?:boolean;
};

export type CaliaFactoryModel={
  id:string;
  label:string;
  collection:string;
  technical:readonly string[];
  options:readonly CaliaFactoryOption[];
};

export const caliaArmchairs=source as readonly CaliaFactoryModel[];
const byId=new Map(caliaArmchairs.map(model=>[model.id,model]));
export const caliaArmchair=(id:string)=>byId.get(id);

const deliziaExclusions=['Orion','Emotion','Antares','Nature','Mammut','Lady','Mario','Baby','Dandy','Bonus','Ginevra'];

export const caliaChairExcludedCollections:Readonly<Record<string,readonly string[]>>={
  vivi:['Lady','New Velvet'],
  'venere-poltrona':['New Velvet'],
  'delizia-2':deliziaExclusions,
  deliziosa:deliziaExclusions,
  deliziante:deliziaExclusions,
  'fox-trot-relax-poltrona':['Orion','Sorrento','Emotion'],
};
