import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {caliaConfiguratorEnabled} from '@/lib/calia-configurator';
import type {ProposalFactoryProfile} from '@/lib/proposal-brand';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const cabinet = query.get('cabinet');
  const calia = query.get('calia') === '1';
  const proposal = query.get('proposal') === '1' && cabinet === 'dresser';
  const filename = proposal ? 'cabinet-proposal.html'
    : calia && !cabinet ? 'calia-configurator.html' : 'planning-bridge.html';
  const caliaProposal = filename === 'cabinet-proposal.html' && query.get('template') === 'room-design';
  if ((calia || caliaProposal) && !caliaConfiguratorEnabled(request.headers.get('host'))) {
    return new Response(null, {status:404});
  }
  try {
    const file = await readFile(join(process.cwd(), '.next', 'static', 'room-design-planner', filename));
    let content: string | Uint8Array<ArrayBuffer> = new Uint8Array(file);
    if (caliaProposal) {
      const {caliaItaliaLogoSrc,caliaItaliaProfile} = await import('@/lib/calia-italia-profile');
      const factory:ProposalFactoryProfile = {
        name:caliaItaliaProfile.displayName??'Calia Italia',
        logo:caliaItaliaLogoSrc,
        origin:caliaItaliaProfile.origin,
        intro:caliaItaliaProfile.intro,
        hero:caliaItaliaProfile.hero,
      };
      const profile=JSON.stringify(factory).replaceAll('<','\\u003c');
      content = file.toString('utf8').replace('</body>',()=>`<script type="application/json" id="proposal-factory-profile">${profile}</script></body>`);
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
