import {cabinetProposalData,cabinetProposalReady} from './cabinet-proposal-window';
import {createCabinetSpecification,roomDesignProposalBrand} from './cabinet-specification-pptx';
import {PROPOSAL_BRAND,type ProposalFactoryProfile} from '../lib/proposal-brand';
import {fetchCabinetEuroRate,type CabinetEuroRate} from './cabinet-currency';
import type {CabinetSpecification} from './cabinet-specification';
import {restoreCaliaSpecificationEuroPrice} from './calia-specification-price';
import {readFurnitureLanguage} from '../public/in-my-room/furniture-locale.mjs';
import {translateFurnitureText} from '../public/in-my-room/furniture-text.mjs';
import './cabinet-proposal.css';

const status=document.querySelector<HTMLParagraphElement>('.proposal-status')!;
const slides=document.querySelector<HTMLDivElement>('.proposal-slides')!;
const download=document.querySelector<HTMLAnchorElement>('.proposal-download')!;
const print=document.querySelector<HTMLButtonElement>('.proposal-print')!;
const opener=window.opener as Window|null;
const origin=location.origin;
const language=readFurnitureLanguage();
const roomDesign=new URLSearchParams(location.search).get('template')==='room-design';
const brand=roomDesign?roomDesignProposalBrand.name:PROPOSAL_BRAND.officialName;
const t=(text:string)=>translateFurnitureText(text,language);
const noSelection='Вернитесь в конфигуратор и снова нажмите кнопку печати.';

document.documentElement.lang=language;
document.title=t('Коммерческое предложение')+' · '+brand;
if(roomDesign)document.body.dataset.proposalTemplate='room-design';
const heading=document.querySelector('h1')!;
heading.textContent=t(heading.textContent!);
status.textContent=t(status.textContent!);
download.textContent=t(download.textContent!);
print.textContent=t(print.textContent!);
print.onclick=()=>window.print();
slides.setAttribute('aria-label',t(slides.getAttribute('aria-label')!));

function showError(message:string){
  status.textContent=t(message);
  status.setAttribute('role','alert');
}

if(!opener){
  showError(noSelection);
}else{
  const receive=async(event:MessageEvent<{type:string;items:CabinetSpecification[];rate:CabinetEuroRate|null}>)=>{
    if(event.origin!==origin||event.source!==opener||event.data?.type!==cabinetProposalData)return;
    window.removeEventListener('message',receive);
    window.clearTimeout(deadline);
    window.opener=null;
    if(!event.data.items?.length){
      showError(noSelection);
      return;
    }
    try{
      const euroProposal=language!=='ru';
      const [rate,items]=await Promise.all([
        euroProposal?null:fetchCabinetEuroRate().catch(()=>event.data.rate?{...event.data.rate,stale:true}:null),
        euroProposal?Promise.all(event.data.items.map(restoreCaliaSpecificationEuroPrice)):event.data.items,
      ]);
      const profile=document.getElementById('proposal-factory-profile')?.textContent;
      if(roomDesign&&!profile)throw Error('Не удалось загрузить страницу фабрики.');
      const factory=roomDesign&&profile?JSON.parse(profile) as ProposalFactoryProfile:null;
      const proposal=await createCabinetSpecification(items,rate,language,factory);
      slides.append(...proposal.slides);
      const file=await proposal.write();
      const url=URL.createObjectURL(file);
      download.href=url;
      const prefix=roomDesign?roomDesignProposalBrand.prefix:'NORR_Mobler';
      download.download=prefix+'_'+t('Спецификация мебели').replaceAll(' ','_')+'.pptx';
      print.hidden=!roomDesign;
      download.hidden=false;
      status.remove();
      window.addEventListener('pagehide',event=>{if(!event.persisted)URL.revokeObjectURL(url);});
    }catch{
      showError('Не удалось подготовить PowerPoint. Откройте предпросмотр из конфигуратора ещё раз.');
    }
  };
  const deadline=window.setTimeout(()=>{
    window.removeEventListener('message',receive);
    showError(noSelection);
  },25000);
  window.addEventListener('message',receive);
  opener.postMessage(cabinetProposalReady,origin);
}
