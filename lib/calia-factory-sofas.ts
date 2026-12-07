import source from './calia-factory-sofas.json' with {type:'json'};
import type {CaliaFactoryModel} from './calia-armchairs';

export const caliaFactorySofas=source as readonly CaliaFactoryModel[];
export const caliaFactorySofa=(id:string)=>caliaFactorySofas.find(model=>model.id===id);
