import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readFurnitureLanguage } from '../public/in-my-room/furniture-locale.mjs';
import { translateFurnitureText } from '../public/in-my-room/furniture-text.mjs';
import { FurnitureAccount } from './furniture-account';
import AccountDropdown from '../app/account-dropdown';
import '../app/account-dropdown.css';

const container = document.getElementById('roomAccount');
const root = container ? createRoot(container) : null;
let registrationRequest = 0;

function RoomAccount({ request }: { request: number }) {
  const [language, setLanguage] = useState<string>(() => readFurnitureLanguage(location.search));

  useEffect(() => {
    const html = document.documentElement;
    const sync = () => setLanguage(html.lang);
    const observer = new MutationObserver(sync);
    observer.observe(html, { attributes: true, attributeFilter: ['lang'] });
    sync();
    return () => observer.disconnect();
  }, []);

  const t = (text: string) => translateFurnitureText(text, language);
  return <FurnitureAccount t={t} registrationRequest={request}
    renderSignedIn={user => <AccountDropdown user={user} studio reservePlacement={false} t={t} />}
  />;
}

root?.render(<RoomAccount request={registrationRequest} />);

window.addEventListener('room-design:room-registration', (event) => {
  if (!root) return;
  event.preventDefault();
  root.render(<RoomAccount request={++registrationRequest} />);
});
