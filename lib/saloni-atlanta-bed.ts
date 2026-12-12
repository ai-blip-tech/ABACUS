export const saloniAtlantaBedId = 'atlanta-bedstead';
export const saloniAtlantaBlackBedId = 'atlanta-black-bedstead';

export const atlantaBedSizes = [
  {width: 120, length: 200, base: ['100000054036']},
  {width: 140, length: 200, base: ['100000060362']},
  {width: 153, length: 203, base: ['100000034212']},
  {width: 160, length: 200, base: ['100000034210'], riser: ['100000034217']},
  {width: 180, length: 200, base: ['100000034211'], riser: ['100000034218']},
  {width: 193, length: 203, base: ['100000034213'], riser: ['100000056855']},
  {width: 200, length: 200, base: ['100000045741'], riser: ['100000056682']},
] as const;

export const atlantaBlackBedSizes = [
  {width: 160, length: 200, base: ['100000042177'], riser: ['100000042250']},
  {width: 180, length: 200, base: ['100000042245'], riser: ['100000042257']},
  {width: 200, length: 200, base: ['100000054762']},
] as const;

export const atlantaSideOffers = {
  65: {panel: ['100000034215'], riser: ['100000034219']},
  90: {panel: ['100000034216'], riser: ['100000034220']},
} as const;

export const atlantaBlackSideOffers = {
  65: {panel: ['100000042248'], riser: ['100000042258']},
  90: {panel: ['100000042249'], riser: ['100000042261']},
} as const;

function quoteArticles(sizes: readonly (typeof atlantaBedSizes[number] | typeof atlantaBlackBedSizes[number])[],
  sides: typeof atlantaSideOffers | typeof atlantaBlackSideOffers) {
  return new Map(
    [...sizes.flatMap(size => [size.base, ...('riser' in size ? [size.riser] : [])]),
      ...Object.values(sides).flatMap(({panel, riser}) => [panel, riser]),
    ].map(([article]) => [String(article), true] as const),
  );
}

export const atlantaBedQuoteArticles = quoteArticles(atlantaBedSizes, atlantaSideOffers);
export const atlantaBlackBedQuoteArticles = quoteArticles(atlantaBlackBedSizes, atlantaBlackSideOffers);
