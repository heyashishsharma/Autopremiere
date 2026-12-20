import { NextResponse } from "next/server";
import { getAutoPilotState, updateAutoPilotState } from "@/lib/db";
import { fetchTrendingTopics } from "@/lib/engines/rss";
import {
  ensureWorkerStarted,
  triggerAutoPilotCycle,
} from "@/lib/worker/pipeline";
import type { AutoPilotState } from "@/lib/types";

export async function GET() {
  ensureWorkerStarted();
  const state = getAutoPilotState();
  const topics = await fetchTrendingTopics(state.rssFeeds);
  return NextResponse.json({ autopilot: state, trendingTopics: topics });
}

export async function POST(req: Request) {
  ensureWorkerStarted();
  const body = (await req.json()) as Partial<AutoPilotState> & {
    action?: "run_now" | "update";
  };

  if (body.action === "run_now") {
    const jobId = await triggerAutoPilotCycle();
    return NextResponse.json({
      ok: true,
      jobId,
      autopilot: getAutoPilotState(),
    });
  }

  const current = getAutoPilotState();
  const patch: Partial<AutoPilotState> = {};

  if (typeof body.enabled === "boolean") {
    patch.enabled = body.enabled;
    if (body.enabled) {
      const interval = body.intervalMinutes ?? current.intervalMinutes;
      patch.nextRunAt = new Date(Date.now() + interval * 60 * 1000).toISOString();
    } else {
      patch.nextRunAt = null;
    }
  }
  if (typeof body.intervalMinutes === "number" && body.intervalMinutes >= 1) {
    patch.intervalMinutes = body.intervalMinutes;
  }
  if (Array.isArray(body.rssFeeds)) {
    patch.rssFeeds = body.rssFeeds;
  }
  if (Array.isArray(body.defaultPlatforms)) {
    patch.defaultPlatforms = body.defaultPlatforms;
  }
  if (body.defaultFormat) patch.defaultFormat = body.defaultFormat;
  if (body.defaultLanguage) patch.defaultLanguage = body.defaultLanguage;
  if (typeof body.defaultDurationSec === "number") {
    patch.defaultDurationSec = Math.min(
      60,
      Math.max(10, Math.round(body.defaultDurationSec))
    );
  }
  if (body.defaultColorGrade) patch.defaultColorGrade = body.defaultColorGrade;
  if (body.defaultMusicMood) patch.defaultMusicMood = body.defaultMusicMood;

  const updated = updateAutoPilotState(patch);
  return NextResponse.json({ ok: true, autopilot: updated });
}
