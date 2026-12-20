import { NextResponse } from "next/server";
import { runEngineDiagnostics } from "@/lib/binaries";
import { getEnvEntriesForUI, saveEnvUpdates } from "@/lib/env";

export async function GET() {
  const entries = getEnvEntriesForUI();
  const diagnostics = await runEngineDiagnostics();
  return NextResponse.json({ entries, diagnostics });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { updates?: Record<string, string> };
    const entries = saveEnvUpdates(body.updates ?? {});
    const diagnostics = await runEngineDiagnostics();
    return NextResponse.json({ ok: true, entries, diagnostics });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
