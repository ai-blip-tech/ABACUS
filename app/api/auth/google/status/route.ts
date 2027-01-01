import { regionalAuthApplies } from "@/lib/regional-cutover";
import { googleOAuthConfig } from "@/lib/server-config";

export async function GET(request: Request) {
  return Response.json({ enabled: !regionalAuthApplies(request) && googleOAuthConfig().enabled });
}
