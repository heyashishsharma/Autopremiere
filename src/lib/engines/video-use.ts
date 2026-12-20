import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  resolveFfmpegPath,
  resolveFfprobePath,
  resolvePythonBin,
} from "../binaries";
import type {
  CaptionWord,
  ColorGradePreset,
  EditDecisionList,
  VideoLanguage,
} from "../types";

const execFileAsync = promisify(execFile);

export async function runVideoUsePipeline(params: {
  voiceoverPath: string;
  bgmPath: string | null;
  captions: CaptionWord[];
  editDir: string;
  colorGrade: ColorGradePreset;
  musicVolume?: number;
  duckingRatio?: number;
  captionStyle?: "bold_pop" | "neon_pill" | "minimal_clean";
  language?: VideoLanguage;
  maxDurationSec?: number;
  width?: number;
  height?: number;
}): Promise<{
  edl: EditDecisionList;
  mixedAudioPath: string;
  assPath: string;
  srtPath: string;
}> {
  const ffmpegPath = resolveFfmpegPath();
  const ffprobePath = resolveFfprobePath();
  const pythonBin = resolvePythonBin();
  const scriptPath = path.join(process.cwd(), "python", "video_use", "processor.py");
  const configPath = path.join(params.editDir, "processor-config.json");

  fs.mkdirSync(params.editDir, { recursive: true });
  fs.writeFileSync(
    configPath,
    JSON.stringify(
      {
        ffmpegPath,
        ffprobePath,
        voiceoverPath: params.voiceoverPath,
        bgmPath: params.bgmPath,
        captions: params.captions,
        editDir: params.editDir,
        colorGrade: params.colorGrade,
        musicVolume: params.musicVolume ?? 0.25,
        duckingRatio: params.duckingRatio ?? 0.75,
        captionStyle: params.captionStyle ?? "bold_pop",
        language: params.language ?? "en",
        maxDurationSec: Math.min(60, Math.max(10, params.maxDurationSec ?? 60)),
        width: params.width ?? 1080,
        height: params.height ?? 1920,
      },
      null,
      2
    ),
    "utf8"
  );

  const { stdout, stderr } = await execFileAsync(
    pythonBin,
    [scriptPath, "--config", configPath],
    { timeout: 60000 }
  );

  let parsed: { ok?: boolean; edlPath?: string; mixedAudioPath?: string } = {};
  try {
    parsed = JSON.parse(stdout.trim());
  } catch {
    throw new Error(`video-use processor output invalid: ${stdout} ${stderr}`);
  }

  if (!parsed.ok || !parsed.edlPath) {
    throw new Error(`video-use pipeline failed: ${stderr || stdout}`);
  }

  const edl = JSON.parse(
    fs.readFileSync(parsed.edlPath, "utf8")
  ) as EditDecisionList;

  return {
    edl,
    mixedAudioPath: parsed.mixedAudioPath!,
    assPath: path.join(params.editDir, "captions.ass"),
    srtPath: path.join(params.editDir, "captions.srt"),
  };
}
