import { CanvasTexture, MeshStandardMaterial, type Texture } from 'three';
import { defaultVisitor, type VisitorAppearance } from '../lib/planning-plan/visitor-appearance';

function channels(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

// The skin, shirt and denim share an atlas. Keep the original detail and alpha
// while changing only the texels belonging to a garment or to the hair.
export function visitorMaterial(source: MeshStandardMaterial, garments: Texture, scalp: Texture) {
  const material = source.clone();
  const original = source.map!;
  const canvas = document.createElement('canvas');
  canvas.width = original.image.width;
  canvas.height = original.image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const width = canvas.width, height = canvas.height;
  const body = source.name === 'f001_body';
  const head = source.name === 'f001_head';
  let mask: Uint8ClampedArray | undefined;
  if (body || head) {
    ctx.drawImage((body ? garments : scalp).image, 0, 0, width, height);
    mask = ctx.getImageData(0, 0, width, height).data;
    ctx.clearRect(0, 0, width, height);
  }
  ctx.drawImage(original.image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const dyed = ctx.createImageData(width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = original.colorSpace;
  texture.flipY = original.flipY;
  texture.wrapS = original.wrapS;
  texture.wrapT = original.wrapT;
  texture.anisotropy = original.anisotropy;
  let previous = '';
  function update(value: VisitorAppearance) {
    const key = body ? value.shirt + value.jeans : value.hair;
    if (key === previous) return;
    previous = key;
    if (body ? value.shirt === defaultVisitor.shirt && value.jeans === defaultVisitor.jeans : value.hair === defaultVisitor.hair) {
      material.map = original;
      material.needsUpdate = true;
      return;
    }
    const gains = (part: 'shirt' | 'jeans' | 'hair') => {
      const target = channels(value[part]), reference = channels(defaultVisitor[part]);
      return target.map((c,i) => c / reference[i]);
    };
    const shirt = gains('shirt'), jeans = gains('jeans'), hair = gains('hair');
    dyed.data.set(pixels.data);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const zone = mask?.[i] ?? 255;
      if (!zone || !pixels.data[i+3]) continue;
      const pixel = i / 4;
      if (!body && !head && pixel / width > height * .87 && pixel % width > width * .73) continue;
      const tint = body ? (zone > 192 ? shirt : jeans) : hair;
      const weight = head ? zone / 255 : 1;
      for (let c = 0; c < 3; c++)
        dyed.data[i+c] = pixels.data[i+c] * (1 + (tint[c]-1)*weight);
    }
    ctx.putImageData(dyed, 0, 0);
    material.map = texture;
    texture.needsUpdate = true;
    material.needsUpdate = true;
  }
  return { material, update, dispose() { texture.dispose(); material.dispose(); } };
}
