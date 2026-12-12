import {GET as plannerView} from '../view/route';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const url = new URL(request.url);
  url.searchParams.delete('cabinet');
  url.searchParams.delete('account');
  url.searchParams.delete('proposal');
  url.searchParams.delete('calia');
  url.searchParams.set('saloni', '1');
  return plannerView(new Request(url, {headers: request.headers}));
}
