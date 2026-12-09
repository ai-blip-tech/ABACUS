import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readFurnitureLanguage } from '../public/in-my-room/furniture-locale.mjs';
import { translateFurnitureText } from '../public/in-my-room/furniture-text.mjs';
import { FurnitureAccount } from './furniture-account';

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

  return <FurnitureAccount t={(text) => translateFurnitureText(text, language)} registrationRequest={request} />;
}

root?.render(<RoomAccount request={registrationRequest} />);

window.addEventListener('room-design:room-registration', (event) => {
  if (!root) return;
  event.preventDefault();
  root.render(<RoomAccount request={++registrationRequest} />);
});
