import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createJob,
  getAutoPilotState,
  getDashboardStats,
  getRecentLogs,
  listJobs,
} from "@/lib/db";
import { ensureWorkerStarted, processVideoJob } from "@/lib/worker/pipeline";

const CreateJobSchema = z.object({
  topic: z.string().min(3).max(400),
  sourceType: z.enum(["manual", "rss", "autopilot"]).default("manual"),
  sourceUrl: z.string().optional().nullable(),
  autopilot: z.boolean().default(false),
  approvalRequired: z.boolean().default(true),
  format: z.enum(["9:16", "16:9", "both"]).default("9:16"),
  language: z.enum(["en", "hi"]).default("en"),
  targetDurationSec: z.number().int().min(10).max(60).default(30),
  targetPlatforms: z
    .array(z.enum(["youtube", "tiktok", "instagram"]))
    .min(1)
    .default(["youtube", "tiktok", "instagram"]),
  quality: z.enum(["draft", "standard", "high"]).default("standard"),
  musicMood: z.enum(["energetic", "ambient", "lofi", "none"]).default("energetic"),
  colorGrade: z
    .enum(["cinematic_warm", "neutral_punch", "cyber_neon", "noir_contrast", "none"])
    .default("cinematic_warm"),
});

export async function GET() {
  ensureWorkerStarted();
  return NextResponse.json({
    jobs: listJobs(50),
    stats: getDashboardStats(),
    recentLogs: getRecentLogs(80),
    autopilot: getAutoPilotState(),
  });
}

export async function POST(req: Request) {
  ensureWorkerStarted();
  try {
    const body = await req.json();
    const parsed = CreateJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const id = `job_${crypto.randomUUID().slice(0, 10)}`;
    const job = createJob({
      id,
      ...parsed.data,
      approvalRequired: parsed.data.autopilot ? false : parsed.data.approvalRequired,
    });

    void processVideoJob(job.id);

    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create job" },
      { status: 500 }
    );
  }
}
