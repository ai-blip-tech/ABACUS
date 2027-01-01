import { regionalYandex } from "@/lib/regional-yandex";
export const runtime = "nodejs";
type Context = { params: Promise<{ step: string }> };
export async function GET(request: Request, { params }: Context) {
  return regionalYandex(request, (await params).step);
}
export async function POST(request: Request, { params }: Context) {
  return regionalYandex(request, (await params).step);
}
