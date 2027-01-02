import {readCompleteStageMedia} from '@/lib/read-complete-stage-media';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {giovannettiAssetDirectory, giovannettiConfiguratorEnabled} from '@/lib/giovannetti-configurator';

import {giovannettiAssetFromS3, giovannettiS3Enabled} from '@/lib/giovannetti-s3';

async function asset(request: Request, {params}: {params: Promise<{kind: string; filename: string}>}) {
  if (!giovannettiConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status: 404});
  const {kind, filename} = await params;
  const model = kind === 'models' && /^[a-z0-9-]+\.glb$/.test(filename);
  const image = (kind === 'swatches' || kind === 'modules' || kind === 'previews') && /^[a-z0-9-]+\.webp$/.test(filename);
  if (!model && !image) return new Response(null, {status: 404});

  const method = request.method === 'HEAD' ? 'HEAD' : 'GET';
  const contentType = model ? 'model/gltf-binary' : 'image/webp';
  const staged = await readCompleteStageMedia(`giovannetti-configurator/${kind}/${filename}`, contentType, 'public, max-age=3600', method === 'HEAD');
  if (staged) return staged;
  if (giovannettiS3Enabled()) {
    try {
      return await giovannettiAssetFromS3(`giovannetti-configurator/${kind}/${filename}`, contentType, method);
    } catch {
      console.warn("[giovannetti-s3] configurator asset fallback");
    }
  }
  const file = join(giovannettiAssetDirectory(), kind, filename);
  const info = await stat(file).catch(() => undefined);
  if (!info?.isFile()) return new Response(null, {status: 404});
  return new Response(method === 'HEAD' ? null : Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, {
    headers: {'Content-Type': contentType,
      'Content-Length': String(info.size), 'Cache-Control': 'public, max-age=3600', 'Vary': 'Host'},
  });
}

export const GET = asset;
export const HEAD = asset;
