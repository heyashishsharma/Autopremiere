import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveFfmpegPath } from "../binaries";
import type { AnimationStyleId, CameraMotion, StorySceneVisuals } from "../types";

const execFileAsync = promisify(execFile);

export interface AnimateSceneVideoParams {
  imagePath: string;
  outVideoPath: string;
  durationSec: number;
  orientation: "portrait" | "landscape";
  sceneIdx: number;
  visuals?: StorySceneVisuals;
  styleKind?: AnimationStyleId;
}

function buildZoompanExpr(params: {
  frames: number;
  cameraMotion: CameraMotion;
  sceneIdx: number;
  fps: number;
}): { z: string; x: string; y: string } {
  const n = Math.max(30, params.frames);
  const cam = params.cameraMotion;

  // Smooth S-curve normalized progress p in [0, 1] with subtle handheld breathing drift
  if (cam === "pan_right") {
    return {
      z: `1.16+0.05*sin(PI*on/${n})`,
      x: `(iw-iw/zoom)*(0.12+0.76*(0.5-0.5*cos(PI*on/${n})))`,
      y: `(ih-ih/zoom)*(0.5+0.07*sin(on*0.18))`,
    };
  }

  if (cam === "pan_left") {
    return {
      z: `1.16+0.05*sin(PI*on/${n})`,
      x: `(iw-iw/zoom)*(0.88-0.76*(0.5-0.5*cos(PI*on/${n})))`,
      y: `(ih-ih/zoom)*(0.5+0.07*cos(on*0.16))`,
    };
  }

  if (cam === "crane_up") {
    return {
      z: `1.14+0.08*(0.5-0.5*cos(PI*on/${n}))`,
      x: `(iw-iw/zoom)*(0.5+0.06*sin(on*0.15))`,
      y: `(ih-ih/zoom)*(0.86-0.74*(0.5-0.5*cos(PI*on/${n})))`,
    };
  }

  // Alternating cinematic push-in / dramatic pull-out with organic drift
  const pushIn = params.sceneIdx % 2 === 0;
  if (pushIn) {
    return {
      z: `1.04+0.20*(0.5-0.5*cos(PI*on/${n}))+0.008*sin(on*0.24)`,
      x: `(iw-iw/zoom)*(0.5+0.08*sin(on*0.15))`,
      y: `(ih-ih/zoom)*(0.52-0.10*(on/${n})+0.06*cos(on*0.12))`,
    };
  }

  return {
    z: `1.24-0.19*(0.5-0.5*cos(PI*on/${n}))+0.008*cos(on*0.22)`,
    x: `(iw-iw/zoom)*(0.5-0.08*sin(on*0.14))`,
    y: `(ih-ih/zoom)*(0.44+0.10*(on/${n})+0.06*sin(on*0.13))`,
  };
}

/**
 * Synthesize an animated 30fps MP4 clip from a still Pollinations visual using
 * 2.2x supersampled Lanczos zoompan choreography, opening light bloom, and subtle
 * living luminance oscillation so every scene outputs a genuine playable video.
 */
export async function animateImageToVideoClip(
  params: AnimateSceneVideoParams
): Promise<string | null> {
  if (!fs.existsSync(params.imagePath)) return null;

  const ffmpegBin = resolveFfmpegPath();
  const outW = params.orientation === "portrait" ? 720 : 1280;
  const outH = params.orientation === "portrait" ? 1280 : 720;
  // 2.2x supersampling eliminates zoompan integer pixel-stepping jitter
  const upW = Math.round(outW * 2.2);
  const upH = Math.round(outH * 2.2);

  const fps = 30;
  const dur = Math.min(16, Math.max(3.5, params.durationSec + 0.5));
  const frames = Math.max(fps * 3, Math.round(dur * fps));
  const cameraMotion: CameraMotion = params.visuals?.cameraMotion ?? "push_in";
  const zp = buildZoompanExpr({
    frames,
    cameraMotion,
    sceneIdx: params.sceneIdx,
    fps,
  });

  // Living exposure/saturation breathe + snappy 0.28s cut-in flash bloom
  const satBoost = params.styleKind === "3d_clay" || params.styleKind === "comic_3d" ? 1.12 : 1.07;
  const eqFilter = `eq=brightness='0.016*sin(2*PI*t/2.6)+0.09*max(0,1-t/0.28)':saturation='${satBoost}+0.04*sin(2*PI*t/2.6)'`;
  const vf = [
    `scale=${upW}:${upH}:force_original_aspect_ratio=increase:flags=lanczos`,
    `crop=${upW}:${upH}`,
    `zoompan=z='${zp.z}':x='${zp.x}':y='${zp.y}':d=${frames}:s=${outW}x${outH}:fps=${fps}`,
    eqFilter,
    `unsharp=5:5:0.42:5:5:0.0`,
    "format=yuv420p",
  ].join(",");

  fs.mkdirSync(path.dirname(params.outVideoPath), { recursive: true });

  try {
    await execFileAsync(
      ffmpegBin,
      [
        "-y",
        "-i",
        params.imagePath,
        "-vf",
        vf,
        "-t",
        dur.toFixed(2),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-an",
        "-movflags",
        "+faststart",
        params.outVideoPath,
      ],
      { timeout: 60000 }
    );

    if (fs.existsSync(params.outVideoPath) && fs.statSync(params.outVideoPath).size > 20000) {
      return params.outVideoPath;
    }
  } catch {
    return null;
  }

  return null;
}
