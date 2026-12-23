import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getEnvValue } from "./env";
import type { EngineDiagnostic } from "./types";

const execFileAsync = promisify(execFile);

function findRemotionFfmpeg(binaryName: "ffmpeg.exe" | "ffprobe.exe" | "ffmpeg" | "ffprobe"): string | null {
  const candidates = [
    path.join(process.cwd(), "node_modules", "@remotion", "compositor-win32-x64-msvc", binaryName),
    path.join(process.cwd(), "node_modules", "@remotion", "compositor-linux-x64-gnu", binaryName),
    path.join(process.cwd(), "node_modules", "@remotion", "compositor-darwin-arm64", binaryName),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function resolveFfmpegPath(): string {
  const configured = getEnvValue("FFMPEG_PATH");
  if (configured && fs.existsSync(configured)) return configured;

  const staticBin = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
  );
  if (fs.existsSync(staticBin)) return staticBin;

  const remotionFfmpeg = findRemotionFfmpeg(process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  if (remotionFfmpeg) return remotionFfmpeg;

  return "ffmpeg";
}

export function resolveFfprobePath(): string {
  const configured = getEnvValue("FFPROBE_PATH");
  if (configured && fs.existsSync(configured)) return configured;

  const platformDir =
    process.platform === "win32"
      ? "win32"
      : process.platform === "darwin"
      ? "darwin"
      : "linux";
  const archDir = process.arch === "arm64" ? "arm64" : "x64";
  const staticProbe = path.join(
    process.cwd(),
    "node_modules",
    "ffprobe-static",
    "bin",
    platformDir,
    archDir,
    process.platform === "win32" ? "ffprobe.exe" : "ffprobe"
  );
  if (fs.existsSync(staticProbe)) return staticProbe;

  const remotionFfprobe = findRemotionFfmpeg(process.platform === "win32" ? "ffprobe.exe" : "ffprobe");
  if (remotionFfprobe) return remotionFfprobe;

  return "ffprobe";
}

export function resolvePythonBin(): string {
  return getEnvValue("PYTHON_BIN", "python");
}

export function resolveAutoclipPath(): string {
  const configured = getEnvValue("AUTOCLIP_BIN");
  if (configured && fs.existsSync(configured)) return configured;

  const uvToolBin = path.join(
    os.homedir(),
    ".local",
    "bin",
    process.platform === "win32" ? "autoclip.exe" : "autoclip"
  );
  if (fs.existsSync(uvToolBin)) return uvToolBin;

  return process.platform === "win32" ? "autoclip.exe" : "autoclip";
}

export function resolveChromePath(): string | undefined {
  const configured = getEnvValue("CHROME_EXECUTABLE_PATH");
  if (configured && fs.existsSync(configured)) return configured;

  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];

  return candidates.find((p) => fs.existsSync(p));
}

export async function runEngineDiagnostics(): Promise<EngineDiagnostic[]> {
  const diagnostics: EngineDiagnostic[] = [];

  // 1. Node.js
  diagnostics.push({
    name: "Node.js Runtime",
    available: true,
    versionOrPath: process.version,
    details: `Platform ${process.platform} (${process.arch}) with built-in node:sqlite`,
  });

  // 2. FFmpeg
  const ffmpegPath = resolveFfmpegPath();
  try {
    const { stdout } = await execFileAsync(ffmpegPath, ["-version"], { timeout: 5000 });
    const firstLine = stdout.split(/\r?\n/)[0] ?? "ffmpeg ready";
    diagnostics.push({
      name: "FFmpeg Encoder",
      available: true,
      versionOrPath: ffmpegPath,
      details: firstLine,
    });
  } catch (err) {
    diagnostics.push({
      name: "FFmpeg Encoder",
      available: false,
      versionOrPath: ffmpegPath,
      details: err instanceof Error ? err.message : "FFmpeg executable not found",
    });
  }

  // 3. FFprobe
  const ffprobePath = resolveFfprobePath();
  try {
    const { stdout } = await execFileAsync(ffprobePath, ["-version"], { timeout: 5000 });
    const firstLine = stdout.split(/\r?\n/)[0] ?? "ffprobe ready";
    diagnostics.push({
      name: "FFprobe Inspector",
      available: true,
      versionOrPath: ffprobePath,
      details: firstLine,
    });
  } catch (err) {
    diagnostics.push({
      name: "FFprobe Inspector",
      available: false,
      versionOrPath: ffprobePath,
      details: err instanceof Error ? err.message : "FFprobe not found",
    });
  }

  // 4. Python & video-use pipeline
  const pyBin = resolvePythonBin();
  const videoUseScript = path.join(process.cwd(), "python", "video_use", "processor.py");
  try {
    const { stdout, stderr } = await execFileAsync(pyBin, ["--version"], { timeout: 5000 });
    const pyVer = (stdout || stderr).trim();
    diagnostics.push({
      name: "Python / video-use",
      available: fs.existsSync(videoUseScript),
      versionOrPath: `${pyVer} (${videoUseScript})`,
      details: fs.existsSync(videoUseScript)
        ? "Silence/filler trimming, ASS karaoke subtitles, ducking & color grading ready"
        : "processor.py missing",
    });
  } catch (err) {
    diagnostics.push({
      name: "Python / video-use",
      available: false,
      versionOrPath: pyBin,
      details: err instanceof Error ? err.message : "Python not found",
    });
  }

  // 5. Remotion & HyperFrames
  const remotionPkg = path.join(process.cwd(), "node_modules", "remotion", "package.json");
  const hyperframesPkg = path.join(process.cwd(), "node_modules", "hyperframes", "package.json");
  diagnostics.push({
    name: "Remotion Engine",
    available: fs.existsSync(remotionPkg),
    versionOrPath: remotionPkg,
    details: fs.existsSync(remotionPkg)
      ? "Remotion Player + @remotion/renderer + @remotion/captions installed"
      : "Remotion packages not installed",
  });
  diagnostics.push({
    name: "HyperFrames SDK & CLI",
    available: fs.existsSync(hyperframesPkg),
    versionOrPath: hyperframesPkg,
    details: fs.existsSync(hyperframesPkg)
      ? "@hyperframes/sdk, @hyperframes/core, @hyperframes/player installed"
      : "HyperFrames packages not installed",
  });

  // 6. Chrome / Browser-Use Broker
  const chromePath = resolveChromePath();
  diagnostics.push({
    name: "Browser-Use / Headless Chrome",
    available: Boolean(chromePath),
    versionOrPath: chromePath ?? "Not detected",
    details: chromePath
      ? "Available for Remotion headless frame capture and autonomous browser publishing"
      : "Set CHROME_EXECUTABLE_PATH in settings",
  });

  // 7. AutoClip CLI & MCP (highlight / kinetic template toolkit)
  const autoclipBin = resolveAutoclipPath();
  try {
    const { stdout, stderr } = await execFileAsync(autoclipBin, ["--version"], { timeout: 5000 });
    const ver = (stdout || stderr).trim() || "autoclip ready";
    diagnostics.push({
      name: "AutoClip CLI / MCP",
      available: true,
      versionOrPath: `${ver} (${autoclipBin})`,
      details: "Local clipping, portrait speaker-tracking, and dynamic template toolkit ready",
    });
  } catch (err) {
    diagnostics.push({
      name: "AutoClip CLI / MCP",
      available: false,
      versionOrPath: autoclipBin,
      details: err instanceof Error ? err.message : "AutoClip CLI not found",
    });
  }

  return diagnostics;
}
