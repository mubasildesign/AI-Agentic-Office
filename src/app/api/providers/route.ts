import { hostProviders } from "@/lib/complete";

export function GET() {
  return Response.json({ providers: hostProviders() });
}
