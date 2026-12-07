import {taylorReclinerDepthMm,taylorSlideTravelMm,type CaliaSofaConfiguration,type CaliaSofaModel} from '../lib/calia-sofa-configurations';

type Size = {width:number; height:number; depth:number};
type Measurement = {label:string; value:string};

// Upholstery envelopes measured on the supplied 3DS models. Seat widths are
// scaled for the selected version and reported to the nearest 10 mm.
const modelMeasurements = {
 taylor:{referenceWidth:2190, seatWidth:775, cornerSeatWidth:755, straightSection:1810, rightSection:1100,
  armrest:'380', seatHeight:440, seatDepth:580},
 elisir:{referenceWidth:2300, seatWidth:870, cornerSeatWidth:900, straightSection:2050, rightSection:1050,
  armrest:'300–320', seatHeight:450, seatDepth:600},
} as const;

export function caliaSofaMeasurements(model:CaliaSofaModel, option:CaliaSofaConfiguration, size:Size, mirrored:boolean){
 const profile=modelMeasurements[model];
 const corner=option.group==='sectional';
 const straightWidth=corner?size.width-profile.rightSection:size.width;
 const fixedWidth=profile.referenceWidth-2*profile.seatWidth;
 const seatWidth=corner
  ?profile.cornerSeatWidth*straightWidth/profile.straightSection
  :profile.seatWidth*(straightWidth-fixedWidth)/(profile.referenceWidth-fixedWidth);
 const seatsApproximate=Math.round(seatWidth/10)*10;
 const rows:Measurement[]=[];
 const add=(label:string,mm:number|string)=>rows.push({label,value:`${mm} мм`});
 add('Ширина дивана',size.width);
 add('Глубина дивана',size.depth);
 add('Высота дивана',size.height);
 if(model==='elisir')add('С поднятыми подголовниками',960);
 add('Высота посадки',profile.seatHeight);
 add('Глубина посадки',profile.seatDepth);
 if(corner&&model==='elisir')add('Глубина посадки шезлонга',1200);
 add('Ширина подлокотника',`≈ ${profile.armrest}`);
 add('Ширина модуля сиденья',`≈ ${seatsApproximate}`);
 if(corner){
  add('Ширина левой части',mirrored?profile.rightSection:straightWidth);
  add('Ширина правой части',mirrored?straightWidth:profile.rightSection);
 }
 if(option.group==='motion'){
  add('С выдвинутыми сиденьями',size.depth+taylorSlideTravelMm);
  add('Глубина выдвинутого сиденья',profile.seatDepth+taylorSlideTravelMm);
 }
 if(option.group==='recliner')add('С открытым реклайнером',taylorReclinerDepthMm);
 if(option.id==='meridien-274')add('Глубина секции с открытым реклайнером',taylorReclinerDepthMm);
 return rows;
}
