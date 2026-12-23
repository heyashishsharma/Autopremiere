import fs from "node:fs";
import path from "node:path";
import { getEnvValue } from "../env";
import { toStorageRelative } from "../storage";
import { animateImageToVideoClip } from "./animator";
import type {
  AnimationStyleId,
  AspectFormat,
  StoryboardScene,
  StyleProfile,
  VideoScript,
} from "../types";

export interface SceneMediaFetchResult {
  fetchedCount: number;
  mediaPaths: string[];
  warnings: string[];
  resolvedSources: string[];
}

const WEB_UA =
  "AutopremiereVideoStudio/1.0 (https://github.com/autopremiere; media@autopremiere.local)";

const STOP_QUERY_WORDS = new Set([
  "scene",
  "character",
  "opening",
  "moment",
  "illustrating",
  "visual",
  "story",
  "about",
  "their",
  "there",
  "with",
  "from",
  "into",
  "that",
  "this",
  "through",
]);

function extractAsciiKeywords(raw: string, maxWords: number): string {
  return raw
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length > 2 && !STOP_QUERY_WORDS.has(w))
    .slice(0, maxWords)
    .join(" ");
}

function buildSceneSearchQueries(topic: string, scene: StoryboardScene): string[] {
  const queries: string[] = [];
  const pushUnique = (q: string) => {
    const clean = q.trim().replace(/\s+/g, " ");
    if (clean.length >= 3 && !queries.includes(clean)) {
      queries.push(clean);
    }
  };

  if (scene.searchKeywords) {
    pushUnique(extractAsciiKeywords(scene.searchKeywords, 4));
  }
  const topicWords = extractAsciiKeywords(topic, 3);
  const promptWords = extractAsciiKeywords(scene.visualPrompt, 4);
  if (topicWords && promptWords) {
    pushUnique(
      `${topicWords.split(" ").slice(0, 2).join(" ")} ${promptWords.split(" ").slice(0, 2).join(" ")}`
    );
  }
  if (promptWords) pushUnique(promptWords);
  if (topicWords) pushUnique(topicWords);

  const envWord = (scene.visuals?.environment ?? "nature")
    .replace(/_/g, " ")
    .replace(/\bterminal\b/, "airport")
    .trim();
  pushUnique(envWord || "cinematic landscape");

  const singleToken = (topicWords || promptWords)
    .split(" ")
    .find((w) => w.length >= 4);
  if (singleToken) pushUnique(singleToken);

  return queries.slice(0, 4);
}

function getStyleArtPrefix(
  styleKind: AnimationStyleId,
  styleProfile?: StyleProfile | null
): string {
  switch (styleKind) {
    case "paper_cutout":
      return "Layered handcrafted construction paper cutout diorama scenery background, textured kraft paper layers, cardboard depth shadows, empty foreground stage";
    case "3d_clay":
      return "Hand-sculpted 3D claymation stop-motion miniature diorama set, matte clay textures, warm rim lighting, empty foreground stage";
    case "cartoon_90s":
      return "1990s hand-drawn cel anime background painting, bold clean ink lines, nostalgic warm sunset palette, open foreground stage";
    case "comic_3d":
      return "Vibrant 3D comic book environment backdrop, crisp dark ink lines, subtle halftone texture, empty foreground stage";
    case "rubber_hose":
      return "Vintage 1930s sepia cartoon painted background stage, warm aged parchment tone, empty center stage";
    default:
      return (
        styleProfile?.promptDirective ||
        "Cinematic storytelling environment scenery backdrop, dramatic lighting, open center stage"
      );
  }
}

interface CoverrHit {
  id?: string;
  title?: string;
  urls?: {
    mp4?: string;
    mp4_preview?: string;
    mp4_download?: string;
  };
}

/** Issue ONE batch Coverr query per video topic to preserve free/demo API rate limits. */
async function prefetchCoverrBatch(params: {
  apiKey: string;
  topicQuery: string;
  orientation: "portrait" | "landscape";
}): Promise<{ hits: CoverrHit[]; warning?: string; blocked?: boolean }> {
  const search = new URLSearchParams({
    query: params.topicQuery,
    urls: "true",
    page_size: "16",
    sort: "popular",
    filter: `is_vertical:${params.orientation === "portrait"}`,
  });

  try {
    let res = await fetch(`https://api.coverr.co/videos?${search.toString()}`, {
      headers: { "x-api-key": params.apiKey },
      signal: AbortSignal.timeout(12000),
    });

    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return {
        hits: [],
        blocked: true,
        warning: `Coverr API quota/rate limit hit (HTTP ${res.status}); using Pixabay / Unsplash / Wikipedia / Openverse fallbacks.`,
      };
    }

    if (res.ok) {
      const data = (await res.json()) as { hits?: CoverrHit[] };
      if ((data.hits?.length ?? 0) > 0) {
        return { hits: data.hits ?? [] };
      }
      // Retry once without vertical filter if orientation returned 0 hits
      search.delete("filter");
      res = await fetch(`https://api.coverr.co/videos?${search.toString()}`, {
        headers: { "x-api-key": params.apiKey },
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const unfiltered = (await res.json()) as { hits?: CoverrHit[] };
        return { hits: unfiltered.hits ?? [] };
      }
    }
  } catch (err) {
    return {
      hits: [],
      blocked: true,
      warning: `Coverr request error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  return { hits: [] };
}

async function downloadCoverrHit(params: {
  hit: CoverrHit;
  outDir: string;
  sceneIdx: number;
  usedIds: Set<string>;
}): Promise<string | null> {
  if (params.hit.id && params.usedIds.has(params.hit.id)) return null;
  const candidateUrls = [
    params.hit.urls?.mp4,
    params.hit.urls?.mp4_download,
    params.hit.urls?.mp4_preview,
  ].filter((u): u is string => Boolean(u));

  const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
  for (const url of candidateUrls) {
    try {
      const dl = await fetch(url, { signal: AbortSignal.timeout(22000) });
      if (!dl.ok) continue;
      fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
      if (fs.statSync(outFile).size > 10000) {
        if (params.hit.id) params.usedIds.add(params.hit.id);
        return outFile;
      }
    } catch {
      // try next URL variant
    }
  }
  try {
    if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  } catch {
    // ignore cleanup error
  }
  return null;
}

async function fetchPixabayAsset(params: {
  apiKey: string;
  queries: string[];
  outDir: string;
  sceneIdx: number;
  usedUrls: Set<string>;
}): Promise<string | null> {
  for (const q of params.queries.slice(0, 2)) {
    try {
      const vUrl = `https://pixabay.com/api/videos/?key=${encodeURIComponent(
        params.apiKey
      )}&q=${encodeURIComponent(q)}&per_page=8`;
      const res = await fetch(vUrl, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = (await res.json()) as {
          hits?: Array<{
            videos?: {
              medium?: { url?: string };
              large?: { url?: string };
              small?: { url?: string };
            };
          }>;
        };
        for (const hit of data.hits ?? []) {
          const link = hit.videos?.medium?.url || hit.videos?.large?.url || hit.videos?.small?.url;
          if (!link || params.usedUrls.has(link)) continue;
          const dl = await fetch(link, { signal: AbortSignal.timeout(22000) });
          if (!dl.ok) continue;
          const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
          fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
          if (fs.statSync(outFile).size > 10000) {
            params.usedUrls.add(link);
            return outFile;
          }
        }
      }
    } catch {
      // continue
    }
  }
  return null;
}

async function fetchPexelsAsset(params: {
  apiKey: string;
  queries: string[];
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
  usedUrls: Set<string>;
}): Promise<string | null> {
  for (const q of params.queries.slice(0, 2)) {
    try {
      const vidUrl = `https://api.pexels.com/videos/search?query=${encodeURIComponent(
        q
      )}&orientation=${params.orientation}&per_page=6`;
      const vRes = await fetch(vidUrl, {
        headers: { Authorization: params.apiKey },
        signal: AbortSignal.timeout(10000),
      });
      if (vRes.ok) {
        const vData = (await vRes.json()) as {
          videos?: Array<{
            video_files?: Array<{
              link: string;
              width?: number;
              file_type?: string;
            }>;
          }>;
        };
        for (const vid of vData.videos ?? []) {
          const files = vid.video_files ?? [];
          const chosen =
            files.find(
              (f) =>
                f.file_type === "video/mp4" &&
                (f.width ?? 0) >= 720 &&
                (f.width ?? 0) <= 1920
            ) ?? files.find((f) => f.file_type === "video/mp4");
          if (!chosen?.link || params.usedUrls.has(chosen.link)) continue;
          const dl = await fetch(chosen.link, { signal: AbortSignal.timeout(20000) });
          if (!dl.ok) continue;
          const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
          fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
          if (fs.statSync(outFile).size > 10000) {
            params.usedUrls.add(chosen.link);
            return outFile;
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function fetchUnsplashAsset(params: {
  apiKey: string;
  queries: string[];
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
  usedUrls: Set<string>;
}): Promise<string | null> {
  for (const q of params.queries.slice(0, 2)) {
    try {
      const uUrl = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
        q
      )}&orientation=${params.orientation}&per_page=8`;
      const res = await fetch(uUrl, {
        headers: { Authorization: `Client-ID ${params.apiKey}` },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        results?: Array<{ urls?: { regular?: string; full?: string } }>;
      };
      for (const hit of data.results ?? []) {
        const imgUrl = hit.urls?.regular || hit.urls?.full;
        if (!imgUrl || params.usedUrls.has(imgUrl)) continue;
        const dl = await fetch(imgUrl, { signal: AbortSignal.timeout(15000) });
        if (!dl.ok) continue;
        const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.jpg`);
        fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
        if (fs.statSync(outFile).size > 5000) {
          params.usedUrls.add(imgUrl);
          return outFile;
        }
      }
    } catch {
      // continue
    }
  }
  return null;
}

/** High-reliability, no-key Wikipedia PageImages visual fetcher for real story subjects. */
async function fetchWikipediaImageAsset(params: {
  queries: string[];
  outDir: string;
  sceneIdx: number;
  usedUrls: Set<string>;
}): Promise<string | null> {
  for (const q of params.queries.slice(0, 3)) {
    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        q
      )}&gsrlimit=10&prop=pageimages&pithumbsize=1080&format=json`;
      const res = await fetch(url, {
        headers: { "User-Agent": WEB_UA },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) continue;

      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            { thumbnail?: { source?: string; width?: number; height?: number } }
          >;
        };
      };
      const pages = Object.values(data.query?.pages ?? {});
      for (const page of pages) {
        const imgUrl = page.thumbnail?.source;
        if (!imgUrl || params.usedUrls.has(imgUrl)) continue;
        if (/\.(svg|gif|pdf|ogv|webm)(\?|$)/i.test(imgUrl)) continue;
        if ((page.thumbnail?.width ?? 0) > 0 && (page.thumbnail?.width ?? 0) < 360) continue;

        try {
          const dl = await fetch(imgUrl, {
            headers: { "User-Agent": WEB_UA },
            signal: AbortSignal.timeout(12000),
          });
          if (!dl.ok) continue;
          const ct = (dl.headers.get("content-type") || "").toLowerCase();
          if (ct && !ct.includes("image/")) continue;
          const buf = Buffer.from(await dl.arrayBuffer());
          if (buf.byteLength < 8000) continue;

          const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
          const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.${ext}`);
          fs.writeFileSync(outFile, buf);
          params.usedUrls.add(imgUrl);
          return outFile;
        } catch {
          // try next image
        }
      }
    } catch {
      // continue
    }
  }
  return null;
}

/** Single-batch Openverse query to avoid hitting anonymous daily burst limits. */
async function prefetchOpenverseBatch(topicQuery: string): Promise<string[]> {
  try {
    const search = new URLSearchParams({
      q: topicQuery,
      page_size: "16",
      mature: "false",
    });
    const res = await fetch(`https://api.openverse.org/v1/images/?${search.toString()}`, {
      headers: { "User-Agent": WEB_UA },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{ url?: string; thumbnail?: string }>;
    };
    return (data.results ?? [])
      .map((r) => r.url || r.thumbnail)
      .filter((u): u is string => Boolean(u && !/\.(svg|gif|tif|tiff)(\?|$)/i.test(u)));
  } catch {
    return [];
  }
}

async function downloadImageUrl(params: {
  url: string;
  outDir: string;
  sceneIdx: number;
  usedUrls: Set<string>;
}): Promise<string | null> {
  if (params.usedUrls.has(params.url)) return null;
  try {
    const dl = await fetch(params.url, {
      headers: { "User-Agent": WEB_UA },
      signal: AbortSignal.timeout(12000),
    });
    if (!dl.ok) return null;
    const ct = (dl.headers.get("content-type") || "").toLowerCase();
    if (ct && !ct.includes("image/")) return null;
    const buf = Buffer.from(await dl.arrayBuffer());
    if (buf.byteLength < 6000) return null;

    const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
    const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.${ext}`);
    fs.writeFileSync(outFile, buf);
    params.usedUrls.add(params.url);
    return outFile;
  } catch {
    return null;
  }
}

async function fetchGeminiSceneImage(params: {
  apiKey: string;
  prompt: string;
  outDir: string;
  sceneIdx: number;
}): Promise<string | null> {
  const models = ["gemini-2.5-flash-image", "gemini-3.1-flash-image-preview"];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          params.apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: params.prompt }] }],
            generationConfig: { responseModalities: ["IMAGE"] },
          }),
          signal: AbortSignal.timeout(22000),
        }
      );
      if (!res.ok) {
        if (res.status === 429) return null;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
          };
        }>;
      };
      const inline = data.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      )?.inlineData;
      if (inline?.data) {
        const ext = inline.mimeType?.includes("png") ? "png" : "jpg";
        const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.${ext}`);
        fs.writeFileSync(outFile, Buffer.from(inline.data, "base64"));
        return outFile;
      }
    } catch {
      // continue
    }
  }
  return null;
}

async function fetchOpenAiSceneImage(params: {
  apiKey: string;
  prompt: string;
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
}): Promise<string | null> {
  const size = params.orientation === "portrait" ? "1024x1792" : "1792x1024";
  try {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt: params.prompt,
        n: 1,
        size,
        response_format: "b64_json",
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };
    const b64 = data.data?.[0]?.b64_json;
    if (b64) {
      const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.png`);
      fs.writeFileSync(outFile, Buffer.from(b64, "base64"));
      return outFile;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Pollinations AI scene image generator with authenticated gen.pollinations.ai gateway. */
async function fetchPollinationsSceneImage(params: {
  prompt: string;
  apiKey?: string;
  preferredModel?: string;
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
}): Promise<{
  filePath: string | null;
  modelUsed?: string;
  quotaExhausted?: boolean;
  warning?: string;
}> {
  const width = params.orientation === "portrait" ? 720 : 1280;
  const height = params.orientation === "portrait" ? 1280 : 720;

  let promptHash = 0;
  for (let i = 0; i < params.prompt.length; i++) {
    promptHash = (promptHash * 31 + params.prompt.charCodeAt(i)) | 0;
  }
  const seed = (Math.abs(promptHash) % 900000) + 1000 + params.sceneIdx * 97;

  const cleanPrompt = params.prompt.trim().slice(0, 420);
  const configured = (params.preferredModel || "flux").trim();

  if (params.apiKey) {
    const models = Array.from(
      new Set([configured, "flux", "zimage", "openmoss/moss-image"].filter(Boolean))
    );
    let lastWarn: string | undefined;

    for (const model of models) {
      const url = `https://gen.pollinations.ai/image/${encodeURIComponent(
        cleanPrompt
      )}?model=${encodeURIComponent(
        model
      )}&width=${width}&height=${height}&seed=${seed}&nologo=true`;

      try {
        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${params.apiKey}`,
            "User-Agent": WEB_UA,
          },
          signal: AbortSignal.timeout(45000),
        });

        if (res.status === 401 || res.status === 403) {
          return {
            filePath: null,
            quotaExhausted: true,
            warning: `Pollinations API auth error (HTTP ${res.status}); using stock/AI fallbacks.`,
          };
        }
        if (res.status === 402 || res.status === 429) {
          lastWarn = `Pollinations quota/rate limit on ${model} (HTTP ${res.status}).`;
          continue;
        }
        if (!res.ok) {
          lastWarn = `Pollinations ${model} returned HTTP ${res.status}.`;
          continue;
        }

        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct && !ct.includes("image/")) {
          lastWarn = `Pollinations ${model} returned non-image response (${ct}).`;
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength < 8000) {
          lastWarn = `Pollinations ${model} image payload too small (${buf.byteLength}B).`;
          continue;
        }

        const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
        const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.${ext}`);
        fs.writeFileSync(outFile, buf);
        return { filePath: outFile, modelUsed: model };
      } catch (err) {
        lastWarn =
          err instanceof Error
            ? `Pollinations ${model} request failed: ${err.message}`
            : `Pollinations ${model} request failed`;
      }
    }

    return {
      filePath: null,
      quotaExhausted: Boolean(lastWarn && /402|429/.test(lastWarn)),
      warning: lastWarn,
    };
  }

  // Legacy anonymous fallback when no POLLINATIONS_API_KEY is configured
  const legacyUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    cleanPrompt
  )}?width=${width}&height=${height}&seed=${seed}&nologo=true`;

  try {
    const res = await fetch(legacyUrl, { signal: AbortSignal.timeout(22000) });
    if (res.status === 402 || res.status === 429) {
      return { filePath: null, quotaExhausted: true };
    }
    if (!res.ok) return { filePath: null };

    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct && !ct.includes("image/")) return { filePath: null };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 8000) return { filePath: null };

    const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
    const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.${ext}`);
    fs.writeFileSync(outFile, buf);
    return { filePath: outFile, modelUsed: "legacy" };
  } catch {
    return { filePath: null };
  }
}

/** Pollinations AI native video generator (/video/{prompt}) when paid balance is available. */
async function fetchPollinationsSceneVideo(params: {
  prompt: string;
  apiKey: string;
  preferredModel?: string;
  orientation: "portrait" | "landscape";
  durationSec: number;
  outDir: string;
  sceneIdx: number;
}): Promise<{
  filePath: string | null;
  modelUsed?: string;
  paidRequired?: boolean;
  quotaExhausted?: boolean;
  warning?: string;
}> {
  const configured = (params.preferredModel || "auto").trim();
  if (!configured || configured.toLowerCase() === "off" || configured.toLowerCase() === "none") {
    return { filePath: null };
  }

  let promptHash = 0;
  for (let i = 0; i < params.prompt.length; i++) {
    promptHash = (promptHash * 31 + params.prompt.charCodeAt(i)) | 0;
  }
  const seed = (Math.abs(promptHash) % 900000) + 1000 + params.sceneIdx * 97;
  const cleanPrompt = params.prompt.trim().slice(0, 380);
  const aspectRatio = params.orientation === "portrait" ? "9:16" : "16:9";
  const duration = Math.min(8, Math.max(4, Math.round(params.durationSec || 5)));

  const models =
    configured.toLowerCase() === "auto"
      ? ["bytedance/seedance-1-pro-fast"]
      : [configured];

  for (const model of models) {
    const url = `https://gen.pollinations.ai/video/${encodeURIComponent(
      cleanPrompt
    )}?model=${encodeURIComponent(
      model
    )}&duration=${duration}&aspectRatio=${aspectRatio}&seed=${seed}&nologo=true`;

    try {
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          "User-Agent": WEB_UA,
        },
        signal: AbortSignal.timeout(90000),
      });

      if (res.status === 402 || res.status === 401 || res.status === 403) {
        return {
          filePath: null,
          paidRequired: true,
          warning:
            "Pollinations native /video models require a paid pollen balance; automatically synthesizing animated scene MP4 clips from Pollinations visuals.",
        };
      }
      if (res.status === 429) {
        return { filePath: null, quotaExhausted: true };
      }
      if (!res.ok) continue;

      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct && !ct.includes("video/")) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength < 40000) continue;

      const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
      fs.writeFileSync(outFile, buf);
      return { filePath: outFile, modelUsed: model };
    } catch {
      // continue
    }
  }

  return { filePath: null };
}

export async function resolveSceneBrollAssets(params: {
  script: VideoScript;
  format: AspectFormat;
  mediaDir: string;
  animationStyle?: AnimationStyleId;
  styleProfile?: StyleProfile | null;
  apiKeys?: {
    coverr?: string;
    pexels?: string;
    pixabay?: string;
    unsplash?: string;
    pollinations?: string;
    pollinationsModel?: string;
    pollinationsVideoModel?: string;
    gemini?: string;
    openai?: string;
  };
}): Promise<SceneMediaFetchResult> {
  const { script, format, mediaDir, apiKeys } = params;
  fs.mkdirSync(mediaDir, { recursive: true });

  const styleKind: AnimationStyleId =
    params.styleProfile?.styleKind ?? params.animationStyle ?? "auto_story";
  const isStylizedMedium = styleKind !== "auto_story";

  const coverrKey = apiKeys?.coverr ?? getEnvValue("COVERR_API_KEY");
  const pixabayKey = apiKeys?.pixabay ?? getEnvValue("PIXABAY_API_KEY");
  const pexelsKey = apiKeys?.pexels ?? getEnvValue("PEXELS_API_KEY");
  const unsplashKey = apiKeys?.unsplash ?? getEnvValue("UNSPLASH_ACCESS_KEY");
  const pollinationsKey =
    apiKeys?.pollinations ?? getEnvValue("POLLINATIONS_API_KEY");
  const pollinationsModel =
    apiKeys?.pollinationsModel ?? (getEnvValue("POLLINATIONS_MODEL") || "flux");
  const pollinationsVideoModel =
    apiKeys?.pollinationsVideoModel ??
    (getEnvValue("POLLINATIONS_VIDEO_MODEL") || "auto");
  const geminiKey = apiKeys?.gemini ?? getEnvValue("GEMINI_API_KEY");
  const openAiKey = apiKeys?.openai ?? getEnvValue("OPENAI_API_KEY");

  const orientation = format === "16:9" ? "landscape" : "portrait";
  const warnings: string[] = [];
  const seenWarnings = new Set<string>();
  const mediaPaths: string[] = [];
  const resolvedSources: string[] = [];
  let fetchedCount = 0;

  let coverrBlocked = false;
  let geminiBlocked = false;
  let openAiBlocked = false;
  let pollinationsBlocked = false;
  let pollinationsVideoBlocked = false;
  const usedCoverrIds = new Set<string>();
  const usedUrls = new Set<string>();

  const pushWarning = (msg?: string) => {
    if (msg && !seenWarnings.has(msg)) {
      seenWarnings.add(msg);
      warnings.push(msg);
    }
  };

  // Prefetch 1 Coverr batch (for auto_story or fallback) & 1 Openverse batch safely so quota lasts cleanly
  const mainTopicQuery =
    extractAsciiKeywords(script.topic, 3) ||
    buildSceneSearchQueries(script.topic, script.scenes[0])[0] ||
    "nature sky";

  let coverrHits: CoverrHit[] = [];
  if (coverrKey && !isStylizedMedium && !pollinationsKey) {
    const batch = await prefetchCoverrBatch({
      apiKey: coverrKey,
      topicQuery: mainTopicQuery,
      orientation,
    });
    pushWarning(batch.warning);
    coverrBlocked = Boolean(batch.blocked);
    coverrHits = batch.hits;
  }

  let openverseUrlsCache: string[] | null = null;
  const getOpenverseCandidate = async (sceneIdx: number): Promise<string | null> => {
    if (openverseUrlsCache === null) {
      openverseUrlsCache = await prefetchOpenverseBatch(mainTopicQuery);
    }
    for (const u of openverseUrlsCache) {
      const saved = await downloadImageUrl({
        url: u,
        outDir: mediaDir,
        sceneIdx,
        usedUrls,
      });
      if (saved) return saved;
    }
    return null;
  };

  const stylePrefix = getStyleArtPrefix(styleKind, params.styleProfile);

  for (const scene of script.scenes) {
    let savedAbs: string | null = null;
    let sourceLabel = "";
    const queries = buildSceneSearchQueries(script.topic, scene);
    const moodCue = scene.visuals?.lightingMood
      ? `${scene.visuals.lightingMood} atmosphere`
      : "";
    const fullArtPrompt = `${stylePrefix}. ${scene.visualPrompt}${
      moodCue ? `, ${moodCue}` : ""
    }. Background environment only, NO people or characters in foreground, borderless edge-to-edge full frame, no text, no watermarks.`;

    // Priority 0: Authenticated Pollinations AI visual/video generation for ALL modes when POLLINATIONS_API_KEY is set
    if (pollinationsKey && !pollinationsBlocked) {
      if (!pollinationsVideoBlocked && pollinationsVideoModel !== "off") {
        const poliVid = await fetchPollinationsSceneVideo({
          prompt: fullArtPrompt,
          apiKey: pollinationsKey,
          preferredModel: pollinationsVideoModel,
          orientation,
          durationSec: scene.durationSec,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (poliVid.warning) pushWarning(poliVid.warning);
        if (poliVid.paidRequired) {
          pollinationsVideoBlocked = true;
        } else if (poliVid.filePath) {
          savedAbs = poliVid.filePath;
          sourceLabel = `Pollinations AI video (${poliVid.modelUsed || pollinationsVideoModel}, ${styleKind})`;
        }
      }

      if (!savedAbs) {
        const poli = await fetchPollinationsSceneImage({
          prompt: fullArtPrompt,
          apiKey: pollinationsKey,
          preferredModel: pollinationsModel,
          orientation,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (poli.warning) pushWarning(poli.warning);
        if (poli.quotaExhausted) {
          pollinationsBlocked = true;
        } else if (poli.filePath) {
          if (scene.visuals) {
            scene.visuals.sceneImagePath = toStorageRelative(poli.filePath);
          }
          const animMp4 = path.join(mediaDir, `scene-${scene.index + 1}.mp4`);
          const animatedPath = await animateImageToVideoClip({
            imagePath: poli.filePath,
            outVideoPath: animMp4,
            durationSec: scene.durationSec,
            orientation,
            sceneIdx: scene.index,
            visuals: scene.visuals,
            styleKind,
          });
          if (animatedPath) {
            savedAbs = animatedPath;
            sourceLabel = `Pollinations AI animated video (${poli.modelUsed || pollinationsModel} -> mp4, ${styleKind})`;
          } else {
            savedAbs = poli.filePath;
            sourceLabel = `Pollinations AI (${poli.modelUsed || pollinationsModel}, ${styleKind})`;
          }
        }
      }
    }

    // Priority A: Stylized animation modes fallback to other internet AI art generators
    if (!savedAbs && isStylizedMedium) {
      if (!savedAbs && geminiKey && !geminiBlocked) {
        const img = await fetchGeminiSceneImage({
          apiKey: geminiKey,
          prompt: fullArtPrompt,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (img) {
          savedAbs = img;
          sourceLabel = `Gemini (${styleKind})`;
        } else {
          geminiBlocked = true;
        }
      }

      if (!savedAbs && !pollinationsKey && !pollinationsBlocked) {
        const poli = await fetchPollinationsSceneImage({
          prompt: fullArtPrompt,
          preferredModel: pollinationsModel,
          orientation,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (poli.quotaExhausted) {
          pollinationsBlocked = true;
        } else if (poli.filePath) {
          savedAbs = poli.filePath;
          sourceLabel = `Pollinations AI (${styleKind})`;
        }
      }

      if (!savedAbs && openAiKey && !openAiBlocked) {
        const oai = await fetchOpenAiSceneImage({
          apiKey: openAiKey,
          prompt: fullArtPrompt,
          orientation,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (oai) {
          savedAbs = oai;
          sourceLabel = `OpenAI Art (${styleKind})`;
        } else {
          openAiBlocked = true;
        }
      }
    }

    // Priority B: Real stock HD MP4 clips (Coverr batch -> Pixabay -> Pexels)
    if (!savedAbs && coverrKey && !coverrBlocked) {
      if (coverrHits.length === 0) {
        const batch = await prefetchCoverrBatch({
          apiKey: coverrKey,
          topicQuery: queries[0] || mainTopicQuery,
          orientation,
        });
        pushWarning(batch.warning);
        coverrBlocked = Boolean(batch.blocked);
        coverrHits = batch.hits;
      }
      for (const hit of coverrHits) {
        const dl = await downloadCoverrHit({
          hit,
          outDir: mediaDir,
          sceneIdx: scene.index,
          usedIds: usedCoverrIds,
        });
        if (dl) {
          savedAbs = dl;
          sourceLabel = `Coverr MP4 ("${mainTopicQuery}")`;
          break;
        }
      }
    }

    if (!savedAbs && pixabayKey) {
      const px = await fetchPixabayAsset({
        apiKey: pixabayKey,
        queries,
        outDir: mediaDir,
        sceneIdx: scene.index,
        usedUrls,
      });
      if (px) {
        savedAbs = px;
        sourceLabel = "Pixabay MP4";
      }
    }

    if (!savedAbs && pexelsKey) {
      const px = await fetchPexelsAsset({
        apiKey: pexelsKey,
        queries,
        orientation,
        outDir: mediaDir,
        sceneIdx: scene.index,
        usedUrls,
      });
      if (px) {
        savedAbs = px;
        sourceLabel = "Pexels Media";
      }
    }

    // Priority C: Real web photography & open-knowledge visuals (Unsplash -> Wikipedia PageImages -> Openverse batch)
    if (!savedAbs && unsplashKey) {
      const un = await fetchUnsplashAsset({
        apiKey: unsplashKey,
        queries,
        orientation,
        outDir: mediaDir,
        sceneIdx: scene.index,
        usedUrls,
      });
      if (un) {
        savedAbs = un;
        sourceLabel = "Unsplash Photo";
      }
    }

    if (!savedAbs) {
      const wiki = await fetchWikipediaImageAsset({
        queries,
        outDir: mediaDir,
        sceneIdx: scene.index,
        usedUrls,
      });
      if (wiki) {
        savedAbs = wiki;
        sourceLabel = "Wikipedia Internet Visual";
      }
    }

    if (!savedAbs) {
      const ov = await getOpenverseCandidate(scene.index);
      if (ov) {
        savedAbs = ov;
        sourceLabel = "Openverse CC Photo";
      }
    }

    // Priority D: Generative internet scene art fallback for auto_story
    if (!savedAbs && !isStylizedMedium) {
      if (geminiKey && !geminiBlocked) {
        const img = await fetchGeminiSceneImage({
          apiKey: geminiKey,
          prompt: fullArtPrompt,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (img) {
          savedAbs = img;
          sourceLabel = "Gemini Scene Image";
        } else {
          geminiBlocked = true;
        }
      }

      if (!savedAbs && !pollinationsKey && !pollinationsBlocked) {
        const poli = await fetchPollinationsSceneImage({
          prompt: fullArtPrompt,
          preferredModel: pollinationsModel,
          orientation,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (poli.quotaExhausted) {
          pollinationsBlocked = true;
        } else if (poli.filePath) {
          savedAbs = poli.filePath;
          sourceLabel = "Pollinations AI Scene";
        }
      }

      if (!savedAbs && openAiKey && !openAiBlocked) {
        const oai = await fetchOpenAiSceneImage({
          apiKey: openAiKey,
          prompt: fullArtPrompt,
          orientation,
          outDir: mediaDir,
          sceneIdx: scene.index,
        });
        if (oai) {
          savedAbs = oai;
          sourceLabel = "OpenAI DALL-E Scene";
        } else {
          openAiBlocked = true;
        }
      }
    }

    if (savedAbs) {
      const rel = toStorageRelative(savedAbs);
      scene.brollUrl = rel;
      if (scene.visuals && !scene.visuals.sceneImagePath) {
        scene.visuals.sceneImagePath = rel;
      }
      mediaPaths.push(rel);
      resolvedSources.push(`Scene ${scene.index + 1}: ${sourceLabel}`);
      fetchedCount++;
    }
  }

  return { fetchedCount, mediaPaths, warnings, resolvedSources };
}
