import {mkdir, readFile, symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {caliaConfiguratorEnabled, isNorrConfiguratorHost} from '@/lib/calia-configurator';
import {giovannettiConfiguratorEnabled, readGiovannettiCatalog} from '@/lib/giovannetti-configurator';
import {readVankovCatalog, vankovConfiguratorEnabled} from '@/lib/vankov-configurator';
import {vankovFurnitureFactory} from '@/lib/planning-plan/furniture-configurator-factories';
import {saloniConfiguratorEnabled} from '@/lib/saloni-configurator';
import {caliaFirstPreviewGeometryUrl} from '@/lib/calia-preview-geometry.mjs';
import type {ProposalFactoryProfile} from '@/lib/proposal-brand';

export const dynamic = 'force-dynamic';

async function plannerPage(filename: string) {
  const staticDir = join(process.cwd(), '.next', 'static', 'room-design-planner');
  if (process.env.NODE_ENV === 'development') {
    // next dev recreates .next/dev, while Vite keeps the editor bundle in .next/static.
    const devStatic = join(process.cwd(), '.next', 'dev', 'static');
    await mkdir(devStatic, {recursive: true});
    try {
      await symlink(staticDir, join(devStatic, 'room-design-planner'), 'dir');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  return readFile(join(staticDir, filename));
}

const saloniProposalCopy = {
  en: {
    origin: ['Türkiye · Since 2000'],
    intro: 'Saloni began making upholstered furniture in İnegöl. Today the factory produces modular sofas, armchairs and furniture for dining rooms and bedrooms. Its collections start with practical choices about how pieces fit together, how upholstery combines and how each piece is used at home.',
  },
  it: {
    origin: ['Turchia · Dal 2000'],
    intro: 'Saloni ha iniziato a produrre mobili imbottiti a İnegöl. Oggi la fabbrica realizza divani modulari, poltrone e mobili per sale da pranzo e camere da letto. Le sue collezioni partono da scelte pratiche su come accostare i moduli, abbinare i rivestimenti e usare i mobili in casa.',
  },
};

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  if (query.get('account') === '1') return roomAccountModule();
  const cabinet = query.get('cabinet');
  const calia = query.get('calia') === '1';
  const saloni = query.get('saloni') === '1' && !cabinet;
  const host = request.headers.get('host');
  const vankov = query.get('vankov') === '1' && !cabinet && !saloni;
  const giovannetti = query.get('giovannetti') === '1';
  const giovannettiAvailable = giovannettiConfiguratorEnabled(host);
  if (giovannetti && (!giovannettiAvailable || cabinet || calia || saloni || vankov)) return new Response(null,{status:404});
  const vankovAvailable = vankovConfiguratorEnabled(host);
  const vankovCatalog = vankovAvailable ? await readVankovCatalog() : undefined;
  if (vankov && !vankovCatalog) return new Response(null, {status: 404});
  const saloniAvailable = saloniConfiguratorEnabled();
  if (saloni && !saloniAvailable) return new Response(null, {status:404});
  const proposal = query.get('proposal') === '1' && cabinet === 'dresser';
  const filename = proposal ? 'cabinet-proposal.html'
    : saloni || vankov || giovannetti ? 'saloni-configurator.html' : calia && !cabinet ? 'calia-configurator.html' : 'planning-bridge.html';
  const norr = isNorrConfiguratorHost(host);
  const roomDesignProposal = proposal && !norr;
  const saloniProposal = proposal && query.get('factory') === 'saloni';
  if (saloniProposal && !saloniAvailable) return new Response(null, {status:404});
  if (calia && !caliaConfiguratorEnabled(host)) {
    return new Response(null, {status:404});
  }
  try {
    const file = await plannerPage(filename);
    let content: string | Uint8Array<ArrayBuffer> = new Uint8Array(file);
    const progressiveCalia = process.env.ROOM_DESIGN_CALIA_PROGRESSIVE_3D === '1'
      || (process.env.NODE_ENV !== 'production' && process.env.ROOM_DESIGN_CALIA_3D_PREVIEW === '1');
    if (filename === 'calia-configurator.html' && progressiveCalia) {
      const model = query.get('model');
      const previewUrl = model && query.get('type') !== 'armchair' && caliaFirstPreviewGeometryUrl(model);
      content = file.toString('utf8').replace('<html ', '<html data-calia-preview3d="1" ');
      if (previewUrl) {
        const draftKey = JSON.stringify('roomdesign:calia:sofa:' + model).replaceAll('<', '\\u003c');
        const url = JSON.stringify(previewUrl);
        // A saved sofa may use another width. The component requests that asset when restoring the draft.
        content = content.replace('</head>', `<script>try{if(!localStorage.getItem(${draftKey})){const hint=document.createElement('link');hint.rel='preload';hint.as='fetch';hint.crossOrigin='anonymous';hint.fetchPriority='high';hint.href=${url};document.head.append(hint)}}catch{}</script></head>`);
      }
    }
    if (roomDesignProposal) content = file.toString('utf8').replace('<html ', '<html data-proposal-template="room-design" ');
    if (roomDesignProposal && (saloniProposal || caliaConfiguratorEnabled(host))) {
      const {logo, info} = saloniProposal
        ? await import('@/lib/saloni-brand').then(({saloniLogo, saloniProfile})=>({logo:saloniLogo, info:saloniProfile}))
        : await import('@/lib/calia-italia-profile').then(({caliaItaliaLogoSrc, caliaItaliaProfile})=>({logo:caliaItaliaLogoSrc, info:caliaItaliaProfile}));
      const language = query.get('lang');
      const localized = saloniProposal && (language === 'en' || language === 'it') ? saloniProposalCopy[language] : undefined;
      const factory:ProposalFactoryProfile = {
        name:info.displayName??(saloniProposal?'Saloni':'Calia Italia'),
        logo,
        origin:localized?.origin??info.origin,
        intro:localized?.intro??info.intro,
        hero:info.hero,
      };
      const profile=JSON.stringify(factory).replaceAll('<','\\u003c');
      content = String(content).replace('</body>',()=>`<script type="application/json" id="proposal-factory-profile">${profile}</script></body>`);
    }
    if (saloni && norr) {
      content = file.toString('utf8').replace('<title>Конфигуратор мебели Saloni', '<title>Конфигуратор мебели MEGA');
    }
    if (saloniAvailable && !proposal) {
      content = (typeof content === 'string' ? content : file.toString('utf8'))
        .replace('<html ', `<html data-saloni-configurator="1" data-saloni-brand="${norr ? 'mega' : 'saloni'}" `);
    }
    if (giovannettiAvailable && !proposal) {
      content = (typeof content === 'string' ? content : file.toString('utf8')).replace('<html ', '<html data-giovannetti-configurator="1" ');
      if (giovannetti) {
        const json = (await readGiovannettiCatalog()).replaceAll('<', '\\u003c');
        content = content.replace('<title>Конфигуратор мебели Saloni','<title>Конфигуратор мебели Giovannetti')
          .replace('</body>', () => `<script type="application/json" id="giovannetti-catalog">${json}</script></body>`);
      }
    }
    if (vankovCatalog && !proposal) {
      content = (typeof content === 'string' ? content : file.toString('utf8'))
        .replace('<html ', '<html data-vankov-configurator="1" ');
      if (vankov) {
        const json = vankovCatalog.replaceAll('<', '\\u003c');
        content = content.replace('<title>Конфигуратор мебели Saloni', `<title>Конфигуратор мебели ${vankovFurnitureFactory.label}`)
          .replace('</body>', () => `<script type="application/json" id="vankov-catalog">${json}</script></body>`);
      }
    }
    return new Response(content, {headers: {
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'Content-Security-Policy':"frame-ancestors 'self'",
    }});
  } catch {
    return new Response('Room Design Planner временно недоступен', {
      status:503, headers:{'Cache-Control':'no-store'},
    });
  }
}

async function roomAccountModule() {
  const headers = { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' };
  try {
    const html = (await plannerPage('furniture-room-account.html')).toString('utf8');
    const script = html.match(/src="(\/_next\/static\/room-design-planner\/assets\/furniture-room-account-[\w-]+\.js)"/)?.[1];
    if (!script) return new Response(null, { status: 503, headers });
    const styles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="(\/_next\/static\/room-design-planner\/assets\/[\w-]+\.css)"/g)].map((match) => match[1]);
    const content = `import ${JSON.stringify(script)};
for (const href of ${JSON.stringify(styles)}) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}`;
    return new Response(content, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
