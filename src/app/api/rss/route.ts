import { NextResponse } from "next/server";
import { getAutoPilotState } from "@/lib/db";
import { fetchTrendingTopics } from "@/lib/engines/rss";

export async function GET() {
  const state = getAutoPilotState();
  const topics = await fetchTrendingTopics(state.rssFeeds);
  return NextResponse.json({ topics, feeds: state.rssFeeds });
}
