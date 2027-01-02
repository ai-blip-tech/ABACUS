import {readCompleteStageMedia} from '@/lib/read-complete-stage-media';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {vankovAssetDirectory, vankovConfiguratorEnabled} from '@/lib/vankov-configurator';

export async function GET(request: Request, {params}: {params: Promise<{kind: string; filename: string}>}) {
  if (!vankovConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status: 404});
  const {kind, filename} = await params;
  const model = kind === 'models' && /^[a-z0-9-]+\.glb$/.test(filename);
  const image = (kind === 'swatches' || kind === 'modules' || kind === 'previews') && /^[a-z0-9-]+\.webp$/.test(filename);
  const beech = kind === 'swatches' && filename === 'chair-beech.jpg';
  if (!model && !image && !beech) return new Response(null, {status: 404});

  const staged = await readCompleteStageMedia(`vankov-configurator/${kind}/${filename}`, model ? 'model/gltf-binary' : beech ? 'image/jpeg' : 'image/webp', 'public, max-age=3600');
  if (staged) {
    staged.headers.set('Vary', 'Host');
    return staged;
  }
  const file = join(vankovAssetDirectory(), kind, filename);
  const info = await stat(file).catch(() => undefined);
  if (!info?.isFile()) return new Response(null, {status: 404});
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, {
    headers: {'Content-Type': model ? 'model/gltf-binary' : beech ? 'image/jpeg' : 'image/webp',
      'Content-Length': String(info.size), 'Cache-Control': 'public, max-age=3600', 'Vary': 'Host'},
  });
}
