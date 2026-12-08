import { caliaConfiguratorEnabled } from '@/lib/calia-configurator';
import { loadCaliaItaliaSelection } from '@/lib/calia-italia-source';
import { caliaArmchairPreviewPrice, publishedCaliaRetailPrice } from '@/lib/calia-armchair-preview-pricing';
import { caliaModularSofaPreviewQuote, caliaFactorySofaPreviewPrice, caliaSofaPreviewPrice } from '@/lib/calia-sofa-preview-pricing';
import { caliaFactorySofa } from '@/lib/calia-factory-sofas';
import { modularSofaDefinition } from '@/lib/calia-modular-sofas';

async function quoteResponse(quote:Promise<{price:number|null;priceInCents:number|null}>) {
  try {
    return Response.json(await quote);
  } catch {
    return Response.json({error:'Цена временно недоступна'},{status:503});
  }
}

export async function GET(request: Request, {params}: {params: Promise<{model: string}>}) {
  if (!caliaConfiguratorEnabled(request.headers.get('host'))) return new Response(null, {status:404});
  const {model} = await params;
  const query = new URL(request.url).searchParams;
  if ((model==='taylor' || model==='elisir') && query.has('configuration')) {
    return quoteResponse(caliaSofaPreviewPrice(model,query));
  }
  const modularSofa=modularSofaDefinition(model);
  if (modularSofa&&query.has('modules')) {
    try {
      return Response.json(await caliaModularSofaPreviewQuote(modularSofa,query),{headers:{'Cache-Control':'no-store'}});
    } catch {
      return Response.json({error:'Цена временно недоступна'},{status:503});
    }
  }
  if (query.has('configuration')&&caliaFactorySofa(model)) return quoteResponse(caliaFactorySofaPreviewPrice(model,query));
  if (query.has('configuration')) return quoteResponse(caliaArmchairPreviewPrice(model,query));
  const variant = query.get('variant');
  if (model==='puella' && variant) {
    const match = /^(f2299|f2300)-(100|143)-([a-z0-9]+)$/.exec(variant);
    if (match) return quoteResponse(caliaArmchairPreviewPrice(model,new URLSearchParams({
      configuration:`${match[1].toUpperCase()}-${match[2]}`,category:match[3],
    })));
  }
  if (!['taylor','elisir','puella'].includes(model) || !variant) return new Response(null, {status:404});
  const selection = await loadCaliaItaliaSelection(model, variant);
  if (!selection) return new Response(null, {status:404});
  if (selection.product.price > 0 || selection.priceInCents !== null) {
    return Response.json({price:selection.product.price || null,priceInCents:selection.priceInCents});
  }

  return quoteResponse(publishedCaliaRetailPrice(selection,variant).then(price=>({price,priceInCents:null})));
}
