import {createRoot} from 'react-dom/client';
import {FurnitureLanguageProvider} from './furniture-language';
import {SaloniConfigurator} from './saloni-configurator';
import './style.css';
import './planning-bridge.css';

createRoot(document.getElementById('root')!).render(
 <FurnitureLanguageProvider><SaloniConfigurator/></FurnitureLanguageProvider>,
);
