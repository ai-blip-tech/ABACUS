import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {caliaConfiguratorEnabled, isNorrConfiguratorHost} from '@/lib/calia-configurator';
import {caliaFirstPreviewGeometryUrl} from '@/lib/calia-preview-geometry.mjs';
import type {ProposalFactoryProfile} from '@/lib/proposal-brand';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  if (query.get('account') === '1') return roomAccountModule();
  const cabinet = query.get('cabinet');
  const calia = query.get('calia') === '1';
  const proposal = query.get('proposal') === '1' && cabinet === 'dresser';
  const filename = proposal ? 'cabinet-proposal.html'
    : calia && !cabinet ? 'calia-configurator.html' : 'planning-bridge.html';
  const host = request.headers.get('host');
  const roomDesignProposal = proposal && !isNorrConfiguratorHost(host);
  if (calia && !caliaConfiguratorEnabled(host)) {
    return new Response(null, {status:404});
  }
  try {
    const file = await readFile(join(process.cwd(), '.next', 'static', 'room-design-planner', filename));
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
    if (roomDesignProposal && caliaConfiguratorEnabled(host)) {
      const {caliaItaliaLogoSrc,caliaItaliaProfile} = await import('@/lib/calia-italia-profile');
      const factory:ProposalFactoryProfile = {
        name:caliaItaliaProfile.displayName??'Calia Italia',
        logo:caliaItaliaLogoSrc,
        origin:caliaItaliaProfile.origin,
        intro:caliaItaliaProfile.intro,
        hero:caliaItaliaProfile.hero,
      };
      const profile=JSON.stringify(factory).replaceAll('<','\\u003c');
      content = String(content).replace('</body>',()=>`<script type="application/json" id="proposal-factory-profile">${profile}</script></body>`);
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
    const html = await readFile(join(process.cwd(), '.next', 'static', 'room-design-planner', 'furniture-room-account.html'), 'utf8');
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
