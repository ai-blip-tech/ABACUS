type SofaJoint={x:number;z:number;turn:number;contactTurn?:number;front?:number;back?:number};
export type ModularSofaDocking={
  outline:readonly (readonly [number,number])[];
  left?:SofaJoint;
  right?:SofaJoint;
  preferredSide?:'left'|'right';
  preferLeftPlacement?:boolean;
  seamAllowance?:number;
};

export type ModularSofaModule={
  sideArm?:'soft'|'steel';
  code:string;label:string;width:number;depth:number;height:number;
  assetYaw:number|null;kind?:'corner'|'pouf';
  mirrorOf?:string;terminal?:'left'|'right';basePartHeight?:number;alignFront?:boolean;alignBack?:boolean;freestanding?:boolean;
  docking?:ModularSofaDocking;seatHeight?:number;sideTable?:boolean;tableTopHeight?:number;
  cornerTableNotch?:readonly [number,number];
};

export type ModularSofaDefinition={
  id:string;label:string;articlePrefix:string;baseMaterials:readonly string[];
  categories:readonly string[];modules:readonly ModularSofaModule[];
  recentModuleFirst?:boolean;
  searchOppositeEnd?:boolean;
};

const banjoModules = [
  {code:'130',label:'Модуль без подлокотников',width:810,depth:1020,height:880,assetYaw:90},
  {code:'230',label:'Двойной модуль',width:1620,depth:1020,height:880,assetYaw:0},
  {code:'400',label:'Шезлонг',width:810,depth:1560,height:880,assetYaw:0},
  {code:'000',label:'Угловой модуль',width:1150,depth:1150,height:880,assetYaw:0,kind:'corner'},
  {code:'635',label:'Прямоугольный пуф',width:810,depth:870,height:420,assetYaw:90,kind:'pouf'},
  {code:'A93',label:'Малый прямоугольный пуф',width:610,depth:870,height:420,assetYaw:null,kind:'pouf'},
  {code:'790',label:'Фигурный пуф',width:1010,depth:1010,height:400,assetYaw:null,kind:'pouf'},
] satisfies ModularSofaModule[];

const modularSofas:ModularSofaDefinition[]=[
  {id:'banjo',label:'Banjo',articlePrefix:'F5535',baseMaterials:['mat1','mat2'],
    categories:['01','12','15','20','25','40','TA','TB','TC','TD','TE'],modules:banjoModules},
  {id:'fox-trot-2',label:'Fox Trot',articlePrefix:'F5522',baseMaterials:['02'],
    categories:['01','12','15','20','25','40','50','TA','TB','TC','TD','TE','TF'],modules:[
      {code:'130',label:'Модуль без подлокотников',width:810,depth:1020,height:880,assetYaw:0},
      {code:'230',label:'Двойной модуль',width:1600,depth:1020,height:880,assetYaw:0},
      {code:'400',label:'Шезлонг',width:810,depth:1620,height:880,assetYaw:0},
      {code:'000',label:'Угловой модуль',width:1150,depth:1150,height:880,assetYaw:0,kind:'corner'},
      {code:'635',label:'Прямоугольный пуф',width:810,depth:870,height:420,assetYaw:90,kind:'pouf'},
      {code:'A93',label:'Малый прямоугольный пуф',width:520,depth:870,height:420,assetYaw:90,kind:'pouf'},
    ]},
  {id:'fox-trot-relax',label:'Fox Trot Relax',articlePrefix:'F5675',baseMaterials:['04'],
    categories:['12','15','20','40','TA','TB','TC','TD','TE','TF'],modules:[
      {code:'130',label:'Модуль без подлокотников',width:810,depth:1020,height:880,assetYaw:0},
      {code:'230',label:'Двойной модуль',width:1600,depth:1020,height:880,assetYaw:0},
      {code:'000',label:'Угловой модуль',width:1150,depth:1150,height:880,assetYaw:0,kind:'corner'},
      {code:'400',label:'Шезлонг',width:810,depth:1620,height:880,assetYaw:0},
      {code:'117',label:'Крайний модуль справа',width:920,depth:1020,height:880,assetYaw:0,terminal:'right',mirrorOf:'127'},
      {code:'127',label:'Крайний модуль слева',width:920,depth:1020,height:880,assetYaw:0,terminal:'left'},
      {code:'110',label:'Модуль с правым подлокотником',width:1010,depth:1020,height:880,assetYaw:0,terminal:'right',mirrorOf:'120'},
      {code:'120',label:'Модуль с левым подлокотником',width:1010,depth:1020,height:880,assetYaw:0,terminal:'left'},
      {code:'410',label:'Шезлонг с правым подлокотником',width:1010,depth:1620,height:880,assetYaw:0,terminal:'right',mirrorOf:'420'},
      {code:'420',label:'Шезлонг с левым подлокотником',width:1010,depth:1620,height:880,assetYaw:0,terminal:'left'},
      {code:'635',label:'Прямоугольный пуф',width:810,depth:950,height:420,assetYaw:0,kind:'pouf'},
      {code:'A93',label:'Малый прямоугольный пуф',width:520,depth:950,height:420,assetYaw:0,kind:'pouf',basePartHeight:.06},
    ]},
];

export const modularSofaMaximumModules=16;
export const modularSofaDefinition=(id:string)=>modularSofas.find(sofa=>sofa.id===id);
export const modularSofaModule=(sofa:ModularSofaDefinition,code:string)=>sofa.modules.find(module=>module.code===code);
export const modularSofaArticle=(sofa:ModularSofaDefinition,code:string)=>`${sofa.articlePrefix}-${code}`;
