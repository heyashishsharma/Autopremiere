import fs from "node:fs";
import path from "node:path";
import { getEnvValue } from "../env";
import { toStorageRelative } from "../storage";
import type { AspectFormat, VideoScript } from "../types";

export interface SceneMediaFetchResult {
  fetchedCount: number;
  mediaPaths: string[];
  warnings: string[];
}

function buildSearchQuery(topic: string, visualPrompt: string, fallbackEnv: string): string {
  const cleaned = visualPrompt
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 4)
    .join(" ");
  if (cleaned.length >= 6) return cleaned;
  const topicWords = topic
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3)
    .join(" ");
  return `${topicWords} ${fallbackEnv.replace(/_/g, " ")}`.trim() || "cinematic story";
}

interface CoverrHit {
  id?: string;
  title?: string;
  aspect_ratio?: string;
  urls?: {
    mp4?: string;
    mp4_preview?: string;
    mp4_download?: string;
  };
}

interface CoverrFetchResult {
  filePath: string | null;
  warning?: string;
  authOrQuotaBlocked?: boolean;
}

async function queryCoverrHits(params: {
  apiKey: string;
  query: string;
  verticalFilter?: boolean;
}): Promise<{
  hits: CoverrHit[];
  status?: number;
}> {
  const search = new URLSearchParams({
    query: params.query,
    urls: "true",
    page_size: "8",
    sort: "popular",
  });
  if (typeof params.verticalFilter === "boolean") {
    search.set("filter", `is_vertical:${params.verticalFilter}`);
  }

  const res = await fetch(`https://api.coverr.co/videos?${search.toString()}`, {
    headers: { "x-api-key": params.apiKey },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    return { hits: [], status: res.status };
  }

  const data = (await res.json()) as { hits?: CoverrHit[] };
  return { hits: data.hits ?? [], status: res.status };
}

async function fetchCoverrAsset(params: {
  apiKey: string;
  query: string;
  fallbackQuery: string;
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
  usedIds: Set<string>;
}): Promise<CoverrFetchResult> {
  const wantVertical = params.orientation === "portrait";
  const attempts: Array<{ query: string; verticalFilter?: boolean }> = [
    { query: params.query, verticalFilter: wantVertical },
    { query: params.query },
  ];
  if (params.fallbackQuery && params.fallbackQuery !== params.query) {
    attempts.push({ query: params.fallbackQuery, verticalFilter: wantVertical });
    attempts.push({ query: params.fallbackQuery });
  }

  let hits: CoverrHit[] = [];
  try {
    for (const attempt of attempts) {
      const result = await queryCoverrHits({
        apiKey: params.apiKey,
        query: attempt.query,
        verticalFilter: attempt.verticalFilter,
      });

      if (result.status === 401 || result.status === 403) {
        return {
          filePath: null,
          authOrQuotaBlocked: true,
          warning: `Coverr API key was rejected (HTTP ${result.status}); verify COVERR_API_KEY in Settings or .env.local.`,
        };
      }
      if (result.status === 429) {
        return {
          filePath: null,
          authOrQuotaBlocked: true,
          warning: "Coverr API rate limit reached (HTTP 429); using fallback visuals for remaining scenes.",
        };
      }
      if (result.status && result.status >= 400) {
        return {
          filePath: null,
          warning: `Coverr API returned HTTP ${result.status}; falling back for scene ${params.sceneIdx + 1}.`,
        };
      }

      const valid = result.hits.filter(
        (hit) => hit.urls?.mp4 || hit.urls?.mp4_preview || hit.urls?.mp4_download
      );
      if (valid.length > 0) {
        hits = valid;
        break;
      }
    }
  } catch (err) {
    return {
      filePath: null,
      warning: `Coverr request error on scene ${params.sceneIdx + 1}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }

  if (hits.length === 0) {
    return { filePath: null };
  }

  const chosen =
    hits.find((hit) => !hit.id || !params.usedIds.has(hit.id)) ?? hits[0];
  const candidateUrls = [
    chosen.urls?.mp4,
    chosen.urls?.mp4_download,
    chosen.urls?.mp4_preview,
  ].filter((u): u is string => Boolean(u));

  const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
  for (const url of candidateUrls) {
    try {
      const dl = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!dl.ok) continue;
      fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
      if (fs.statSync(outFile).size > 10000) {
        if (chosen.id) params.usedIds.add(chosen.id);
        return { filePath: outFile };
      }
    } catch {
      // Try next MP4 variant URL
    }
  }

  if (fs.existsSync(outFile)) {
    try {
      fs.unlinkSync(outFile);
    } catch {
      // ignore cleanup failure
    }
  }

  return { filePath: null };
}

async function fetchPexelsAsset(params: {
  apiKey: string;
  query: string;
  orientation: "portrait" | "landscape";
  outDir: string;
  sceneIdx: number;
}): Promise<string | null> {
  // Prefer Pexels video clip first (short HD MP4), then fallback to Pexels photo
  try {
    const vidUrl = `https://api.pexels.com/videos/search?query=${encodeURIComponent(
      params.query
    )}&orientation=${params.orientation}&per_page=3`;
    const vRes = await fetch(vidUrl, {
      headers: { Authorization: params.apiKey },
      signal: AbortSignal.timeout(10000),
    });
    if (vRes.ok) {
      const vData = (await vRes.json()) as {
        videos?: Array<{
          video_files?: Array<{
            link: string;
            quality?: string;
            width?: number;
            file_type?: string;
          }>;
        }>;
      };
      const files = vData.videos?.[0]?.video_files ?? [];
      const chosen =
        files.find(
          (f) =>
            f.file_type === "video/mp4" &&
            (f.width ?? 0) >= 720 &&
            (f.width ?? 0) <= 1920
        ) ?? files.find((f) => f.file_type === "video/mp4");

      if (chosen?.link) {
        const dl = await fetch(chosen.link, { signal: AbortSignal.timeout(20000) });
        if (dl.ok) {
          const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.mp4`);
          fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
          if (fs.statSync(outFile).size > 10000) {
            return outFile;
          }
        }
      }
    }
  } catch {
    // Fallback to Pexels photo
  }

  try {
    const photoUrl = `https://api.pexels.com/v1/search?query=${encodeURIComponent(
      params.query
    )}&orientation=${params.orientation}&per_page=3`;
    const pRes = await fetch(photoUrl, {
      headers: { Authorization: params.apiKey },
      signal: AbortSignal.timeout(10000),
    });
    if (pRes.ok) {
      const pData = (await pRes.json()) as {
        photos?: Array<{ src?: { large2x?: string; large?: string } }>;
      };
      const imgUrl = pData.photos?.[0]?.src?.large2x || pData.photos?.[0]?.src?.large;
      if (imgUrl) {
        const dl = await fetch(imgUrl, { signal: AbortSignal.timeout(15000) });
        if (dl.ok) {
          const outFile = path.join(params.outDir, `scene-${params.sceneIdx + 1}.jpg`);
          fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
          if (fs.statSync(outFile).size > 4000) {
            return outFile;
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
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
            contents: [
              {
                parts: [
                  {
                    text: `Cinematic atmospheric storytelling illustration, rich lighting, no text overlays: ${params.prompt}`,
                  },
                ],
              },
            ],
            generationConfig: { responseModalities: ["IMAGE"] },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      if (!res.ok) {
        if (res.status === 429) return null; // Stop trying image models if quota is 0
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
        const outFile = path.join(
          params.outDir,
          `scene-${params.sceneIdx + 1}.${ext}`
        );
        fs.writeFileSync(outFile, Buffer.from(inline.data, "base64"));
        return outFile;
      }
    } catch {
      // continue
    }
  }
  return null;
}

export async function resolveSceneBrollAssets(params: {
  script: VideoScript;
  format: AspectFormat;
  mediaDir: string;
  apiKeys?: {
    coverr?: string;
    pexels?: string;
    gemini?: string;
  };
}): Promise<SceneMediaFetchResult> {
  const { script, format, mediaDir, apiKeys } = params;
  fs.mkdirSync(mediaDir, { recursive: true });

  const coverrKey = apiKeys?.coverr ?? getEnvValue("COVERR_API_KEY");
  const pexelsKey = apiKeys?.pexels ?? getEnvValue("PEXELS_API_KEY");
  const geminiKey = apiKeys?.gemini ?? getEnvValue("GEMINI_API_KEY");
  const orientation = format === "16:9" ? "landscape" : "portrait";
  const warnings: string[] = [];
  const seenWarnings = new Set<string>();
  const mediaPaths: string[] = [];
  let fetchedCount = 0;

  if (!coverrKey && !pexelsKey && !geminiKey) {
    return { fetchedCount: 0, mediaPaths: [], warnings: [] };
  }

  let coverrBlocked = false;
  let geminiImageQuotaBlocked = false;
  const usedCoverrIds = new Set<string>();

  const pushWarning = (msg?: string) => {
    if (msg && !seenWarnings.has(msg)) {
      seenWarnings.add(msg);
      warnings.push(msg);
    }
  };

  for (const scene of script.scenes) {
    let savedAbs: string | null = null;
    const envQuery = (scene.visuals?.environment ?? "city").replace(/_/g, " ").trim() || "cinematic";
    const sceneQuery = buildSearchQuery(script.topic, scene.visualPrompt, envQuery);

    if (coverrKey && !coverrBlocked) {
      const coverrRes = await fetchCoverrAsset({
        apiKey: coverrKey,
        query: sceneQuery,
        fallbackQuery: envQuery,
        orientation,
        outDir: mediaDir,
        sceneIdx: scene.index,
        usedIds: usedCoverrIds,
      });
      pushWarning(coverrRes.warning);
      if (coverrRes.authOrQuotaBlocked) {
        coverrBlocked = true;
      } else if (coverrRes.filePath) {
        savedAbs = coverrRes.filePath;
      }
    }

    if (!savedAbs && pexelsKey) {
      savedAbs = await fetchPexelsAsset({
        apiKey: pexelsKey,
        query: sceneQuery,
        orientation,
        outDir: mediaDir,
        sceneIdx: scene.index,
      });
    }

    if (!savedAbs && geminiKey && !geminiImageQuotaBlocked) {
      const img = await fetchGeminiSceneImage({
        apiKey: geminiKey,
        prompt: scene.visualPrompt,
        outDir: mediaDir,
        sceneIdx: scene.index,
      });
      if (img) {
        savedAbs = img;
      } else {
        geminiImageQuotaBlocked = true;
        pushWarning(
          "Gemini image generation unavailable on current quota; using built-in animated vector storytelling scenes."
        );
      }
    }

    if (savedAbs) {
      const rel = toStorageRelative(savedAbs);
      scene.brollUrl = rel;
      if (scene.visuals) {
        scene.visuals.sceneImagePath = rel;
      }
      mediaPaths.push(rel);
      fetchedCount++;
    }
  }

  return { fetchedCount, mediaPaths, warnings };
}
