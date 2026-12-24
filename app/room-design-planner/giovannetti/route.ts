import {giovannettiProductType} from '@/lib/giovannetti-configurator';
import {GET as plannerView} from '../view/route';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const query = new URL(request.url);
  query.search = new URLSearchParams({
    giovannetti: '1',
    type: giovannettiProductType(query.searchParams.get('type')),
    model: query.searchParams.get('model') ?? '',
    lang: query.searchParams.get('lang') ?? '',
  }).toString();
  return plannerView(new Request(query, {headers: request.headers}));
}
