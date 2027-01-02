import {readCompleteStageMedia} from '@/lib/read-complete-stage-media';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { requireTenantUser } from '@/lib/auth';
import { ambientParquetPreview, hasAmbientParquetPreview } from '@/lib/floor-2/ambient-parquet';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ id: string; map: string }> }) {
  if (!await requireTenantUser(request)) return new Response('Требуется вход', { status: 401 });

  const { id, map } = await params;
  if (!hasAmbientParquetPreview(id, map)) return new Response(null, { status: 404 });

  const staged = await readCompleteStageMedia(`floor-coverings/${ambientParquetPreview}`, 'image/jpeg', 'private, max-age=86400');
  if (staged) return staged;

  const root = process.env.ROOM_DESIGN_PARQUET_DIR
    || join(process.env.ROOM_DESIGN_DATA_DIR || join(process.cwd(), 'data'), 'ambient-parquet');
  try {
    const bytes = await readFile(join(root, ambientParquetPreview));
    return new Response(bytes, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Файл текстуры отсутствует в хранилище', { status: 404 });
  }
}
