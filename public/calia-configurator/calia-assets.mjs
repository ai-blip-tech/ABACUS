export const CALIA_PRODUCTS = {
  taylor: { label: 'Taylor', kind: 'sofa', variants: ['straight','corner'], baseMaterials: ['mat1'], specifications: 'taylor-technical.pdf' },
  elisir: { label: 'Elisir', kind: 'sofa', variants: ['elisir-sofa','elisir-corner'], baseMaterials: ['mat2'] },
  puella: { label: 'Puella', kind: 'armchair', variants: ['puella-armchair','puella-swivel'], baseMaterials: ['mat1'] },
};
export const CALIA_VARIANTS = {
  straight: { product: 'taylor', label: 'Прямой диван', file: 'scene.3ds', widths: [181, 183, 186, 192, 196, 199, 216, 219], defaultWidth: 219, depth: 97, height: 93 },
  corner: { product: 'taylor', label: 'Угловой диван', file: 'corner-scene.3ds', widths: [271, 274, 291, 292], defaultWidth: 291, depth: 229, height: 93, rightModuleWidth: 110 },
  'elisir-sofa': { product: 'elisir', label: 'Прямой диван', file: 'elisir-sofa.3ds', widths: [190, 210, 230], defaultWidth: 230, depth: 107, height: 96 },
  'elisir-corner': { product: 'elisir', label: 'Угловой диван', file: 'elisir-corner.3ds', widths: [290, 310], defaultWidth: 310, depth: 167, height: 96, rightModuleWidth: 105 },
  'puella-armchair': { product: 'puella', label: 'На ножках', file: 'puella-armchair.3ds', widths: [84], defaultWidth: 84, depth: 94, height: 90 },
  'puella-swivel': { product: 'puella', label: 'Поворотное', file: 'puella-swivel.3ds', widths: [84], defaultWidth: 84, depth: 94, height: 90 },
};
export const CALIA_FABRICS = [
  { id: 'beige', label: 'Бежевый', code: 'Aston 7104', file: 'aston-beige.jpg' },
  { id: 'blue', label: 'Синий', code: 'Aston 737', file: 'aston-blue.jpg' },
  { id: 'green', label: 'Зелёный', code: 'Aston 758', file: 'aston-green.jpg' },
  { id: 'cognac-leather', label: 'Коньячный', code: 'Nature S 4010', file: 'nature-s-4010-cognac.jpg', kind: 'leather' },
];
