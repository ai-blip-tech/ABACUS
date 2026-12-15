import type {Texture} from 'three';

export type TabletopSize = {widthMm: number; depthMm: number};
export type SlabMap = {texture: Texture; widthMm: number; heightMm: number};

export function fitSlabMap({texture, widthMm, heightMm}: SlabMap, size: TabletopSize) {
 const u = Math.min(1, size.depthMm / heightMm);
 const v = Math.min(1, size.widthMm / widthMm);
 texture.repeat.set(u, v);
 texture.offset.set((1 - u) / 2, (1 - v) / 2);
}
