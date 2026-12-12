import ceramics from './saloni-da-vinci-ceramics.json';

export const saloniDaVinciCeramics = ceramics;
const ceramicsById = new Map(ceramics.map(sample => [sample.id, sample]));
export const defaultDaVinciArmrestLeather = '34766'; // Miura 281 Caramel preview

export function saloniDaVinciCeramic(id?: string) {
 return ceramicsById.get(id ?? '') ?? ceramics.find(sample => sample.label.startsWith('Sensi Lithos Ivory')) ?? ceramics[0];
}

// Left and right Ceramic / Patchwork articles, Saloni 2026-2, pp. 49–50.
const ceramicArmrestArticles = new Map([
 ['100000004404', {standard: '100000004404', patchwork: '100000004682'}],
 ['100000004682', {standard: '100000004404', patchwork: '100000004682'}],
 ['100000004405', {standard: '100000004405', patchwork: '100000004683'}],
 ['100000004683', {standard: '100000004405', patchwork: '100000004683'}],
]);

export function saloniDaVinciArmrest(article?: string) {
 return article ? ceramicArmrestArticles.get(article) : undefined;
}
