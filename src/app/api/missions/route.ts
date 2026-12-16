import { runDemoMission } from "@/lib/demo-run";
import type { KeySet } from "@/lib/complete";
import type { CompanySpec, MissionSpec } from "@/lib/studio-types";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { company?: CompanySpec; mission?: MissionSpec; keys?: KeySet } | null;
  if (!body?.company || !body.mission) return Response.json({ error: "Company and mission are required" }, { status: 400 });
  const events = await runDemoMission(body.company, body.mission, body.keys ?? {});
  return Response.json({ events });
}
