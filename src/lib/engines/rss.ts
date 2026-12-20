import type { RssTopicItem } from "../types";

const CURATED_TREND_FALLBACK: RssTopicItem[] = [
  {
    title: "Autonomous AI Video Pipelines Cut Production Time by 90%",
    link: "https://autopremiere.local/trends/autonomous-video",
    summary:
      "Programmatic HTML and React video engines combine headless rendering with automated silence removal and multi-platform distribution.",
    source: "Autopremiere Trend Desk",
    pubDate: new Date().toISOString(),
  },
  {
    title: "Why Short-Form Retention Hinges on the First 3 Seconds",
    link: "https://autopremiere.local/trends/three-second-hook",
    summary:
      "Dynamic word-by-word captions, crisp hook overlays, and loudness-normalized audio ducking drive massive lift in Shorts and Reels watch time.",
    source: "Creator Telemetry",
    pubDate: new Date().toISOString(),
  },
  {
    title: "Local-First Media Workflows with FFmpeg and Headless Chrome",
    link: "https://autopremiere.local/trends/local-first-media",
    summary:
      "Modern creator infrastructure orchestrates script generation, voice synthesis, and deterministic MP4 rendering directly on developer hardware.",
    source: "Engineering Digest",
    pubDate: new Date().toISOString(),
  },
  {
    title: "Zero-Touch Social Publishing: Scheduling Drip Campaigns Across Reels",
    link: "https://autopremiere.local/trends/zero-touch-publishing",
    summary:
      "Unified broker pipelines automatically extract key thumbnails, cluster hashtags, and route vertical 9:16 cuts across YouTube, TikTok, and Instagram.",
    source: "Growth Lab",
    pubDate: new Date().toISOString(),
  },
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(re);
  return match ? decodeXmlEntities(match[1]) : "";
}

function parseFeedXml(xml: string, sourceUrl: string): RssTopicItem[] {
  const items: RssTopicItem[] = [];
  const itemMatches = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];

  for (const rawItem of itemMatches.slice(0, 8)) {
    const title = extractTag(rawItem, "title");
    let link = extractTag(rawItem, "link");
    if (!link) {
      const hrefMatch = rawItem.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefMatch) link = hrefMatch[1];
    }
    const summary =
      extractTag(rawItem, "description") ||
      extractTag(rawItem, "summary") ||
      extractTag(rawItem, "content");
    const pubDate =
      extractTag(rawItem, "pubDate") ||
      extractTag(rawItem, "updated") ||
      new Date().toISOString();

    if (title) {
      let host = sourceUrl;
      try {
        host = new URL(sourceUrl).hostname;
      } catch {
        // ignore
      }
      items.push({
        title,
        link: link || sourceUrl,
        summary: summary.slice(0, 260),
        source: host,
        pubDate,
      });
    }
  }

  return items;
}

export async function fetchTrendingTopics(feeds: string[]): Promise<RssTopicItem[]> {
  const collected: RssTopicItem[] = [];

  await Promise.all(
    feeds.slice(0, 5).map(async (feedUrl) => {
      try {
        const res = await fetch(feedUrl, {
          signal: AbortSignal.timeout(4000),
          headers: { "User-Agent": "Autopremiere/1.0 RSS Aggregator" },
        });
        if (!res.ok) return;
        const xml = await res.text();
        collected.push(...parseFeedXml(xml, feedUrl));
      } catch {
        // Network offline or feed unreachable; handled cleanly by fallback
      }
    })
  );

  if (collected.length === 0) {
    return CURATED_TREND_FALLBACK;
  }

  return collected.slice(0, 12);
}

export async function pickNextAutoPilotTopic(
  feeds: string[],
  processedTopics: string[]
): Promise<RssTopicItem> {
  const items = await fetchTrendingTopics(feeds);
  const processedSet = new Set(processedTopics.map((t) => t.toLowerCase()));
  const fresh = items.find((i) => !processedSet.has(i.title.toLowerCase()));
  return fresh ?? items[0] ?? CURATED_TREND_FALLBACK[0];
}
