import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('Specify the parquet asset directory');

const model = 'WoodFloor042';
const preview = join(root, 'preview');
await mkdir(preview, { recursive: true });
await sharp(join(root, 'PBR', model, `${model}_4K-JPG_Color.jpg`))
  .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
  .jpeg({ quality: 88, progressive: true })
  .toFile(join(preview, `${model}.jpg`));
console.log('PARQUET_WEB_PREVIEWS=1');
