export type CaliaSofaModel = 'taylor' | 'elisir';
export type CaliaSofaShape = 'straight' | 'corner' | 'elisir-sofa' | 'elisir-corner';
export type CaliaSofaGroup = 'fixed' | 'sectional' | 'motion' | 'recliner';
export type TaylorReclinerSide = 'left' | 'right' | 'both';
export type CaliaSofaConfiguration = {
 id: string;
 shape: CaliaSofaShape;
 group: CaliaSofaGroup;
 mechanism?: string;
 reclinerSide?: TaylorReclinerSide;
 width: number;
 modules: readonly string[];
 mirroredModules?: readonly string[];
};

export const caliaSofaGroups: Record<CaliaSofaGroup,string> = {
 fixed:'Прямой диван', sectional:'Угловой диван', motion:'Диван с функцией Motion', recliner:'Прямой диван с реклайнером',
};

const fixedVersions = ['200','240','300'] as const;

function straightVersions(shape: CaliaSofaShape, widths: readonly number[]): CaliaSofaConfiguration[] {
 return fixedVersions.map((id,index)=>({id,shape,group:'fixed',width:widths[index],modules:[id]}));
}

export const taylorSlideTravelMm = 300;
export const taylorReclinerDepthMm = 1480;

const taylorMotion = [['452',181],['453',192],['456',219]] as const;

const taylorRecliners = [
 ['271',183,'1 ручной справа','right'],
 ['272',183,'1 ручной слева','left'],
 ['343',186,'2 ручных','both'],
 ['393',183,'1 электрический справа','right'],
 ['394',183,'1 электрический слева','left'],
 ['408',186,'2 электрических','both'],
 ['M27',183,'1 электрический справа с подголовником','right'],
 ['M28',183,'1 электрический слева с подголовником','left'],
 ['E63',186,'2 электрических с подголовниками','both'],
 ['291',196,'1 ручной справа','right'],
 ['292',196,'1 ручной слева','left'],
 ['293',199,'2 ручных','both'],
 ['G04',196,'1 электрический справа','right'],
 ['G05',196,'1 электрический слева','left'],
 ['G03',199,'2 электрических','both'],
 ['H04',196,'1 электрический справа с подголовником','right'],
 ['H05',196,'1 электрический слева с подголовником','left'],
 ['H03',199,'2 электрических с подголовниками','both'],
 ['T04',216,'1 ручной справа','right'],
 ['T05',216,'1 ручной слева','left'],
 ['T06',219,'2 ручных','both'],
 ['T07',216,'1 электрический справа','right'],
 ['T08',216,'1 электрический слева','left'],
 ['T09',219,'2 электрических','both'],
 ['M33',216,'1 электрический справа с подголовником','right'],
 ['M34',216,'1 электрический слева с подголовником','left'],
 ['M35',219,'2 электрических с подголовниками','both'],
] as const;

export const caliaSofaConfigurations: Record<CaliaSofaModel,readonly CaliaSofaConfiguration[]> = {
 taylor:[
  ...straightVersions('straight',[181,192,219]),
  ...taylorRecliners.map(([id,width,mechanism,reclinerSide]):CaliaSofaConfiguration=>({
   id,width,mechanism,reclinerSide,shape:'straight',group:'recliner',modules:[id],
  })),
  {id:'meridien-291',shape:'corner',group:'sectional',
   width:291,modules:['320','095'],mirroredModules:['310','096']},
  {id:'meridien-271',shape:'corner',group:'sectional',
   width:271,modules:['252','095'],mirroredModules:['251','096']},
  {id:'meridien-274',shape:'corner',group:'sectional',mechanism:'с электрическим реклайнером',reclinerSide:'left',
   width:274,modules:['X80'],mirroredModules:['G06','096']},
  ...taylorMotion.map(([id,width]):CaliaSofaConfiguration=>({
   id,width,shape:'straight',group:'motion',modules:[id],
  })),
 ],
 elisir:[
  ...straightVersions('elisir-sofa',[190,210,230]),
  {id:'chaise-310',shape:'elisir-corner',group:'sectional',
   width:310,modules:['320','410'],mirroredModules:['310','420']},
  {id:'chaise-290',shape:'elisir-corner',group:'sectional',
   width:290,modules:['252','410'],mirroredModules:['251','420']},
 ],
};

export function caliaSofaArticle(model: CaliaSofaModel, configuration: CaliaSofaConfiguration, removable: boolean, mirrored: boolean) {
 const prefix=model==='taylor'?'F5228':removable?'F2307':'F2289';
 const codes=mirrored ? configuration.mirroredModules ?? configuration.modules : configuration.modules;
 return codes.map(code=>`${prefix}-${code}`);
}
