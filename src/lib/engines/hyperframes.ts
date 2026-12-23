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
  const isWide = width > height;
  const cam = scene.visuals?.cameraMotion ?? "push_in";
  const isMoving =
    scene.visuals?.characterAction === "walking" ||
    scene.visuals?.characterAction === "running";

  const brollTag = copiedBrollRelative
    ? copiedBrollRelative.endsWith(".mp4")
      ? `<video id="${sid}-broll" class="hf-broll" src="${copiedBrollRelative}" muted data-start="0" data-duration="${dur}"></video>`
      : `<img id="${sid}-broll" class="hf-broll" src="${copiedBrollRelative}" alt="${escapeHtml(scene.title)}" />`
    : "";

  const pushIn = scene.index % 2 === 0;
  const camFrom =
    cam === "pan_right"
      ? "{ scale: 1.18, x: -42, y: 0 }"
      : cam === "pan_left"
      ? "{ scale: 1.18, x: 42, y: 0 }"
      : cam === "crane_up"
      ? "{ scale: 1.17, x: 0, y: 38 }"
      : pushIn
      ? "{ scale: 1.09, x: 0, y: 12 }"
      : "{ scale: 1.21, x: 0, y: -10 }";

  const camTo =
    cam === "pan_right"
      ? `{ scale: 1.12, x: 42, y: 0, duration: ${dur}, ease: "power1.inOut" }`
      : cam === "pan_left"
      ? `{ scale: 1.12, x: -42, y: 0, duration: ${dur}, ease: "power1.inOut" }`
      : cam === "crane_up"
      ? `{ scale: 1.11, x: 0, y: -34, duration: ${dur}, ease: "power1.inOut" }`
      : pushIn
      ? `{ scale: 1.21, x: 0, y: -14, duration: ${dur}, ease: "power1.inOut" }`
      : `{ scale: 1.09, x: 0, y: 8, duration: ${dur}, ease: "power1.inOut" }`;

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

  const kpiStart = scene.index === 0 ? Math.min(dur - 0.6, 1.5) : 0.35;
  const kpiDur = Math.max(0.5, Number((dur - kpiStart - 0.1).toFixed(2)));
  const hasKpi = Boolean(scene.keyPointLabel || scene.keyPointValue);
  const kpiHtml = hasKpi
    ? `    <div id="${sid}-kpi" class="${sid}-kpi clip" data-start="${kpiStart}" data-duration="${kpiDur}">
      <div class="${sid}-kpi-label">${escapeHtml(scene.keyPointLabel || "BEAT")}</div>
      <div class="${sid}-kpi-val">${escapeHtml(scene.keyPointValue || "")}</div>
    </div>`
    : "";
  const kpiTween = hasKpi
    ? `    tl.fromTo("#${sid}-kpi", { opacity: 0, y: 18, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.7)" }, ${kpiStart});`
    : "";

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
      opacity: 1;
    }
    .${sid}-vignette {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(3,7,18,0.62) 0%, rgba(3,7,18,0.06) 28%, rgba(3,7,18,0.82) 100%);
      pointer-events: none;
    }
    .${sid}-flash {
      position: absolute;
      inset: 0;
      background: radial-gradient(ellipse at 50% 42%, #fff8eb 0%, ${scene.accentColor}88 45%, transparent 78%);
      pointer-events: none;
      opacity: 0;
    }
    .${sid}-chapter {
      position: absolute;
      top: ${isWide ? 42 : 68}px;
      left: ${isWide ? 56 : 44}px;
      padding: 8px 18px;
      border-radius: 9999px;
      background: rgba(6, 10, 22, 0.72);
      border: 1.5px solid ${scene.accentColor};
      color: #f8fafc;
      font-size: ${isWide ? 16 : 19}px;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    .${sid}-kpi {
      position: absolute;
      top: ${scene.index === 0 && !isWide ? 430 : isWide ? 96 : 162}px;
      right: ${isWide ? 60 : 44}px;
      padding: 14px 20px;
      border-radius: 18px;
      background: rgba(6, 10, 22, 0.8);
      border: 1.5px solid ${scene.accentColor};
      color: #f8fafc;
    }
    .${sid}-kpi-label {
      font-size: ${isWide ? 13 : 15}px;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: #cbd5e1;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .${sid}-kpi-val {
      font-size: ${isWide ? 28 : 34}px;
      font-weight: 900;
      color: ${scene.accentColor};
    }
  </style>
  <div id="root" data-composition-id="${subId}" data-width="${width}" data-height="${height}">
    <div id="${sid}-cam" class="${sid}-camera">
      ${copiedBrollRelative ? brollTag : buildGsapCharacterAndEnvSvg(scene, width, height)}
    </div>
    <div class="${sid}-vignette"></div>
    <div id="${sid}-flash" class="${sid}-flash"></div>
    <div id="${sid}-badge" class="${sid}-chapter clip" data-start="0.08" data-duration="${Math.max(1, dur - 0.16)}">${escapeHtml(scene.title.toUpperCase())}</div>
${kpiHtml}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#${sid}-cam", ${camFrom}, ${camTo}, 0);
    tl.fromTo("#${sid}-flash", { opacity: ${scene.index > 0 ? 0.78 : 0.36} }, { opacity: 0, duration: 0.24, ease: "power2.out" }, 0);
    if (document.getElementById("${sid}-cloud")) {
      tl.fromTo("#${sid}-cloud", { x: -30 }, { x: 80, duration: ${dur}, ease: "none" }, 0);
    }
    if (document.getElementById("${sid}-head")) {
      tl.fromTo("#${sid}-head", { rotation: -2 }, { rotation: 3, duration: 1.4, yoyo: true, repeat: ${Math.max(1, Math.floor(dur / 1.4))}, ease: "sine.inOut" }, 0);
    }
    if (document.getElementById("${sid}-char")) {
      ${charMove}
    }
    if (document.getElementById("${sid}-plane")) {
      tl.fromTo("#${sid}-plane", { x: -80, y: 40 }, { x: ${Math.round(width * 0.65)}, y: -180, duration: ${dur}, ease: "power1.inOut" }, 0);
    }
    if (document.getElementById("${sid}-streak")) {
      tl.fromTo("#${sid}-streak", { x: -160 }, { x: ${width + 160}, duration: ${Math.min(2.2, dur)}, repeat: ${Math.max(1, Math.floor(dur / 2.2))}, ease: "none" }, 0);
    }
    if (document.getElementById("${sid}-ring")) {
      tl.fromTo("#${sid}-ring", { rotation: 0, transformOrigin: "50% 50%" }, { rotation: 180, duration: ${dur}, ease: "none" }, 0);
    }
    tl.fromTo("#${sid}-badge", { opacity: 0, filter: "blur(8px)", y: -10 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.26, ease: "power4.out" }, 0.08);
${kpiTween}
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
  scenes: StoryboardScene[];
  totalDurationSec: number;
  width: number;
  height: number;
}): string {
  const isWide = params.width > params.height;
  const barTop = isWide ? 20 : 34;
  const barGap = 10;
  const barMargin = isWide ? 56 : 40;
  const count = Math.max(1, params.scenes.length);
  const usableW = params.width - barMargin * 2 - barGap * (count - 1);
  const segW = Math.floor(usableW / count);

  const segmentBars = params.scenes
    .map((sc, idx) => {
      const left = barMargin + idx * (segW + barGap);
      return `    <div class="ov-seg-track" style="left:${left}px;width:${segW}px;top:${barTop}px;">
      <div id="ov-seg-fill-${idx}" class="ov-seg-fill" style="background:${sc.accentColor};"></div>
    </div>`;
    })
    .join("\n");

  const segmentTweens = params.scenes
    .map(
      (sc, idx) =>
        `    tl.fromTo("#ov-seg-fill-${idx}", { scaleX: 0 }, { scaleX: 1, duration: ${Math.max(0.5, sc.durationSec)}, ease: "none" }, ${sc.startSec});`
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
    .ov-seg-track {
      position: absolute;
      height: ${isWide ? 5 : 7}px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.24);
      overflow: hidden;
    }
    .ov-seg-fill {
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      transform-origin: left center;
      transform: scaleX(0);
    }
    .ov-hook {
      position: absolute;
      top: ${isWide ? 88 : 148}px;
      left: ${isWide ? 84 : 48}px;
      right: ${isWide ? 84 : 48}px;
      padding: 26px 32px;
      border-radius: 26px;
      background: rgba(8, 12, 24, 0.84);
      border: 1.5px solid rgba(56, 189, 248, 0.65);
      color: #ffffff;
    }
    .ov-hook-sub {
      font-size: ${isWide ? 16 : 20}px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #38bdf8;
      margin-bottom: 10px;
      text-transform: uppercase;
    }
    .ov-hook-title {
      font-size: ${isWide ? 44 : 52}px;
      font-weight: 900;
      line-height: 1.08;
    }
    .ov-hook-rule {
      margin-top: 16px;
      height: 5px;
      width: ${isWide ? 240 : 210}px;
      border-radius: 9999px;
      background: linear-gradient(90deg, #38bdf8, #facc15);
      transform-origin: left center;
      transform: scaleX(0);
    }
    .ov-lt {
      position: absolute;
      bottom: ${isWide ? 172 : 328}px;
      left: ${isWide ? 60 : 44}px;
      padding: 12px 20px;
      border-radius: 16px;
      background: rgba(6, 10, 22, 0.74);
      border-left: 5px solid #38bdf8;
      color: #f8fafc;
    }
    .ov-lt-title { font-size: ${isWide ? 18 : 22}px; font-weight: 800; }
    .ov-lt-sub { font-size: ${isWide ? 14 : 16}px; color: #cbd5e1; }
  </style>
  <div id="root" data-composition-id="overlays" data-width="${params.width}" data-height="${params.height}">
${segmentBars}
    <div id="ov-hook-box" class="ov-hook clip" data-start="0" data-duration="3.1">
      <div class="ov-hook-sub">${escapeHtml(params.hookSubtitle)}</div>
      <div class="ov-hook-title" data-var-text="hookTitle">${escapeHtml(params.hookTitle)}</div>
      <div id="ov-hook-rule" class="ov-hook-rule"></div>
    </div>
    <div id="ov-lt-box" class="ov-lt clip" data-start="0.9" data-duration="${Math.max(1.5, params.totalDurationSec - 0.9)}">
      <div class="ov-lt-title" data-var-text="lowerThirdTitle">${escapeHtml(params.lowerThirdTitle)}</div>
      <div class="ov-lt-sub">${escapeHtml(params.lowerThirdSubtitle)}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${segmentTweens}
    tl.fromTo("#ov-hook-box", { opacity: 0, filter: "blur(8px)", scale: 0.92, y: 20 }, { opacity: 1, filter: "blur(0px)", scale: 1, y: 0, duration: 0.3, ease: "power4.out" }, 0);
    tl.fromTo("#ov-hook-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power3.out" }, 0.25);
    tl.fromTo("#ov-hook-box", { opacity: 1, y: 0 }, { opacity: 0, y: -22, duration: 0.28, ease: "power3.in", immediateRender: false }, 2.75);
    tl.fromTo("#ov-lt-box", { opacity: 0, x: -26 }, { opacity: 1, x: 0, duration: 0.35, ease: "power4.out" }, 0.9);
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
  for (let i = 0; i < params.captions.length; i += 3) {
    const group = params.captions.slice(i, i + 3);
    if (group.length === 0) continue;
    const st = Math.min(params.totalDurationSec - 0.3, Number(group[0].startSec.toFixed(2)));
    const nextGroupStart = params.captions[i + 3]?.startSec;
    const rawEnd = Number(group[group.length - 1].endSec.toFixed(2));
    const cappedEnd = Math.min(
      params.totalDurationSec,
      nextGroupStart !== undefined ? Math.min(rawEnd, Number((nextGroupStart - 0.02).toFixed(2))) : rawEnd
    );
    const dur = Math.max(0.24, Number((cappedEnd - st).toFixed(2)));
    pairs.push({
      id: `cap-${Math.floor(i / 3) + 1}`,
      text: group.map((w) => w.word.toUpperCase()).join(" "),
      start: Math.max(0, st),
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
        `    tl.fromTo("#${p.id}", { opacity: 0, scale: 0.88, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.16, ease: "back.out(1.7)" }, ${p.start});`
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
      bottom: ${isWide ? 74 : 168}px;
      left: 50%;
      transform: translateX(-50%);
      max-width: ${isWide ? 1400 : 940}px;
      text-align: center;
      padding: ${isWide ? "10px 24px" : "12px 26px"};
      border-radius: 16px;
      background: #facc15;
      color: #09090b;
      font-size: ${isWide ? 38 : 48}px;
      font-weight: 900;
      white-space: nowrap;
      box-shadow: 0 14px 30px rgba(0, 0, 0, 0.52);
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
      scenes: script.scenes,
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
