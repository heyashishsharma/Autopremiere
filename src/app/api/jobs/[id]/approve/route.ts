import { NextResponse } from "next/server";
import { getJobById } from "@/lib/db";
import { publishJobInternal } from "@/lib/worker/pipeline";
import type { PublishMode, SocialPlatform } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = getJobById(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  let body: { platforms?: SocialPlatform[]; mode?: PublishMode } = {};
  try {
    body = (await req.json()) as {
      platforms?: SocialPlatform[];
      mode?: PublishMode;
    };
  } catch {
    // optional body
  }

  try {
    await publishJobInternal(id, body.platforms, body.mode);
    return NextResponse.json({ ok: true, job: getJobById(id) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Publishing failed" },
      { status: 500 }
    );
  }
}
