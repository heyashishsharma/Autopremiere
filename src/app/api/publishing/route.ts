import { NextResponse } from "next/server";
import {
  listPublishingRecords,
  listScheduledPosts,
  updateScheduledPostStatus,
} from "@/lib/db";
import { dispatchDueScheduledPosts } from "@/lib/engines/publisher";

export async function GET() {
  return NextResponse.json({
    records: listPublishingRecords(100),
    scheduledPosts: listScheduledPosts(),
  });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    action?: "dispatch_due" | "cancel";
    scheduleId?: string;
  };

  if (body.action === "cancel" && body.scheduleId) {
    updateScheduledPostStatus(body.scheduleId, "cancelled");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "dispatch_due") {
    const count = await dispatchDueScheduledPosts();
    return NextResponse.json({ ok: true, dispatched: count });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
