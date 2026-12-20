import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { openComposition } from "@hyperframes/sdk";
import { resolveChromePath, resolveFfmpegPath, resolveFfprobePath } from "../binaries";
import { resolveStoragePath } from "../storage";
import type { AspectFormat, CaptionWord, StoryboardScene, VideoScript } from "../types";

const execFileAsync = promisify(execFile);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildGsapCharacterAndEnvSvg(
  scene: StoryboardScene,
  width: number,
  height: number
): string {
  const v = scene.visuals;
  const env = v?.environment ?? "city_night";
  const accent = scene.accentColor || "#38bdf8";
  const jacket = v?.jacketColor || "#0284c7";
  const hair = v?.hairColor || "#1e293b";
  const skin = v?.skinTone || "#f1c27d";
  const horizonY = Math.round(height * 0.68);
  const isWide = width > height;
  const charScale = isWide ? 1.55 : 2.15;
  const charY = Math.round(height * (isWide ? 0.59 : 0.62));
  const id = `s${scene.index + 1}`;

  let envSpecific = "";
  if (env === "airport_terminal") {
    envSpecific = `
      <g id="${id}-plane" transform="translate(${Math.round(width * 0.2)}, ${Math.round(height * 0.42)}) rotate(-12)">
        <path d="M-45 0 L35 -8 L55 0 L35 8 Z" fill="#e2e8f0" />
        <path d="M-8 -4 L-26 -28 L-10 -28 L12 -4 Z" fill="#cbd5e1" />
        <path d="M-38 -2 L-48 -18 L-34 -18 L-28 -2 Z" fill="${accent}" />
      </g>
      <rect x="0" y="${horizonY}" width="${width}" height="${height - horizonY}" fill="#0f172a" />
      <line x1="0" y1="${horizonY}" x2="${width}" y2="${horizonY}" stroke="${accent}" stroke-opacity="0.4" stroke-width="3" />
    `;
  } else if (env === "ocean_horizon") {
    envSpecific = `
      <rect x="${Math.round(width * 0.14)}" y="${horizonY - 165}" width="32" height="175" fill="#e2e8f0" />
      <circle cx="${Math.round(width * 0.155)}" cy="${horizonY - 175}" r="14" fill="#fde047" />
      <polygon id="${id}-beam" points="${Math.round(width * 0.155)},${horizonY - 175} ${width},${horizonY - 220} ${width},${horizonY - 80}" fill="#fde047" opacity="0.16" />
      <path id="${id}-wave" d="M-60 ${horizonY} Q${width * 0.25} ${horizonY - 22} ${width * 0.5} ${horizonY} T${width + 60} ${horizonY} L${width + 60} ${height} L-60 ${height} Z" fill="#0f4c5c" />
    `;
  } else if (env === "tech_lab") {
    envSpecific = `
      <circle id="${id}-ring" cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.42)}" r="${Math.round(Math.min(width, height) * 0.3)}" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="22 14" />
      <rect x="0" y="${horizonY}" width="${width}" height="${height - horizonY}" fill="#050814" />
      <line x1="0" y1="${horizonY}" x2="${width}" y2="${horizonY}" stroke="#818cf8" stroke-opacity="0.5" stroke-width="3" />
    `;
  } else {
    envSpecific = `
      <rect x="${Math.round(width * 0.12)}" y="${horizonY - 260}" width="${Math.round(width * 0.14)}" height="260" fill="#0b1120" />
      <rect x="${Math.round(width * 0.35)}" y="${horizonY - 320}" width="${Math.round(width * 0.16)}" height="320" fill="#0f172a" />
      <rect x="${Math.round(width * 0.68)}" y="${horizonY - 280}" width="${Math.round(width * 0.15)}" height="280" fill="#0b1120" />
      <rect x="0" y="${horizonY}" width="${width}" height="${height - horizonY}" fill="#060913" />
      <rect id="${id}-streak" x="-160" y="${horizonY + 26}" width="150" height="6" rx="3" fill="${accent}" opacity="0.75" />
    `;
  }

  return `
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;">
      <defs>
        <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${scene.bgGradient[0]}" />
          <stop offset="68%" stop-color="${scene.bgGradient[1]}" />
          <stop offset="100%" stop-color="#05070c" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${id}-sky)" />
      <circle cx="${Math.round(width * 0.68)}" cy="${Math.round(height * 0.27)}" r="130" fill="${accent}" opacity="0.22" />
      <circle cx="${Math.round(width * 0.68)}" cy="${Math.round(height * 0.27)}" r="42" fill="${accent}" opacity="0.82" />
      <g id="${id}-cloud" opacity="0.18">
        <ellipse cx="${Math.round(width * 0.3)}" cy="${Math.round(height * 0.2)}" rx="130" ry="34" fill="#ffffff" />
      </g>
      ${envSpecific}
      <g id="${id}-char" transform="translate(${Math.round(width * 0.45)}, ${charY}) scale(${charScale})">
        <ellipse cx="0" cy="148" rx="60" ry="13" fill="#020617" opacity="0.55" />
        <g id="${id}-torso">
          <g id="${id}-arm-back" transform="translate(-14, -18)">
            <rect x="-9" y="0" width="18" height="66" rx="9" fill="${jacket}" opacity="0.82" />
            <circle cx="0" cy="70" r="9" fill="${skin}" />
          </g>
          <g id="${id}-leg-l" transform="translate(-14, 56)">
            <rect x="-11" y="0" width="22" height="82" rx="10" fill="#1e293b" />
          </g>
          <g id="${id}-leg-r" transform="translate(14, 56)">
            <rect x="-11" y="0" width="22" height="82" rx="10" fill="#334155" />
          </g>
          <rect x="-28" y="-32" width="56" height="94" rx="18" fill="${jacket}" />
          <g id="${id}-head" transform="translate(0, -68)">
            <rect x="-9" y="24" width="18" height="18" rx="6" fill="${skin}" />
            <circle cx="0" cy="0" r="30" fill="${skin}" />
            <path d="M-31 -4 C-32 -34 32 -34 31 -4 C24 -18 -18 -20 -31 -4 Z" fill="${hair}" />
            <circle cx="10" cy="-2" r="4" fill="#0f172a" />
            <circle cx="22" cy="-2" r="4" fill="#0f172a" />
          </g>
          <g id="${id}-arm-front" transform="translate(14, -18)">
            <rect x="-9" y="0" width="18" height="66" rx="9" fill="${jacket}" />
            <circle cx="0" cy="70" r="9" fill="${skin}" />
          </g>
        </g>
      </g>
    </svg>
  `;
}

function buildSceneTemplateHtml(params: {
  scene: StoryboardScene;
  width: number;
  height: number;
  copiedBrollRelative?: string;
}): string {
  const { scene, width, height, copiedBrollRelative } = params;
  const subId = `scene-${scene.index + 1}`;
  const sid = `s${scene.index + 1}`;
  const dur = Math.max(1.5, scene.durationSec);
  const cam = scene.visuals?.cameraMotion ?? "push_in";
  const isMoving =
    scene.visuals?.characterAction === "walking" ||
    scene.visuals?.characterAction === "running";

  const brollTag = copiedBrollRelative
    ? copiedBrollRelative.endsWith(".mp4")
      ? `<video id="${sid}-broll" class="hf-broll" src="${copiedBrollRelative}" muted data-start="0" data-duration="${dur}"></video>`
      : `<img id="${sid}-broll" class="hf-broll" src="${copiedBrollRelative}" alt="${escapeHtml(scene.title)}" />`
    : "";

  const camFrom =
    cam === "pan_right"
      ? "{ scale: 1.07, x: -24, y: 0 }"
      : cam === "pan_left"
      ? "{ scale: 1.07, x: 24, y: 0 }"
      : cam === "crane_up"
      ? "{ scale: 1.06, x: 0, y: 20 }"
      : "{ scale: 1.0, x: 0, y: 0 }";

  const camTo =
    cam === "pan_right"
      ? `{ scale: 1.07, x: 24, y: 0, duration: ${dur}, ease: "power2.inOut" }`
      : cam === "pan_left"
      ? `{ scale: 1.07, x: -24, y: 0, duration: ${dur}, ease: "power2.inOut" }`
      : cam === "crane_up"
      ? `{ scale: 1.06, x: 0, y: -18, duration: ${dur}, ease: "power2.inOut" }`
      : `{ scale: 1.09, x: 0, y: 0, duration: ${dur}, ease: "power2.inOut" }`;

  const charMove = isMoving
    ? `
      tl.fromTo("#${sid}-char", { x: -75 }, { x: 95, duration: ${dur}, ease: "none" }, 0);
      tl.fromTo("#${sid}-leg-l", { rotation: -20 }, { rotation: 20, duration: 0.45, yoyo: true, repeat: ${Math.max(2, Math.floor(dur / 0.45))}, ease: "sine.inOut" }, 0);
      tl.fromTo("#${sid}-leg-r", { rotation: 20 }, { rotation: -20, duration: 0.45, yoyo: true, repeat: ${Math.max(2, Math.floor(dur / 0.45))}, ease: "sine.inOut" }, 0);
      tl.fromTo("#${sid}-arm-front", { rotation: -18 }, { rotation: 18, duration: 0.45, yoyo: true, repeat: ${Math.max(2, Math.floor(dur / 0.45))}, ease: "sine.inOut" }, 0);
      tl.fromTo("#${sid}-arm-back", { rotation: 18 }, { rotation: -18, duration: 0.45, yoyo: true, repeat: ${Math.max(2, Math.floor(dur / 0.45))}, ease: "sine.inOut" }, 0);
    `
    : `
      tl.fromTo("#${sid}-torso", { y: 0 }, { y: -6, duration: 1.1, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.1))}, ease: "sine.inOut" }, 0);
      tl.fromTo("#${sid}-arm-front", { rotation: -28 }, { rotation: -48, duration: 1.2, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.2))}, ease: "sine.inOut" }, 0);
    `;

  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #05070c;
      font-family: Inter, sans-serif;
    }
    .${sid}-camera {
      position: absolute;
      inset: 0;
      transform-origin: center center;
    }
    .hf-broll {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.45;
    }
    .${sid}-vignette {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(3,7,18,0.52) 0%, rgba(3,7,18,0.08) 32%, rgba(3,7,18,0.75) 100%);
      pointer-events: none;
    }
    .${sid}-chapter {
      position: absolute;
      top: ${width > height ? 40 : 68}px;
      left: 48px;
      padding: 8px 18px;
      border-radius: 9999px;
      background: rgba(5, 8, 18, 0.65);
      border: 1px solid ${scene.accentColor};
      color: #f8fafc;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
  </style>
  <div id="root" data-composition-id="${subId}" data-width="${width}" data-height="${height}">
    <div id="${sid}-cam" class="${sid}-camera">
      ${buildGsapCharacterAndEnvSvg(scene, width, height)}
      ${brollTag}
    </div>
    <div class="${sid}-vignette"></div>
    <div id="${sid}-badge" class="${sid}-chapter clip" data-start="0.1" data-duration="${Math.max(1, dur - 0.2)}">${escapeHtml(scene.title.toUpperCase())}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#${sid}-cam", ${camFrom}, ${camTo}, 0);
    tl.fromTo("#${sid}-cloud", { x: -30 }, { x: 80, duration: ${dur}, ease: "none" }, 0);
    tl.fromTo("#${sid}-head", { rotation: -2 }, { rotation: 3, duration: 1.4, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.4))}, ease: "sine.inOut" }, 0);
    ${charMove}
    if (document.getElementById("${sid}-plane")) {
      tl.fromTo("#${sid}-plane", { x: -80, y: 40 }, { x: ${Math.round(width * 0.65)}, y: -180, duration: ${dur}, ease: "power1.inOut" }, 0);
    }
    if (document.getElementById("${sid}-streak")) {
      tl.fromTo("#${sid}-streak", { x: -160 }, { x: ${width + 160}, duration: ${Math.min(2.2, dur)}, repeat: ${Math.max(1, Math.floor(dur / 2.2))}, ease: "none" }, 0);
    }
    if (document.getElementById("${sid}-ring")) {
      tl.fromTo("#${sid}-ring", { rotation: 0, transformOrigin: "50% 50%" }, { rotation: 180, duration: ${dur}, ease: "none" }, 0);
    }
    tl.fromTo("#${sid}-badge", { opacity: 0, filter: "blur(8px)", y: 12 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.28, ease: "power4.out" }, 0.1);
    window.__timelines["${subId}"] = tl;
  </script>
</template>
`;
}

function buildOverlaysTemplateHtml(params: {
  hookTitle: string;
  hookSubtitle: string;
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  totalDurationSec: number;
  width: number;
  height: number;
}): string {
  const isWide = params.width > params.height;
  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      font-family: Inter, sans-serif;
    }
    .ov-hook {
      position: absolute;
      top: ${isWide ? 96 : 155}px;
      left: 48px;
      right: 48px;
      padding: 22px 28px;
      border-radius: 22px;
      background: rgba(5, 8, 18, 0.72);
      border: 1.5px solid rgba(56, 189, 248, 0.6);
      color: #ffffff;
    }
    .ov-hook-sub {
      font-size: ${isWide ? 16 : 20}px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #38bdf8;
      margin-bottom: 6px;
    }
    .ov-hook-title {
      font-size: ${isWide ? 40 : 48}px;
      font-weight: 900;
      line-height: 1.08;
    }
    .ov-lt {
      position: absolute;
      bottom: ${isWide ? 175 : 345}px;
      left: 48px;
      padding: 12px 20px;
      border-radius: 14px;
      background: rgba(5, 8, 18, 0.68);
      border-left: 5px solid #38bdf8;
      color: #f8fafc;
    }
    .ov-lt-title { font-size: ${isWide ? 18 : 22}px; font-weight: 800; }
    .ov-lt-sub { font-size: ${isWide ? 14 : 16}px; color: #cbd5e1; }
  </style>
  <div id="root" data-composition-id="overlays" data-width="${params.width}" data-height="${params.height}">
    <div id="ov-hook-box" class="ov-hook clip" data-start="0" data-duration="3">
      <div class="ov-hook-sub">${escapeHtml(params.hookSubtitle)}</div>
      <div class="ov-hook-title" data-var-text="hookTitle">${escapeHtml(params.hookTitle)}</div>
    </div>
    <div id="ov-lt-box" class="ov-lt clip" data-start="1" data-duration="${Math.max(1.5, params.totalDurationSec - 1)}">
      <div class="ov-lt-title" data-var-text="lowerThirdTitle">${escapeHtml(params.lowerThirdTitle)}</div>
      <div class="ov-lt-sub">${escapeHtml(params.lowerThirdSubtitle)}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#ov-hook-box", { opacity: 0, filter: "blur(8px)", scale: 0.94 }, { opacity: 1, filter: "blur(0px)", scale: 1, duration: 0.3, ease: "power4.out" }, 0);
    tl.fromTo("#ov-hook-box", { opacity: 1, y: 0 }, { opacity: 0, y: -16, duration: 0.25, ease: "power3.in", immediateRender: false }, 2.7);
    tl.fromTo("#ov-lt-box", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.35, ease: "power4.out" }, 1.0);
    window.__timelines["overlays"] = tl;
  </script>
</template>
`;
}

function buildCaptionsTemplateHtml(params: {
  captions: CaptionWord[];
  totalDurationSec: number;
  width: number;
  height: number;
}): string {
  const isWide = params.width > params.height;
  const pairs: Array<{ id: string; text: string; start: number; dur: number }> = [];
  for (let i = 0; i < params.captions.length; i += 2) {
    const group = params.captions.slice(i, i + 2);
    if (group.length === 0) continue;
    const st = Number(group[0].startSec.toFixed(2));
    const en = Number(group[group.length - 1].endSec.toFixed(2));
    const dur = Math.max(0.25, Number((en - st).toFixed(2)));
    pairs.push({
      id: `cap-${i / 2 + 1}`,
      text: group.map((w) => w.word.toUpperCase()).join(" "),
      start: st,
      dur,
    });
  }

  const clipsMarkup = pairs
    .map(
      (p) =>
        `    <div id="${p.id}" class="cap-pill clip" data-start="${p.start}" data-duration="${p.dur}">${escapeHtml(p.text)}</div>`
    )
    .join("\n");

  const tweensMarkup = pairs
    .map(
      (p) =>
        `    tl.fromTo("#${p.id}", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.12, ease: "power4.out" }, ${p.start});`
    )
    .join("\n");

  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      font-family: Inter, sans-serif;
    }
    .cap-pill {
      position: absolute;
      bottom: ${isWide ? 74 : 185}px;
      left: 50%;
      transform: translateX(-50%);
      padding: ${isWide ? "10px 22px" : "12px 26px"};
      border-radius: 16px;
      background: #facc15;
      color: #09090b;
      font-size: ${isWide ? 40 : 52}px;
      font-weight: 900;
      white-space: nowrap;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="${params.width}" data-height="${params.height}">
${clipsMarkup}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${tweensMarkup}
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}

export async function generateHyperframesComposition(params: {
  script: VideoScript;
  format: AspectFormat;
  hyperframesDir: string;
  captions?: CaptionWord[];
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
  const assetsDir = path.join(hyperframesDir, "assets");
  fs.mkdirSync(compDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  // Copy local gsap.min.js into assets/ so HyperFrames renders 100% offline
  const localGsapSrc = path.join(process.cwd(), "node_modules", "gsap", "dist", "gsap.min.js");
  let gsapScriptSrc = "https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js";
  if (fs.existsSync(localGsapSrc)) {
    fs.copyFileSync(localGsapSrc, path.join(assetsDir, "gsap.min.js"));
    gsapScriptSrc = "assets/gsap.min.js";
  }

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

    let copiedBrollRel: string | undefined;
    if (scene.brollUrl) {
      try {
        const srcAbs = resolveStoragePath(scene.brollUrl);
        if (fs.existsSync(srcAbs)) {
          const baseName = path.basename(srcAbs);
          fs.copyFileSync(srcAbs, path.join(assetsDir, baseName));
          copiedBrollRel = `assets/${baseName}`;
        }
      } catch {
        // ignore invalid asset path
      }
    }

    fs.writeFileSync(
      path.join(compDir, subFile),
      buildSceneTemplateHtml({
        scene,
        width,
        height,
        copiedBrollRelative: copiedBrollRel,
      }),
      "utf8"
    );

    sceneRefs.push(
      `      <div id="${subId}" class="clip" data-track-kind="graphics" data-composition-id="${subId}" data-composition-src="compositions/${subFile}" data-start="${scene.startSec}" data-duration="${scene.durationSec}" data-track-index="0" data-width="${width}" data-height="${height}"></div>`
    );
  }

  fs.writeFileSync(
    path.join(compDir, "overlays.html"),
    buildOverlaysTemplateHtml({
      hookTitle,
      hookSubtitle: script.hookSubtitle,
      lowerThirdTitle,
      lowerThirdSubtitle: script.lowerThirdSubtitle,
      totalDurationSec: script.totalDurationSec,
      width,
      height,
    }),
    "utf8"
  );

  const captions = params.captions ?? [];
  fs.writeFileSync(
    path.join(compDir, "captions.html"),
    buildCaptionsTemplateHtml({
      captions,
      totalDurationSec: script.totalDurationSec,
      width,
      height,
    }),
    "utf8"
  );

  fs.writeFileSync(
    path.join(hyperframesDir, "hyperframes.json"),
    JSON.stringify({ resolution, fps: 30, entry: "index.html" }, null, 2),
    "utf8"
  );

  const varsAttr = escapeHtml(
    JSON.stringify([
      { id: "hookTitle", type: "string", label: "Hook Title", default: hookTitle },
      {
        id: "lowerThirdTitle",
        type: "string",
        label: "Lower Third",
        default: lowerThirdTitle,
      },
    ])
  );

  const rawHtml = `<!doctype html>
<html lang="en" data-resolution="${resolution}" data-composition-variables="${varsAttr}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="${gsapScriptSrc}"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        margin: 0;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: #05070c;
        color: #f8fafc;
        font-family: Inter, sans-serif;
      }
      #root {
        position: relative;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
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
      <div id="overlays" class="clip" data-track-kind="graphics" data-composition-id="overlays" data-composition-src="compositions/overlays.html" data-start="0" data-duration="${script.totalDurationSec}" data-track-index="1" data-width="${width}" data-height="${height}"></div>
      <div id="captions" class="clip" data-track-kind="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${script.totalDurationSec}" data-track-index="2" data-width="${width}" data-height="${height}"></div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
      tl.seek(0);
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
  const cliBin = path.join(
    process.cwd(),
    "node_modules",
    "hyperframes",
    "bin",
    "hyperframes.mjs"
  );

  if (fs.existsSync(cliBin)) {
    try {
      const { stdout } = await execFileAsync(
        process.execPath,
        [cliBin, "lint", hyperframesDir],
        {
          timeout: 15000,
          env: {
            ...process.env,
            HYPERFRAMES_FFMPEG_PATH: resolveFfmpegPath(),
            HYPERFRAMES_FFPROBE_PATH: resolveFfprobePath(),
            CHROME_PATH: resolveChromePath() || "",
            HOME: path.join(process.cwd(), "data"),
            USERPROFILE: path.join(process.cwd(), "data"),
          },
        }
      );
      lintSummary =
        stdout.trim().split(/\r?\n/).slice(-2).join(" | ") || "0 errors";
    } catch (err) {
      lintPassed = false;
      lintSummary =
        err instanceof Error ? err.message.slice(0, 200) : "Lint warning";
    }
  }

  return {
    htmlPath,
    lintPassed,
    lintSummary,
    elementCount,
  };
}
