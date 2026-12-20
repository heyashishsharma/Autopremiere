import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  deleteJob,
  getJobById,
  getJobLogs,
  listPublishingRecords,
  updateJob,
} from "@/lib/db";
import { getStorageRoot } from "@/lib/storage";
import { reRenderWithOverrides } from "@/lib/worker/pipeline";
import type { TimelineOverrides } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = getJobById(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  const logs = getJobLogs(id);
  const publishingRecords = listPublishingRecords(50).filter(
    (r) => r.jobId === id
  );
  return NextResponse.json({ job, logs, publishingRecords });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = getJobById(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    overrides?: TimelineOverrides;
    rerender?: boolean;
  };

  if (body.rerender) {
    void reRenderWithOverrides(id, body.overrides ?? {});
    return NextResponse.json({
      ok: true,
      message: "Re-render queued with overrides",
      job: getJobById(id),
    });
  }

  const updated = updateJob(id, {
    overrides: { ...job.overrides, ...(body.overrides ?? {}) },
  });
  return NextResponse.json({ ok: true, job: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const removed = deleteJob(id);
  if (!removed) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  const root = getStorageRoot();
  for (const dir of [
    path.join(root, "jobs", id),
    path.join(root, "renders", id),
  ]) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  return NextResponse.json({ ok: true });
}
