import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {giovannettiAssetDirectory, giovannettiConfiguratorEnabled} from '@/lib/giovannetti-configurator';

export async function GET(request: Request, {params}: {params: Promise<{kind: string; filename: string}>}) {
  if (!giovannettiConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status: 404});
  const {kind, filename} = await params;
  const model = kind === 'models' && /^[a-z0-9-]+\.glb$/.test(filename);
  const image = (kind === 'swatches' || kind === 'modules' || kind === 'previews') && /^[a-z0-9-]+\.webp$/.test(filename);
  if (!model && !image) return new Response(null, {status: 404});

  const file = join(giovannettiAssetDirectory(), kind, filename);
  const info = await stat(file).catch(() => undefined);
  if (!info?.isFile()) return new Response(null, {status: 404});
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, {
    headers: {'Content-Type': model ? 'model/gltf-binary' : 'image/webp',
      'Content-Length': String(info.size), 'Cache-Control': 'public, max-age=3600', 'Vary': 'Host'},
  });
}
