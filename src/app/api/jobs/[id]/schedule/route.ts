import { NextResponse } from "next/server";
import { getJobById } from "@/lib/db";
import { scheduleJobDripPosts } from "@/lib/engines/publisher";
import type { SocialPlatform } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = getJobById(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    platforms?: SocialPlatform[];
    startAt?: string;
    staggerHours?: number;
  };

  const platforms =
    body.platforms && body.platforms.length > 0
      ? body.platforms
      : job.targetPlatforms;
  const startAt = body.startAt || new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const staggerHours = Number(body.staggerHours ?? 4);

  const scheduled = scheduleJobDripPosts(job, platforms, startAt, staggerHours);
  return NextResponse.json({ ok: true, scheduled }, { status: 201 });
}
