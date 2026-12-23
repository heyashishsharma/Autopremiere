import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveFfmpegPath, resolveFfprobePath } from "../binaries";
import { getEnvValue } from "../env";
import { getStorageRoot, toStorageRelative } from "../storage";
import type {
  AnimationStyleId,
  MusicMood,
  ReferenceVideoBreakdown,
  StyleProfile,
} from "../types";
import { STYLE_PRESETS } from "./style-presets";

const execFileAsync = promisify(execFile);

const VIDEO_EXTS = new Set([".mp4", ".mov", ".webm", ".mkv", ".m4v"]);

export interface FolderAnalysisResult {
  folderPath: string;
  profile: StyleProfile;
  derivedProfiles: StyleProfile[];
  breakdowns: ReferenceVideoBreakdown[];
  usedVision: boolean;
  warnings: string[];
}

export function resolveSafeReferenceFolder(inputPath?: string): string {
  const raw = (inputPath || "reference videos").trim().replace(/\0/g, "");
  if (!raw) return path.join(process.cwd(), "reference videos");
  const resolved = path.isAbsolute(raw)
    ? path.resolve(raw)
    : path.resolve(process.cwd(), raw);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`Reference video folder not found: ${resolved}`);
  }
  return resolved;
}

function parseFrameRate(rateStr?: string): number {
  if (!rateStr) return 30;
  const parts = rateStr.split("/");
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && Number.isFinite(num / den)) {
      return Number((num / den).toFixed(2));
    }
  }
  const n = Number(rateStr);
  return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : 30;
}

async function probeVideoTelemetry(filePath: string): Promise<{
  width: number;
  height: number;
  fps: number;
  durationSec: number;
}> {
  const ffprobe = resolveFfprobePath();
  const { stdout } = await execFileAsync(
    ffprobe,
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=codec_type,width,height,r_frame_rate,avg_frame_rate",
      "-of",
      "json",
      filePath,
    ],
    { timeout: 15000 }
  );

  const parsed = JSON.parse(stdout || "{}") as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
      avg_frame_rate?: string;
    }>;
  };
  const vStream = (parsed.streams ?? []).find((s) => s.codec_type === "video");
  return {
    width: vStream?.width ?? 720,
    height: vStream?.height ?? 1280,
    fps: parseFrameRate(vStream?.avg_frame_rate || vStream?.r_frame_rate),
    durationSec: Number(Number(parsed.format?.duration ?? 15).toFixed(2)),
  };
}

async function measureCutsAndLoudness(
  filePath: string,
  durationSec: number
): Promise<{
  cutCount: number;
  avgShotSec: number;
  loudnessLufs: number;
  loudnessRangeLu: number;
}> {
  const ffmpeg = resolveFfmpegPath();

  let cutCount = 0;
  try {
    const { stderr } = await execFileAsync(
      ffmpeg,
      ["-i", filePath, "-vf", "select='gt(scene,0.22)',showinfo", "-f", "null", "-"],
      { timeout: 45000, maxBuffer: 8 * 1024 * 1024 }
    );
    const matches = stderr.match(/pts_time:[0-9.]+/g);
    cutCount = matches ? matches.length : 0;
  } catch {
    cutCount = 0;
  }

  let loudnessLufs = -14;
  let loudnessRangeLu = 3.5;
  try {
    const { stderr } = await execFileAsync(
      ffmpeg,
      ["-i", filePath, "-af", "ebur128=framelog=quiet", "-f", "null", "-"],
      { timeout: 45000, maxBuffer: 8 * 1024 * 1024 }
    );
    const iMatch = stderr.match(/I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/);
    const lraMatch = stderr.match(/LRA:\s+(\d+(?:\.\d+)?)\s+LU/);
    if (iMatch) loudnessLufs = Number(Number(iMatch[1]).toFixed(1));
    if (lraMatch) loudnessRangeLu = Number(Number(lraMatch[1]).toFixed(1));
  } catch {
    // keep defaults
  }

  const avgShotSec = Number((durationSec / Math.max(1, cutCount + 1)).toFixed(2));
  return { cutCount, avgShotSec, loudnessLufs, loudnessRangeLu };
}

async function extractContactSheet(
  filePath: string,
  durationSec: number,
  outJpgPath: string
): Promise<boolean> {
  const ffmpeg = resolveFfmpegPath();
  fs.mkdirSync(path.dirname(outJpgPath), { recursive: true });
  // Sample frames cleanly across timeline and tile 2x2 so both portrait & landscape show crisp detail
  const interval = Math.max(1.5, Number((durationSec / 4.2).toFixed(2)));
  try {
    await execFileAsync(
      ffmpeg,
      [
        "-y",
        "-i",
        filePath,
        "-vf",
        `fps=1/${interval},scale=360:-2,tile=2x2`,
        "-frames:v",
        "1",
        "-q:v",
        "3",
        outJpgPath,
      ],
      { timeout: 30000 }
    );
    return fs.existsSync(outJpgPath) && fs.statSync(outJpgPath).size > 2000;
  } catch {
    return false;
  }
}

function heuristicClassifyVideo(params: {
  fileName: string;
  fps: number;
  cutCount: number;
  avgShotSec: number;
  loudnessLufs: number;
  loudnessRangeLu: number;
}): {
  detectedStyle: AnimationStyleId;
  mediumLabel: string;
  visualSummary: string;
  motionSummary: string;
  audioSummary: string;
  captionStyleDetected: string;
  dominantColors: string[];
} {
  const lower = params.fileName.toLowerCase();

  if (/paper\s*cut|collage|craft|moral\s*stor/i.test(lower)) {
    return {
      detectedStyle: "paper_cutout",
      mediumLabel: "Paper Cutout Diorama",
      visualSummary:
        "Layered construction-paper clouds, snowy peaks, rounded trees with cardboard drop shadows and cream cutout outlines.",
      motionSummary: `${params.cutCount} cuts (avg ${params.avgShotSec}s/shot @ ${params.fps}fps) with stepped cutout motion and expressive face swaps.`,
      audioSummary: `Loudness ${params.loudnessLufs} LUFS (LRA ${params.loudnessRangeLu} LU); dramatic story VO + tension music.`,
      captionStyleDetected: "Torn white paper strip with black text & red keyword highlight",
      dominantColors: ["#6f9cb8", "#f8f4ea", "#6c8c3e", "#dc2626"],
    };
  }

  if (/clay|stop[-\s]?motion|felt|deserve|broken/i.test(lower)) {
    return {
      detectedStyle: "3d_clay",
      mediumLabel: "3D Clay / Felt Stop-Motion",
      visualSummary:
        "Tactile rounded 3D clay & felt textures with soft matte ambient occlusion and warm depth-of-field bokeh.",
      motionSummary: `${params.cutCount} fast emotional cuts (avg ${params.avgShotSec}s/shot @ ${params.fps}fps) creating intimate stop-motion rhythm.`,
      audioSummary: `Loudness ${params.loudnessLufs} LUFS (LRA ${params.loudnessRangeLu} LU); heartfelt spoken narrative over warm ambient keys.`,
      captionStyleDetected: "Clean soft glow captions with warm amber keyword accents",
      dominantColors: ["#4a2c18", "#f59e0b", "#fffbeb", "#b46936"],
    };
  }

  if (/पुरानी|बचपन|cartoon|anime|90s|nostalgia|instaartist/i.test(params.fileName)) {
    return {
      detectedStyle: "cartoon_90s",
      mediumLabel: "90s Retro Cartoon / Cel Anime",
      visualSummary:
        "Hand-drawn ink outlines, two-tone cel highlight shading, pastel sunlit skies, and nostalgic golden-hour warmth.",
      motionSummary: `${params.cutCount} gentle storytelling cuts (avg ${params.avgShotSec}s/shot @ ${params.fps}fps) with slow pans and subtle shimmer.`,
      audioSummary: `Loudness ${params.loudnessLufs} LUFS (LRA ${params.loudnessRangeLu} LU); melodic acoustic/lofi nostalgia track.`,
      captionStyleDetected: "Minimal clean overlay without heavy boxes",
      dominantColors: ["#3b82f6", "#fdba74", "#fef3c7", "#161210"],
    };
  }

  if (/animation styles|rubber hose|comic book/i.test(lower)) {
    return {
      detectedStyle: "comic_3d",
      mediumLabel: "Multi-Style Showcase (Comic / Clay / Cartoon)",
      visualSummary:
        "Dark UI frame comparing Rubber Hose, Comic Book 3D halftone, 90s Anime, Claymation, and Flat Modern vectors.",
      motionSummary: `Framed showcase comparison @ ${params.fps}fps with mechanical transition beats.`,
      audioSummary: `Loudness ${params.loudnessLufs} LUFS (LRA ${params.loudnessRangeLu} LU); punchy VO + mechanical SFX pops.`,
      captionStyleDetected: "Editorial title + bold numbered active index highlight",
      dominantColors: ["#09090b", "#facc15", "#ef4444", "#38bdf8"],
    };
  }

  return {
    detectedStyle: "auto_story",
    mediumLabel: "Instagram Story Reel",
    visualSummary: "Full-bleed 9:16 vertical storytelling visuals with high-contrast focal framing.",
    motionSummary: `${params.cutCount} cuts (avg ${params.avgShotSec}s/shot @ ${params.fps}fps).`,
    audioSummary: `Integrated ${params.loudnessLufs} LUFS (LRA ${params.loudnessRangeLu} LU).`,
    captionStyleDetected: "Bold pop animated captions",
    dominantColors: ["#090d1a", "#38bdf8", "#facc15", "#f8fafc"],
  };
}

interface VisionStylePayload {
  detectedStyle?: AnimationStyleId;
  mediumLabel?: string;
  visualSummary?: string;
  motionSummary?: string;
  audioSummary?: string;
  captionStyleDetected?: string;
  dominantColors?: string[];
  recommendedPalette?: {
    skyTop?: string;
    skyMid?: string;
    horizon?: string;
    ground?: string;
    ink?: string;
    surface?: string;
    accent?: string;
    highlightWord?: string;
  };
  steppedMotion?: boolean;
  cadenceFps?: number;
  musicMood?: MusicMood;
  promptDirective?: string;
}

async function analyzeContactSheetWithGemini(params: {
  contactSheetPath: string;
  fileName: string;
  fps: number;
  durationSec: number;
  cutCount: number;
  avgShotSec: number;
  loudnessLufs: number;
}): Promise<{ data: VisionStylePayload | null; warning?: string }> {
  const apiKey = getEnvValue("GEMINI_API_KEY");
  if (!apiKey || !fs.existsSync(params.contactSheetPath)) {
    return { data: null };
  }

  const b64 = fs.readFileSync(params.contactSheetPath).toString("base64");
  const prompt = `You are a lead animation director analyzing a reference Instagram/Shorts video contact sheet ("${params.fileName}").
Measured FFmpeg telemetry:
- Duration: ${params.durationSec}s, FPS: ${params.fps}, Scene Cuts: ${params.cutCount}, Avg Shot: ${params.avgShotSec}s
- Integrated Loudness: ${params.loudnessLufs} LUFS

Classify this video's visual art style into ONE primary category from:
"paper_cutout" | "3d_clay" | "cartoon_90s" | "comic_3d" | "rubber_hose" | "auto_story"

Analyze:
1. Art medium, texture (paper grain, clay, cel ink outline, halftone dots, 3D matte), lighting, and color palette hexes.
2. Motion & animation cadence (smooth 24/30fps vs stepped stop-motion 12-18fps, cut rhythm, camera push/pan).
3. Typography & caption treatment (torn paper strip, comic outline, bold yellow pop, clean editorial, none).
4. Sound & pacing vibe ("energetic" | "ambient" | "lofi").

Return STRICT JSON:
{
  "detectedStyle": "paper_cutout",
  "mediumLabel": "Paper Cutout Moral Story",
  "visualSummary": "1-2 vivid sentences describing textures, characters, backgrounds, lighting",
  "motionSummary": "1 sentence describing cut cadence, frame stepping, camera motion",
  "audioSummary": "1 sentence describing voice/music balance inferred from LUFS and tone",
  "captionStyleDetected": "short label of subtitle style visible",
  "dominantColors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "recommendedPalette": {
    "skyTop": "#hex",
    "skyMid": "#hex",
    "horizon": "#hex",
    "ground": "#hex",
    "ink": "#hex",
    "surface": "#hex",
    "accent": "#hex",
    "highlightWord": "#hex"
  },
  "steppedMotion": true,
  "cadenceFps": 24,
  "musicMood": "ambient",
  "promptDirective": "1 sentence creative art direction prompt for generating matching stories"
}`;

  const models = ["gemini-3-flash-preview", "gemini-flash-latest"];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType: "image/jpeg",
                      data: b64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (!res.ok) {
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) continue;
      const cleaned = raw
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      return { data: JSON.parse(cleaned) as VisionStylePayload };
    } catch {
      // try next model
    }
  }

  return {
    data: null,
    warning: "Gemini Vision unavailable; used local FFmpeg telemetry + heuristic style analyzer.",
  };
}

function isValidStyleId(val: unknown): val is AnimationStyleId {
  return (
    typeof val === "string" &&
    [
      "auto_story",
      "paper_cutout",
      "3d_clay",
      "cartoon_90s",
      "comic_3d",
      "rubber_hose",
    ].includes(val)
  );
}

export async function analyzeReferenceFolder(params?: {
  folderPath?: string;
  name?: string;
  useVision?: boolean;
}): Promise<FolderAnalysisResult> {
  const absFolder = resolveSafeReferenceFolder(params?.folderPath);
  const scanId = `ref_${crypto.randomUUID().slice(0, 8)}`;
  const previewDir = path.join(getStorageRoot(), "styles", scanId);
  fs.mkdirSync(previewDir, { recursive: true });

  const entries = fs
    .readdirSync(absFolder, { withFileTypes: true })
    .filter((d) => d.isFile() && VIDEO_EXTS.has(path.extname(d.name).toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 12);

  if (entries.length === 0) {
    throw new Error(`No supported video files (.mp4/.mov/.webm/.mkv) found in ${absFolder}`);
  }

  const warnings: string[] = [];
  const breakdowns: ReferenceVideoBreakdown[] = [];
  let usedVision = false;
  let primaryVisionData: VisionStylePayload | null = null;

  for (let i = 0; i < entries.length; i++) {
    const fileName = entries[i].name;
    const absFile = path.join(absFolder, fileName);
    const telem = await probeVideoTelemetry(absFile);
    const stats = await measureCutsAndLoudness(absFile, telem.durationSec);

    const previewAbs = path.join(previewDir, `ref-${i + 1}.jpg`);
    const hasPreview = await extractContactSheet(absFile, telem.durationSec, previewAbs);
    const previewRel = hasPreview ? toStorageRelative(previewAbs) : undefined;

    const heuristic = heuristicClassifyVideo({
      fileName,
      fps: telem.fps,
      cutCount: stats.cutCount,
      avgShotSec: stats.avgShotSec,
      loudnessLufs: stats.loudnessLufs,
      loudnessRangeLu: stats.loudnessRangeLu,
    });

    let visionData: VisionStylePayload | null = null;
    if (params?.useVision !== false && hasPreview) {
      const vRes = await analyzeContactSheetWithGemini({
        contactSheetPath: previewAbs,
        fileName,
        fps: telem.fps,
        durationSec: telem.durationSec,
        cutCount: stats.cutCount,
        avgShotSec: stats.avgShotSec,
        loudnessLufs: stats.loudnessLufs,
      });
      if (vRes.data) {
        visionData = vRes.data;
        usedVision = true;
        if (!primaryVisionData) primaryVisionData = vRes.data;
      } else if (vRes.warning && !warnings.includes(vRes.warning)) {
        warnings.push(vRes.warning);
      }
    }

    const detectedStyle = isValidStyleId(visionData?.detectedStyle)
      ? visionData!.detectedStyle
      : heuristic.detectedStyle;

    breakdowns.push({
      fileName,
      relativePath: path.relative(process.cwd(), absFile).replace(/\\/g, "/"),
      durationSec: telem.durationSec,
      width: telem.width,
      height: telem.height,
      fps: telem.fps,
      cutCount: stats.cutCount,
      avgShotSec: stats.avgShotSec,
      loudnessLufs: stats.loudnessLufs,
      loudnessRangeLu: stats.loudnessRangeLu,
      previewImageRel: previewRel,
      detectedStyle,
      mediumLabel: visionData?.mediumLabel || heuristic.mediumLabel,
      visualSummary: visionData?.visualSummary || heuristic.visualSummary,
      motionSummary: visionData?.motionSummary || heuristic.motionSummary,
      audioSummary: visionData?.audioSummary || heuristic.audioSummary,
      captionStyleDetected:
        visionData?.captionStyleDetected || heuristic.captionStyleDetected,
      dominantColors:
        visionData?.dominantColors && visionData.dominantColors.length > 0
          ? visionData.dominantColors
          : heuristic.dominantColors,
    });
  }

  // Pick dominant style (excluding generic fallback if specialized styles appeared)
  const counts = new Map<AnimationStyleId, number>();
  for (const b of breakdowns) {
    counts.set(b.detectedStyle, (counts.get(b.detectedStyle) ?? 0) + 1);
  }
  const sortedStyles = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const topKind =
    sortedStyles.find(([k]) => k !== "auto_story")?.[0] ?? sortedStyles[0][0];

  const basePreset =
    STYLE_PRESETS[
      (topKind === "custom_reference" ? "paper_cutout" : topKind) as Exclude<
        AnimationStyleId,
        "custom_reference"
      >
    ];

  const avgCutSec = Number(
    (
      breakdowns.reduce((acc, b) => acc + b.avgShotSec, 0) / breakdowns.length
    ).toFixed(2)
  );
  const avgLufs = Number(
    (
      breakdowns.reduce((acc, b) => acc + b.loudnessLufs, 0) / breakdowns.length
    ).toFixed(1)
  );

  const folderName = path.basename(absFolder);
  const customProfile: StyleProfile = {
    ...basePreset,
    id: `ref_${scanId}`,
    name: params?.name?.trim() || `Reference Mix: ${folderName}`,
    tagline: `Extracted from ${breakdowns.length} reference video(s) · avg ${avgCutSec}s cuts · ${avgLufs} LUFS`,
    styleKind: topKind,
    sourceFolder: path.relative(process.cwd(), absFolder).replace(/\\/g, "/") || absFolder,
    isBuiltin: false,
    analyzedAt: new Date().toISOString(),
    palette: {
      ...basePreset.palette,
      ...(primaryVisionData?.recommendedPalette ?? {}),
    },
    motion: {
      ...basePreset.motion,
      cutCadenceSec: avgCutSec,
      steppedMotion:
        primaryVisionData?.steppedMotion ?? basePreset.motion.steppedMotion,
      cadenceFps: primaryVisionData?.cadenceFps ?? basePreset.motion.cadenceFps,
    },
    audioProfile: {
      targetLufs: avgLufs,
      pacingNotes: breakdowns.map((b) => `${b.mediumLabel}: ${b.audioSummary}`).join(" | "),
      musicMood: primaryVisionData?.musicMood ?? basePreset.audioProfile.musicMood,
    },
    promptDirective:
      primaryVisionData?.promptDirective ||
      `Match the ${basePreset.name} reference craft: ${basePreset.promptDirective}`,
    videos: breakdowns,
  };

  // Also synthesize one clean reusable profile per distinct animation medium discovered in the folder
  const derivedProfiles: StyleProfile[] = [];
  const seenKinds = new Set<AnimationStyleId>();
  for (const b of breakdowns) {
    if (seenKinds.has(b.detectedStyle)) continue;
    seenKinds.add(b.detectedStyle);
    const kindPreset =
      STYLE_PRESETS[
        (b.detectedStyle === "custom_reference" ? "auto_story" : b.detectedStyle) as Exclude<
          AnimationStyleId,
          "custom_reference"
        >
      ];
    derivedProfiles.push({
      ...kindPreset,
      id: `ref_clip_${b.detectedStyle}_${scanId.slice(-4)}`,
      name: `${b.mediumLabel} (Ref)`,
      tagline: `${b.fileName.slice(0, 38)}... · ${b.cutCount} cuts · ${b.loudnessLufs} LUFS`,
      sourceFolder: customProfile.sourceFolder,
      isBuiltin: false,
      analyzedAt: customProfile.analyzedAt,
      motion: {
        ...kindPreset.motion,
        cutCadenceSec: b.avgShotSec,
      },
      audioProfile: {
        ...kindPreset.audioProfile,
        targetLufs: b.loudnessLufs,
        pacingNotes: b.audioSummary,
      },
      videos: [b],
    });
  }

  return {
    folderPath: absFolder,
    profile: customProfile,
    derivedProfiles,
    breakdowns,
    usedVision,
    warnings,
  };
}
