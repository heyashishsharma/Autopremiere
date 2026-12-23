import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveChromePath, resolveFfmpegPath, resolveFfprobePath } from "../binaries";
import { getStorageRoot, resolveStoragePath } from "../storage";
import type { AutopremiereVideoProps } from "../../remotion/types";
import type {
  AnimationStyleId,
  AspectFormat,
  ColorGradePreset,
  EditDecisionList,
  QualityPreset,
  RenderArtifact,
  StyleProfile,
  TimelineOverrides,
  VideoScript,
} from "../types";
import { resolveEffectiveStyleProfile } from "./style-presets";

const execFileAsync = promisify(execFile);

declare global {
  var __autopremiereRemotionBundle: string | undefined;
  var __autopremiereRemotionBundleMtime: number | undefined;
}

function getRemotionSourceMtimeMs(): number {
  const remotionDir = path.join(process.cwd(), "src", "remotion");
  let latest = 0;
  try {
    for (const file of fs.readdirSync(remotionDir)) {
      const st = fs.statSync(path.join(remotionDir, file));
      if (st.mtimeMs > latest) latest = st.mtimeMs;
    }
  } catch {
    return Date.now();
  }
  return latest;
}

async function startStorageAssetServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const root = getStorageRoot();
  const server = http.createServer((req, res) => {
    try {
      const reqPath = decodeURIComponent((req.url || "/").split("?")[0]).replace(
        /^\/+/,
        ""
      );
      const abs = resolveStoragePath(reqPath);
      if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const stat = fs.statSync(abs);
      const ext = path.extname(abs).toLowerCase();
      const mime =
        ext === ".mp4"
          ? "video/mp4"
          : ext === ".webm"
          ? "video/webm"
          : ext === ".png"
          ? "image/png"
          : ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : "application/octet-stream";

      const rangeHeader = req.headers.range;
      if (rangeHeader && (ext === ".mp4" || ext === ".webm")) {
        const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        if (match) {
          const start = Number.parseInt(match[1], 10);
          const end = match[2]
            ? Math.min(stat.size - 1, Number.parseInt(match[2], 10))
            : stat.size - 1;
          const chunkSize = Math.max(0, end - start + 1);
          res.writeHead(206, {
            "Content-Range": `bytes ${start}-${end}/${stat.size}`,
            "Accept-Ranges": "bytes",
            "Content-Length": chunkSize,
            "Content-Type": mime,
            "Access-Control-Allow-Origin": "*",
          });
          fs.createReadStream(abs, { start, end }).pipe(res);
          return;
        }
      }

      res.writeHead(200, {
        "Content-Type": mime,
        "Content-Length": stat.size,
        "Accept-Ranges": "bytes",
        "Access-Control-Allow-Origin": "*",
      });
      fs.createReadStream(abs).pipe(res);
    } catch {
      res.writeHead(403);
      res.end("Forbidden");
    }
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function getFfmpegGradeFilter(preset: ColorGradePreset): string | null {
  switch (preset) {
    case "cinematic_warm":
      return "eq=contrast=1.06:saturation=1.14,colorbalance=rs=0.04:gs=0.01:bs=-0.03";
    case "neutral_punch":
      return "eq=contrast=1.1:saturation=1.08:brightness=0.02";
    case "cyber_neon":
      return "eq=contrast=1.14:saturation=1.32,colorbalance=rs=-0.03:gs=0.02:bs=0.06";
    case "noir_contrast":
      return "eq=contrast=1.24:saturation=0.45:brightness=-0.02";
    default:
      return null;
  }
}

function qualityToCrf(quality: QualityPreset): number {
  switch (quality) {
    case "draft":
      return 26;
    case "high":
      return 16;
    default:
      return 20;
  }
}

async function getRemotionBundle(): Promise<string> {
  const latestSrcMtime = getRemotionSourceMtimeMs();
  const bundleDir = path.join(process.cwd(), "data", "remotion-bundle");
  const indexHtml = path.join(bundleDir, "index.html");
  const bundleMtime = fs.existsSync(indexHtml) ? fs.statSync(indexHtml).mtimeMs : 0;

  if (
    globalThis.__autopremiereRemotionBundle &&
    fs.existsSync(globalThis.__autopremiereRemotionBundle) &&
    bundleMtime >= latestSrcMtime
  ) {
    return globalThis.__autopremiereRemotionBundle;
  }

  const { bundle } = await import("@remotion/bundler");
  const entryPoint = path.join(process.cwd(), "src", "remotion", "index.ts");
  fs.mkdirSync(bundleDir, { recursive: true });

  const serveUrl = await bundle({
    entryPoint,
    outDir: bundleDir,
  });

  globalThis.__autopremiereRemotionBundle = serveUrl;
  globalThis.__autopremiereRemotionBundleMtime = Date.now();
  return serveUrl;
}

async function probeVideoDuration(ffprobeBin: string, filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync(
      ffprobeBin,
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { timeout: 8000 }
    );
    const parsed = Number.parseFloat(stdout.trim());
    return Number.isFinite(parsed) && parsed > 0 ? Number(parsed.toFixed(2)) : 0;
  } catch {
    return 0;
  }
}

export async function extractThumbnail(
  videoPath: string,
  outThumbPath: string,
  timestampSec = 1.2
): Promise<string | null> {
  const ffmpegBin = resolveFfmpegPath();
  try {
    await execFileAsync(
      ffmpegBin,
      [
        "-y",
        "-ss",
        String(timestampSec),
        "-i",
        videoPath,
        "-frames:v",
        "1",
        "-q:v",
        "2",
        outThumbPath,
      ],
      { timeout: 15000 }
    );
    return fs.existsSync(outThumbPath) ? outThumbPath : null;
  } catch {
    return null;
  }
}

async function renderFallbackFfmpegVideo(params: {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  quality: QualityPreset;
  colorGrade: ColorGradePreset;
  mixedAudioPath: string;
  editDir: string;
  outMp4Path: string;
}): Promise<void> {
  const ffmpegBin = resolveFfmpegPath();
  const crf = String(qualityToCrf(params.quality));
  const assFile = path.join(params.editDir, "captions.ass");
  const hasAss = fs.existsSync(assFile);
  const grade = getFfmpegGradeFilter(params.colorGrade);

  // Copy captions.ass into out dir temporarily so relative filename works cleanly on Windows FFmpeg
  const outDir = path.dirname(params.outMp4Path);
  const localAssName = "burn_captions.ass";
  const localAssPath = path.join(outDir, localAssName);
  if (hasAss) {
    fs.copyFileSync(assFile, localAssPath);
  }

  const vfParts: string[] = [
    `drawbox=x=60:y=140:w=${params.width - 120}:h=${params.height - 280}:color=0x0f172a@0.72:t=fill`,
  ];
  if (hasAss) {
    vfParts.push(`ass=${localAssName}`);
  }
  if (grade) {
    vfParts.push(grade);
  }

  await execFileAsync(
    ffmpegBin,
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=0x090d16:s=${params.width}x${params.height}:r=${params.fps}:d=${params.durationSec}`,
      "-i",
      params.mixedAudioPath,
      "-vf",
      vfParts.join(","),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      crf,
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-shortest",
      "-movflags",
      "+faststart",
      params.outMp4Path,
    ],
    { cwd: outDir, timeout: 120000 }
  );

  if (fs.existsSync(localAssPath)) {
    fs.unlinkSync(localAssPath);
  }
}

export async function renderJobComposition(params: {
  jobId: string;
  format: "9:16" | "16:9";
  script: VideoScript;
  edl: EditDecisionList;
  overrides: TimelineOverrides;
  quality: QualityPreset;
  colorGrade: ColorGradePreset;
  animationStyle?: AnimationStyleId;
  styleProfile?: StyleProfile | null;
  mixedAudioPath: string;
  editDir: string;
  renderDir: string;
  onProgress?: (pct: number, message: string) => void;
}): Promise<RenderArtifact> {
  const {
    format,
    script,
    edl,
    overrides,
    quality,
    colorGrade,
    animationStyle,
    styleProfile,
    mixedAudioPath,
    editDir,
    renderDir,
    onProgress,
  } = params;

  const effectiveStyle = resolveEffectiveStyleProfile(
    overrides.animationStyle ?? animationStyle,
    overrides.styleProfile ?? styleProfile
  );
  const resolvedCaptionStyle =
    overrides.captionStyle ||
    effectiveStyle.typography.captionVariant ||
    "bold_pop";

  fs.mkdirSync(renderDir, { recursive: true });
  const isVertical = format === "9:16";
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;
  const fps = 30;

  const durationSec = Math.min(
    60,
    Math.max(3, edl.editedDurationSec || script.totalDurationSec)
  );
  const durationInFrames = Math.min(1800, Math.max(90, Math.round(durationSec * fps)));
  const captions =
    overrides.customCaptions && overrides.customCaptions.length > 0
      ? overrides.customCaptions
      : edl.captions;

  const inputProps: AutopremiereVideoProps = {
    topic: script.topic,
    hookTitle: overrides.hookTitle || script.hookTitle,
    hookSubtitle: overrides.hookSubtitle || script.hookSubtitle,
    lowerThirdTitle: overrides.lowerThirdTitle || script.lowerThirdTitle,
    lowerThirdSubtitle: overrides.lowerThirdSubtitle || script.lowerThirdSubtitle,
    scenes: script.scenes,
    captions,
    captionsEnabled: overrides.captionsEnabled !== false,
    captionStyle: resolvedCaptionStyle,
    colorGrade: overrides.colorGrade || colorGrade,
    animationStyle: effectiveStyle.styleKind,
    styleProfile: effectiveStyle,
    durationInFrames,
    width,
    height,
  };

  const fileName = isVertical ? "reel.mp4" : "wide.mp4";
  const finalMp4Path = path.join(renderDir, fileName);
  const silentVideoPath = path.join(renderDir, `visual_${fileName}`);
  const ffmpegBin = resolveFfmpegPath();
  const ffprobeBin = resolveFfprobePath();
  let engineUsed: RenderArtifact["engine"] = "remotion+ffmpeg";

  const hasBroll = script.scenes.some((s) => Boolean(s.brollUrl));
  const assetServer = hasBroll ? await startStorageAssetServer() : null;
  const renderInputProps: AutopremiereVideoProps = assetServer
    ? {
        ...inputProps,
        scenes: inputProps.scenes.map((s) => ({
          ...s,
          brollUrl: s.brollUrl
            ? s.brollUrl.startsWith("http")
              ? s.brollUrl
              : `${assetServer.baseUrl}/${s.brollUrl}`
            : undefined,
        })),
      }
    : inputProps;

  try {
    onProgress?.(5, `Bundling Remotion composition (${format} ${width}x${height} @ ${fps}fps)...`);
    const serveUrl = await getRemotionBundle();
    const { renderFrames, renderMedia, selectComposition } = await import("@remotion/renderer");
    const compositionId = isVertical ? "AutopremiereVertical" : "AutopremiereWide";
    const browserExecutable = resolveChromePath();

    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps: renderInputProps as unknown as Record<string, unknown>,
      browserExecutable,
    });

    let lastPct = 0;
    onProgress?.(15, `Rendering ${durationInFrames} frames via Remotion + Chrome...`);
    try {
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        outputLocation: silentVideoPath,
        inputProps: renderInputProps as unknown as Record<string, unknown>,
        browserExecutable,
        crf: qualityToCrf(quality),
        muted: true,
        concurrency: 2,
        scale: quality === "draft" ? 0.5 : 1,
        onProgress: ({ progress }) => {
          const pct = Math.min(88, Math.round(15 + progress * 73));
          if (pct - lastPct >= 15) {
            lastPct = pct;
            onProgress?.(pct, `Remotion render ${Math.round(progress * 100)}%`);
          }
        },
      });
    } catch (renderMediaErr) {
      // If Remotion's bundled compositor ffmpeg binary fails (e.g. Windows sandbox DLL restriction),
      // render actual React frames via renderFrames() + Chrome and encode with ffmpeg-static.
      onProgress?.(
        20,
        `Switching to Remotion renderFrames + ffmpeg-static encoder (${
          renderMediaErr instanceof Error ? renderMediaErr.message.slice(0, 70) : "fallback"
        })...`
      );
      const framesDir = path.join(renderDir, `frames_${format.replace(":", "x")}`);
      if (fs.existsSync(framesDir)) {
        fs.rmSync(framesDir, { recursive: true, force: true });
      }
      fs.mkdirSync(framesDir, { recursive: true });

      await renderFrames({
        composition,
        serveUrl,
        outputDir: framesDir,
        inputProps: renderInputProps as unknown as Record<string, unknown>,
        browserExecutable,
        imageFormat: "jpeg",
        jpegQuality: quality === "high" ? 95 : quality === "draft" ? 80 : 90,
        muted: true,
        concurrency: 2,
        scale: quality === "draft" ? 0.5 : 1,
        onStart: () => {},
        onFrameUpdate: (framesRendered) => {
          const pct = Math.min(84, Math.round(20 + (framesRendered / durationInFrames) * 64));
          if (pct - lastPct >= 15) {
            lastPct = pct;
            onProgress?.(pct, `Remotion frame capture ${framesRendered}/${durationInFrames}`);
          }
        },
      });

      const files = fs
        .readdirSync(framesDir)
        .filter((f) => f.endsWith(".jpeg") || f.endsWith(".jpg") || f.endsWith(".png"))
        .sort();
      if (files.length === 0) {
        throw new Error("renderFrames produced 0 image frames");
      }
      const firstMatch = files[0].match(/^(.*?)(\d+)\.(jpeg|jpg|png)$/);
      const padDigits = firstMatch ? firstMatch[2].length : 3;
      const prefix = firstMatch ? firstMatch[1] : "element-";
      const ext = firstMatch ? firstMatch[3] : "jpeg";
      const inputPattern = path.join(framesDir, `${prefix}%0${padDigits}d.${ext}`);

      onProgress?.(86, `Encoding ${files.length} Remotion frames with ffmpeg-static...`);
      await execFileAsync(
        ffmpegBin,
        [
          "-y",
          "-framerate",
          String(fps),
          "-start_number",
          "0",
          "-i",
          inputPattern,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          String(qualityToCrf(quality)),
          "-pix_fmt",
          "yuv420p",
          silentVideoPath,
        ],
        { timeout: 120000 }
      );
      fs.rmSync(framesDir, { recursive: true, force: true });
    }

    onProgress?.(90, "Muxing video-use ducked audio & normalizing MP4 stream...");
    await execFileAsync(
      ffmpegBin,
      [
        "-y",
        "-i",
        silentVideoPath,
        "-i",
        mixedAudioPath,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        finalMp4Path,
      ],
      { timeout: 60000 }
    );

    if (fs.existsSync(silentVideoPath)) {
      fs.unlinkSync(silentVideoPath);
    }
  } catch (err) {
    engineUsed = "ffmpeg+hyperframes";
    onProgress?.(
      55,
      `Remotion headless fallback triggered (${
        err instanceof Error ? err.message.slice(0, 90) : "fallback"
      }); rendering direct FFmpeg H.264 + ASS burn-in...`
    );
    await renderFallbackFfmpegVideo({
      width,
      height,
      fps,
      durationSec,
      quality,
      colorGrade: inputProps.colorGrade,
      mixedAudioPath,
      editDir,
      outMp4Path: finalMp4Path,
    });
  } finally {
    if (assetServer) {
      await assetServer.close();
    }
  }

  const stat = fs.statSync(finalMp4Path);
  const actualDuration = (await probeVideoDuration(ffprobeBin, finalMp4Path)) || durationSec;
  onProgress?.(100, `Exported ${fileName} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);

  return {
    format,
    fileName,
    relativePath: `renders/${params.jobId}/${fileName}`,
    sizeBytes: stat.size,
    width: quality === "draft" && engineUsed === "remotion+ffmpeg" ? Math.round(width * 0.5) : width,
    height: quality === "draft" && engineUsed === "remotion+ffmpeg" ? Math.round(height * 0.5) : height,
    fps,
    durationSec: actualDuration,
    quality,
    engine: engineUsed,
    renderedAt: new Date().toISOString(),
  };
}

export async function renderRequestedFormats(params: {
  jobId: string;
  aspectFormat: AspectFormat;
  script: VideoScript;
  edl: EditDecisionList;
  overrides: TimelineOverrides;
  quality: QualityPreset;
  colorGrade: ColorGradePreset;
  animationStyle?: AnimationStyleId;
  styleProfile?: StyleProfile | null;
  mixedAudioPath: string;
  editDir: string;
  renderDir: string;
  onProgress?: (pct: number, message: string) => void;
}): Promise<{ renders: RenderArtifact[]; thumbnailRelativePath?: string }> {
  const formatsToRender: Array<"9:16" | "16:9"> =
    params.aspectFormat === "both"
      ? ["9:16", "16:9"]
      : [params.aspectFormat];

  const renders: RenderArtifact[] = [];
  for (let i = 0; i < formatsToRender.length; i++) {
    const fmt = formatsToRender[i];
    const artifact = await renderJobComposition({
      ...params,
      format: fmt,
      onProgress: (pct, msg) => {
        const scaled = Math.round(((i + pct / 100) / formatsToRender.length) * 100);
        params.onProgress?.(scaled, `[${fmt}] ${msg}`);
      },
    });
    renders.push(artifact);
  }

  let thumbnailRelativePath: string | undefined;
  if (renders.length > 0) {
    const primaryFile = path.join(params.renderDir, renders[0].fileName);
    const thumbAbs = path.join(params.renderDir, "thumbnail.jpg");
    const extracted = await extractThumbnail(primaryFile, thumbAbs, 1.2);
    if (extracted) {
      thumbnailRelativePath = `renders/${params.jobId}/thumbnail.jpg`;
    }
  }

  return { renders, thumbnailRelativePath };
}
