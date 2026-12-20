import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { openComposition } from "@hyperframes/sdk";
import { resolveFfmpegPath, resolveFfprobePath } from "../binaries";
import type { AspectFormat, VideoScript } from "../types";

const execFileAsync = promisify(execFile);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSceneSubComposition(params: {
  sceneId: string;
  title: string;
  narration: string;
  characterRole: string;
  environment: string;
  accentColor: string;
  gradA: string;
  gradB: string;
  durationSec: number;
  width: number;
  height: number;
}): string {
  const isWide = params.width > params.height;
  const horizonY = Math.round(params.height * 0.68);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${params.width}, height=${params.height}" />
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${params.width}px; height: ${params.height}px; overflow: hidden; background: transparent; font-family: Inter, system-ui, sans-serif; }
      #root {
        width: 100%; height: 100%;
        background: linear-gradient(180deg, ${params.gradA} 0%, ${params.gradB} 68%, #05070c 100%);
        color: #f8fafc; position: relative;
      }
      .scene-svg { position: absolute; inset: 0; width: 100%; height: 100%; }
      .story-tag {
        position: absolute; top: ${isWide ? 42 : 74}px; left: 48px;
        padding: 10px 18px; border-radius: 9999px; border: 1px solid ${params.accentColor};
        color: ${params.accentColor}; background: rgba(5,8,18,0.65); font-size: 20px; font-weight: 700;
      }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="${params.sceneId}" data-start="0" data-duration="${params.durationSec}" data-width="${params.width}" data-height="${params.height}">
      <svg class="scene-svg" viewBox="0 0 ${params.width} ${params.height}" preserveAspectRatio="xMidYMid slice">
        <circle cx="${Math.round(params.width * 0.68)}" cy="${Math.round(params.height * 0.28)}" r="120" fill="${params.accentColor}" opacity="0.25" />
        <rect x="0" y="${horizonY}" width="${params.width}" height="${params.height - horizonY}" fill="#050814" />
        <g transform="translate(${Math.round(params.width * 0.5)}, ${Math.round(params.height * 0.61)}) scale(${isWide ? 1.5 : 2.1})">
          <ellipse cx="0" cy="148" rx="58" ry="12" fill="#020617" opacity="0.55" />
          <rect x="-26" y="-30" width="52" height="90" rx="16" fill="${params.accentColor}" />
          <rect x="-20" y="56" width="16" height="82" rx="8" fill="#1e293b" />
          <rect x="4" y="56" width="16" height="82" rx="8" fill="#334155" />
          <circle cx="0" cy="-66" r="28" fill="#f1c27d" />
          <path d="M-29 -70 C-30 -98 30 -98 29 -70 Z" fill="#0f172a" />
        </g>
      </svg>
      <div class="story-tag">${escapeHtml(params.characterRole)} · ${escapeHtml(params.environment.replace(/_/g, " "))}</div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["${params.sceneId}"] = { seek: function() {}, duration: function() { return ${params.durationSec}; } };
    </script>
  </body>
</html>
`;
}

export async function generateHyperframesComposition(params: {
  script: VideoScript;
  format: AspectFormat;
  hyperframesDir: string;
  hookTitleOverride?: string;
  lowerThirdOverride?: string;
}): Promise<{
  htmlPath: string;
  lintPassed: boolean;
  lintSummary: string;
  elementCount: number;
}> {
  const { script, format, hyperframesDir } = params;
  const compDir = path.join(hyperframesDir, "compositions");
  fs.mkdirSync(compDir, { recursive: true });

  const isWide = format === "16:9";
  const resolution = isWide ? "landscape" : "portrait";
  const width = isWide ? 1920 : 1080;
  const height = isWide ? 1080 : 1920;

  const hookTitle = params.hookTitleOverride || script.hookTitle;
  const lowerThirdTitle = params.lowerThirdOverride || script.lowerThirdTitle;

  const sceneRefs: string[] = [];
  for (const scene of script.scenes) {
    const subId = `scene-${scene.index + 1}`;
    const subFile = `${subId}.html`;
    fs.writeFileSync(
      path.join(compDir, subFile),
      buildSceneSubComposition({
        sceneId: subId,
        title: scene.title,
        narration: scene.narration,
        characterRole: scene.visuals?.characterRole || "Traveler",
        environment: scene.visuals?.environment || "city_night",
        accentColor: scene.accentColor,
        gradA: scene.bgGradient[0],
        gradB: scene.bgGradient[1],
        durationSec: scene.durationSec,
        width,
        height,
      }),
      "utf8"
    );
    sceneRefs.push(
      `      <div id="${subId}" class="clip" data-composition-id="${subId}" data-composition-src="compositions/${subFile}" data-start="${scene.startSec}" data-duration="${scene.durationSec}" data-track-index="0"></div>`
    );
  }

  fs.writeFileSync(
    path.join(hyperframesDir, "hyperframes.json"),
    JSON.stringify({ resolution, fps: 30, entry: "index.html" }, null, 2),
    "utf8"
  );

  const rawHtml = `<!doctype html>
<html lang="en" data-resolution="${resolution}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        margin: 0;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: #060911;
        color: #f8fafc;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      #root {
        position: relative;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
      }
      #hook-title {
        position: absolute;
        top: ${isWide ? 90 : 190}px;
        left: 60px;
        right: 60px;
        z-index: 20;
        padding: 26px 34px;
        border-radius: 22px;
        background: rgba(9, 13, 22, 0.9);
        border: 2px solid #38bdf8;
        font-size: ${isWide ? 44 : 50}px;
        font-weight: 900;
        line-height: 1.1;
      }
      #lower-third-title {
        position: absolute;
        bottom: ${isWide ? 64 : 180}px;
        left: 60px;
        z-index: 25;
        padding: 16px 26px;
        border-radius: 16px;
        background: rgba(9, 13, 22, 0.86);
        border-left: 5px solid #38bdf8;
        font-size: 26px;
        font-weight: 800;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${script.totalDurationSec}"
      data-width="${width}"
      data-height="${height}"
    >
${sceneRefs.join("\n")}
      <div id="hook-title" class="clip" data-start="0" data-duration="3" data-track-index="1">${escapeHtml(hookTitle)}</div>
      <div id="lower-third-title" class="clip" data-start="1" data-duration="${Math.max(2, script.totalDurationSec - 1)}" data-track-index="2">${escapeHtml(lowerThirdTitle)}</div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = typeof gsap !== "undefined" ? gsap.timeline({ paused: true }) : { seek: function() {} };
      if (typeof gsap !== "undefined") {
        tl.fromTo("#hook-title", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0);
        tl.fromTo("#lower-third-title", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.35, ease: "power3.out" }, 1.0);
      }
      window.__timelines["main"] = tl;
      if (typeof tl.seek === "function") tl.seek(0);
    </script>
  </body>
</html>
`;

  let finalHtml = rawHtml;
  let elementCount = 0;
  try {
    const comp = await openComposition(rawHtml, { history: false });
    elementCount = comp.getElements().length;
    finalHtml = comp.serialize();
  } catch {
    finalHtml = rawHtml;
  }

  const htmlPath = path.join(hyperframesDir, "index.html");
  fs.writeFileSync(htmlPath, finalHtml, "utf8");

  let lintPassed = true;
  let lintSummary = "HyperFrames composition serialized";
  try {
    const cliBin = path.join(
      process.cwd(),
      "node_modules",
      "hyperframes",
      "bin",
      "hyperframes.mjs"
    );
    if (fs.existsSync(cliBin)) {
      const { stdout } = await execFileAsync(
        process.execPath,
        [cliBin, "lint", hyperframesDir],
        {
          timeout: 12000,
          env: {
            ...process.env,
            HYPERFRAMES_FFMPEG_PATH: resolveFfmpegPath(),
            HYPERFRAMES_FFPROBE_PATH: resolveFfprobePath(),
            HOME: path.join(process.cwd(), "data"),
            USERPROFILE: path.join(process.cwd(), "data"),
          },
        }
      );
      lintSummary =
        stdout.trim().split(/\r?\n/).slice(-2).join(" | ") || "0 errors";
    }
  } catch (err) {
    lintPassed = false;
    lintSummary =
      err instanceof Error ? err.message.slice(0, 200) : "Lint warning";
  }

  return {
    htmlPath,
    lintPassed,
    lintSummary,
    elementCount,
  };
}
