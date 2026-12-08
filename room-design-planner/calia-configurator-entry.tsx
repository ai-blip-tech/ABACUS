import {createRoot} from 'react-dom/client';
import {CaliaConfigurator} from './calia-configurator';
import {FurnitureLanguageProvider} from './furniture-language';
import './style.css';
import './planning-bridge.css';

const query=new URLSearchParams(location.search);
createRoot(document.getElementById('root')!).render(
 <FurnitureLanguageProvider>
  <CaliaConfigurator initialType={query.get('type')==='armchair'?'armchair':'sofa'} initialModelId={query.get('model')??undefined}/>
 </FurnitureLanguageProvider>,
);
