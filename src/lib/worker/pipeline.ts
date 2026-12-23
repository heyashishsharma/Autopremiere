import crypto from "node:crypto";
import path from "node:path";
import {
  appendJobLog,
  createJob,
  getAutoPilotState,
  getJobById,
  listJobs,
  updateAutoPilotState,
  updateJob,
} from "../db";
import { ensureJobWorkspace, toStorageRelative } from "../storage";
import { generateHyperframesComposition } from "../engines/hyperframes";
import { resolveSceneBrollAssets } from "../engines/media";
import { pickNextAutoPilotTopic } from "../engines/rss";
import { generateScriptAndMetadata } from "../engines/script";
import { generateInteractiveSlideshowDeck } from "../engines/slideshow";
import {
  synthesizeBackgroundMusicWav,
  synthesizeVoiceoverAndMusic,
} from "../engines/tts";
import { runVideoUsePipeline } from "../engines/video-use";
import { renderRequestedFormats } from "../engines/renderer";
import {
  dispatchDueScheduledPosts,
  publishJobToPlatforms,
} from "../engines/publisher";
import { resolveEffectiveStyleProfile } from "../engines/style-presets";
import type {
  CutSegment,
  EditDecisionList,
  PublishMode,
  SocialPlatform,
  TimelineOverrides,
  VideoScript,
} from "../types";

function remapTimeThroughEdl(
  rawTimeSec: number,
  keepSegments: CutSegment[],
  editedDurationSec: number
): number {
  if (!keepSegments || keepSegments.length === 0) return rawTimeSec;
  let keepCursor = 0;
  let totalKept = 0;
  let foundOffset: number | null = null;

  for (const seg of keepSegments) {
    const dur = Math.max(0.01, seg.endSec - seg.startSec);
    if (foundOffset === null && rawTimeSec <= seg.endSec + 0.05) {
      const clamped = Math.max(seg.startSec, Math.min(seg.endSec, rawTimeSec));
      foundOffset = keepCursor + (clamped - seg.startSec);
    }
    keepCursor += dur;
    totalKept += dur;
  }

  const mapped = foundOffset !== null ? foundOffset : totalKept;
  const tempoScale =
    totalKept > 0.2 && editedDurationSec > 0.2
      ? Math.min(1.5, Math.max(0.5, totalKept / editedDurationSec))
      : 1;
  return Number(Math.min(editedDurationSec, mapped / tempoScale).toFixed(2));
}

function syncScriptTimingsToEdl(script: VideoScript, edl: EditDecisionList): void {
  const keepSegs = edl.keepSegments ?? [];
  const editedDur = Math.max(2, edl.editedDurationSec);
  if (keepSegs.length === 0) return;

  for (let i = 0; i < script.scenes.length; i++) {
    const scene = script.scenes[i];
    const origStart = scene.startSec;
    const origEnd = origStart + scene.durationSec;

    const newStart = i === 0 ? 0 : remapTimeThroughEdl(origStart, keepSegs, editedDur);
    const newEnd =
      i === script.scenes.length - 1
        ? editedDur
        : Math.max(newStart + 0.8, remapTimeThroughEdl(origEnd, keepSegs, editedDur));

    scene.startSec = Number(newStart.toFixed(2));
    scene.durationSec = Number(Math.max(0.8, newEnd - newStart).toFixed(2));

    if (scene.dialogue && scene.dialogue.length > 0) {
      for (const line of scene.dialogue) {
        if (typeof line.startSec === "number" && typeof line.endSec === "number") {
          const lStart = remapTimeThroughEdl(line.startSec, keepSegs, editedDur);
          const lEnd = Math.max(
            lStart + 0.4,
            remapTimeThroughEdl(line.endSec, keepSegs, editedDur)
          );
          line.startSec = lStart;
          line.endSec = lEnd;
          line.durationSec = Number((lEnd - lStart).toFixed(2));
        }
      }
    }
  }
  script.totalDurationSec = Number(editedDur.toFixed(2));
}

declare global {
  var __autopremiereWorkerStarted: boolean | undefined;
  var __autopremiereWorkerBusy: boolean | undefined;
  var __autopremiereActiveJobs: Set<string> | undefined;
}

function getActiveJobSet(): Set<string> {
  if (!globalThis.__autopremiereActiveJobs) {
    globalThis.__autopremiereActiveJobs = new Set<string>();
  }
  return globalThis.__autopremiereActiveJobs;
}

export async function processVideoJob(jobId: string): Promise<void> {
  const active = getActiveJobSet();
  if (active.has(jobId)) return;
  active.add(jobId);

  try {
    const job = getJobById(jobId);
    if (!job) return;

    const ws = ensureJobWorkspace(jobId);

    // STAGE 1: GENERATING (Script + Voiceover + HyperFrames)
    updateJob(jobId, { stage: "GENERATING", progress: 10, error: null });
    appendJobLog(
      jobId,
      "GENERATING",
      "engine",
      `Generating script & storyboard for "${job.topic}"...`
    );

    const resolvedStyle = resolveEffectiveStyleProfile(
      job.animationStyle,
      job.styleProfile
    );

    const { script, metadata, provider, warnings: scriptWarnings } =
      await generateScriptAndMetadata(job.topic, {
        targetDurationSec: job.targetDurationSec,
        language: job.language,
        styleProfile: resolvedStyle,
      });
    updateJob(jobId, { script, metadata, progress: 22 });
    for (const w of scriptWarnings) {
      appendJobLog(jobId, "GENERATING", "warn", w);
    }
    appendJobLog(
      jobId,
      "GENERATING",
      "info",
      `Story script ready via ${provider} (${script.scenes.length} scenes, hook: "${script.hookTitle}")`
    );

    appendJobLog(
      jobId,
      "GENERATING",
      "engine",
      "Synthesizing character-by-character multi-voice dialogue audio..."
    );

    const tts = await synthesizeVoiceoverAndMusic({
      script,
      musicMood: job.musicMood,
      language: job.language,
      audioDir: ws.audioDir,
    });

    for (const w of tts.warnings) {
      appendJobLog(jobId, "GENERATING", "warn", w);
    }
    appendJobLog(
      jobId,
      "GENERATING",
      "info",
      `Voiceover (${tts.provider}${tts.voiceSummary ? ` [${tts.voiceSummary}]` : ""}) synthesized: ${tts.durationSec.toFixed(2)}s, ${tts.captions.length} word timings`
    );

    const preEditOutputs = {
      ...job.outputs,
      voiceoverPath: toStorageRelative(tts.voiceoverPath),
      bgmPath: tts.bgmPath ? toStorageRelative(tts.bgmPath) : undefined,
    };
    updateJob(jobId, { script, outputs: preEditOutputs, progress: 34 });

    // STAGE 2A: EDITING AUDIO & SYNCING SCRIPT TIMINGS FIRST SO VISUALS MATCH 100%
    updateJob(jobId, { stage: "EDITING", progress: 40 });
    appendJobLog(
      jobId,
      "EDITING",
      "engine",
      "Running Python video-use pipeline (silencedetect, filler trim, 30ms crossfades, audio ducking, ASS subtitles)..."
    );

    const isWide = job.format === "16:9";
    const editResult = await runVideoUsePipeline({
      voiceoverPath: tts.voiceoverPath,
      bgmPath: tts.bgmPath,
      captions: tts.captions,
      editDir: ws.editDir,
      musicVolume: job.overrides.musicVolume ?? 0.25,
      duckingRatio: job.overrides.duckingRatio ?? 0.75,
      captionStyle: job.overrides.captionStyle ?? "bold_pop",
      language: job.language,
      maxDurationSec: job.targetDurationSec,
      width: isWide ? 1920 : 1080,
      height: isWide ? 1080 : 1920,
    });

    syncScriptTimingsToEdl(script, editResult.edl);
    appendJobLog(
      jobId,
      "EDITING",
      "info",
      `video-use cut ${editResult.edl.removedSilenceSec.toFixed(2)}s dead space & ${editResult.edl.removedFillerCount} filler(s); locked scene & character timings to ${editResult.edl.editedDurationSec}s (-14 LUFS)`
    );

    // STAGE 2B: GENERATE & ANIMATE STYLE-MATCHED SCENE BACKGROUNDS SIZED TO SYNCED BEATS
    appendJobLog(
      jobId,
      "EDITING",
      "engine",
      `Generating & animating ${resolvedStyle.name} scene backdrops for ${script.scenes.length} synced beats...`
    );

    const mediaRes = await resolveSceneBrollAssets({
      script,
      format: job.format,
      mediaDir: ws.mediaDir,
      animationStyle: resolvedStyle.styleKind,
      styleProfile: resolvedStyle,
    });
    for (const w of mediaRes.warnings) {
      appendJobLog(jobId, "EDITING", "warn", w);
    }
    if (mediaRes.resolvedSources.length > 0) {
      appendJobLog(
        jobId,
        "EDITING",
        "info",
        `Scene backdrops resolved: ${mediaRes.resolvedSources.join(" | ")}`
      );
    }
    if (mediaRes.fetchedCount === 0) {
      appendJobLog(
        jobId,
        "EDITING",
        "warn",
        "Internet visual fetch returned 0 assets (offline or blocked); falling back to styled procedural stage scenes."
      );
    }

    const initialOutputs = {
      ...preEditOutputs,
      brollAssets: mediaRes.mediaPaths,
    };
    updateJob(jobId, { script, outputs: initialOutputs, progress: 52 });

    const hf = await generateHyperframesComposition({
      script,
      format: job.format,
      hyperframesDir: ws.hyperframesDir,
      captions: editResult.edl.captions,
    });
    appendJobLog(
      jobId,
      "EDITING",
      "engine",
      `HyperFrames GSAP composition compiled (${hf.elementCount} elements, lint: ${hf.lintSummary})`
    );

    const deck = generateInteractiveSlideshowDeck({
      script,
      edl: editResult.edl,
      metadata,
      slideshowDir: ws.slideshowDir,
    });
    appendJobLog(
      jobId,
      "EDITING",
      "info",
      "Interactive HyperFrames slideshow deck generated with speaker notes & branching telemetry."
    );

    const editedOutputs = {
      ...initialOutputs,
      hyperframesHtmlPath: toStorageRelative(hf.htmlPath),
      slideshowHtmlPath: toStorageRelative(deck.wrapperHtmlPath),
      mixedAudioPath: toStorageRelative(editResult.mixedAudioPath),
      captionsAssPath: toStorageRelative(editResult.assPath),
      captionsSrtPath: toStorageRelative(editResult.srtPath),
    };
    updateJob(jobId, {
      edl: editResult.edl,
      outputs: editedOutputs,
      progress: 58,
    });

    // STAGE 3: RENDERING (Remotion + FFmpeg 30fps MP4)
    updateJob(jobId, { stage: "RENDERING", progress: 62 });
    let lastLogPct = 62;
    const renderRes = await renderRequestedFormats({
      jobId,
      aspectFormat: job.format,
      script,
      edl: editResult.edl,
      overrides: job.overrides,
      quality: job.overrides.quality || job.quality,
      animationStyle: job.overrides.animationStyle || job.animationStyle,
      styleProfile: job.overrides.styleProfile ?? resolvedStyle,
      mixedAudioPath: editResult.mixedAudioPath,
      editDir: ws.editDir,
      renderDir: ws.renderDir,
      onProgress: (pct, msg) => {
        const mapped = Math.min(95, Math.round(62 + pct * 0.33));
        if (mapped - lastLogPct >= 8 || pct === 100) {
          lastLogPct = mapped;
          updateJob(jobId, { progress: mapped });
          appendJobLog(jobId, "RENDERING", "engine", msg);
        }
      },
    });

    const finalOutputs = {
      ...editedOutputs,
      renders: renderRes.renders,
      thumbnailPath: renderRes.thumbnailRelativePath,
    };

    // STAGE 4: EXPORTED / APPROVAL GATE / AUTONOMOUS PUBLISH
    if (job.approvalRequired && !job.autopilot) {
      updateJob(jobId, {
        stage: "AWAITING_APPROVAL",
        progress: 96,
        outputs: finalOutputs,
      });
      appendJobLog(
        jobId,
        "AWAITING_APPROVAL",
        "info",
        "Exported MP4 ready for Timeline & Preview review. Awaiting manual approval to publish."
      );
      return;
    }

    updateJob(jobId, {
      stage: "EXPORTED",
      progress: 96,
      outputs: finalOutputs,
    });
    appendJobLog(
      jobId,
      "EXPORTED",
      "info",
      `MP4 export complete (${renderRes.renders.map((r) => r.fileName).join(", ")}). Auto-Pilot proceeding to publish...`
    );

    await publishJobInternal(jobId, job.targetPlatforms);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Pipeline execution failed";
    updateJob(jobId, { stage: "FAILED", error: message });
    appendJobLog(jobId, "FAILED", "error", message);
  } finally {
    active.delete(jobId);
  }
}

export async function publishJobInternal(
  jobId: string,
  platformsOverride?: SocialPlatform[],
  modeOverride?: PublishMode
): Promise<void> {
  const job = getJobById(jobId);
  if (!job) throw new Error("Job not found");
  const platforms =
    platformsOverride && platformsOverride.length > 0
      ? platformsOverride
      : job.targetPlatforms;

  updateJob(jobId, { stage: "PUBLISHING", progress: 98 });
  const records = await publishJobToPlatforms(job, platforms, modeOverride);
  const anySucceeded = records.some((r) => r.status === "published");

  if (anySucceeded) {
    updateJob(jobId, {
      stage: "PUBLISHED",
      progress: 100,
      completedAt: new Date().toISOString(),
    });
    appendJobLog(
      jobId,
      "PUBLISHED",
      "info",
      `Autonomous distribution finished (${records.filter((r) => r.status === "published").length}/${records.length} platforms succeeded).`
    );
  } else {
    const errMsg = records.map((r) => `${r.platform}: ${r.error}`).join("; ");
    updateJob(jobId, { stage: "EXPORTED", progress: 96, error: errMsg });
    appendJobLog(jobId, "EXPORTED", "warn", `Publishing did not complete: ${errMsg}`);
  }
}

export async function reRenderWithOverrides(
  jobId: string,
  overrides: TimelineOverrides
): Promise<void> {
  const active = getActiveJobSet();
  if (active.has(jobId)) {
    throw new Error("Job is already running in pipeline");
  }
  active.add(jobId);

  try {
    const job = getJobById(jobId);
    if (!job || !job.script || !job.edl) {
      throw new Error("Job has not completed initial generation yet");
    }

    const mergedOverrides: TimelineOverrides = { ...job.overrides, ...overrides };
    const ws = ensureJobWorkspace(jobId);
    updateJob(jobId, {
      overrides: mergedOverrides,
      stage: "EDITING",
      progress: 50,
      error: null,
    });
    appendJobLog(
      jobId,
      "EDITING",
      "info",
      "Applying manual Timeline & Preview overrides and re-mixing..."
    );

    const nextMood = mergedOverrides.musicMood ?? job.musicMood;
    const bgmPath = synthesizeBackgroundMusicWav(
      nextMood,
      job.edl.editedDurationSec,
      path.join(ws.audioDir, "bgm.wav")
    );

    const voAbs = job.outputs.voiceoverPath
      ? path.join(process.cwd(), "storage", job.outputs.voiceoverPath)
      : path.join(ws.audioDir, "voiceover.wav");

    const captionsInput =
      mergedOverrides.customCaptions && mergedOverrides.customCaptions.length > 0
        ? mergedOverrides.customCaptions
        : job.edl.captions;

    const isWide = job.format === "16:9";
    const editResult = await runVideoUsePipeline({
      voiceoverPath: voAbs,
      bgmPath,
      captions: captionsInput,
      editDir: ws.editDir,
      musicVolume: mergedOverrides.musicVolume ?? 0.25,
      duckingRatio: mergedOverrides.duckingRatio ?? 0.75,
      captionStyle: mergedOverrides.captionStyle ?? "bold_pop",
      language: job.language,
      maxDurationSec: job.targetDurationSec,
      width: isWide ? 1920 : 1080,
      height: isWide ? 1080 : 1920,
    });

    await generateHyperframesComposition({
      script: job.script,
      format: job.format,
      hyperframesDir: ws.hyperframesDir,
      captions: editResult.edl.captions,
      hookTitleOverride: mergedOverrides.hookTitle,
      lowerThirdOverride: mergedOverrides.lowerThirdTitle,
    });

    const deck = generateInteractiveSlideshowDeck({
      script: job.script,
      edl: editResult.edl,
      metadata: job.metadata,
      slideshowDir: ws.slideshowDir,
    });

    updateJob(jobId, { stage: "RENDERING", progress: 70 });
    const renderRes = await renderRequestedFormats({
      jobId,
      aspectFormat: job.format,
      script: job.script,
      edl: editResult.edl,
      overrides: mergedOverrides,
      quality: mergedOverrides.quality ?? job.quality,
      animationStyle: mergedOverrides.animationStyle ?? job.animationStyle,
      styleProfile: mergedOverrides.styleProfile ?? job.styleProfile,
      mixedAudioPath: editResult.mixedAudioPath,
      editDir: ws.editDir,
      renderDir: ws.renderDir,
      onProgress: (pct, msg) => {
        updateJob(jobId, { progress: Math.min(96, Math.round(70 + pct * 0.26)) });
        if (pct === 100 || pct % 50 === 0) {
          appendJobLog(jobId, "RENDERING", "engine", msg);
        }
      },
    });

    updateJob(jobId, {
      stage: job.approvalRequired ? "AWAITING_APPROVAL" : "EXPORTED",
      progress: 96,
      edl: editResult.edl,
      musicMood: nextMood,
      outputs: {
        ...job.outputs,
        slideshowHtmlPath: toStorageRelative(deck.wrapperHtmlPath),
        bgmPath: bgmPath ? toStorageRelative(bgmPath) : undefined,
        mixedAudioPath: toStorageRelative(editResult.mixedAudioPath),
        captionsAssPath: toStorageRelative(editResult.assPath),
        captionsSrtPath: toStorageRelative(editResult.srtPath),
        renders: renderRes.renders,
        thumbnailPath: renderRes.thumbnailRelativePath ?? job.outputs.thumbnailPath,
      },
    });

    appendJobLog(
      jobId,
      job.approvalRequired ? "AWAITING_APPROVAL" : "EXPORTED",
      "info",
      "Re-render with Timeline overrides completed."
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Re-render failed";
    updateJob(jobId, { stage: "FAILED", error: msg });
    appendJobLog(jobId, "FAILED", "error", msg);
  } finally {
    active.delete(jobId);
  }
}

export async function triggerAutoPilotCycle(): Promise<string> {
  const state = getAutoPilotState();
  const recentTopics = listJobs(100).map((j) => j.topic);
  const combinedSeen = Array.from(
    new Set([...state.processedTopics, ...recentTopics])
  );
  const picked = await pickNextAutoPilotTopic(state.rssFeeds, combinedSeen);

  const jobId = `job_${crypto.randomUUID().slice(0, 10)}`;
  createJob({
    id: jobId,
    topic: picked.title,
    sourceType: "autopilot",
    sourceUrl: picked.link,
    autopilot: true,
    approvalRequired: false,
    format: state.defaultFormat,
    language: state.defaultLanguage,
    targetDurationSec: state.defaultDurationSec,
    targetPlatforms: state.defaultPlatforms,
    quality: "standard",
    musicMood: state.defaultMusicMood,
  });

  const now = new Date();
  const nextRun = new Date(now.getTime() + state.intervalMinutes * 60 * 1000);
  updateAutoPilotState({
    lastRunAt: now.toISOString(),
    nextRunAt: nextRun.toISOString(),
    totalRuns: state.totalRuns + 1,
    processedTopics: [...state.processedTopics, picked.title],
  });

  void processVideoJob(jobId);
  return jobId;
}

async function workerTick(): Promise<void> {
  if (globalThis.__autopremiereWorkerBusy) return;
  globalThis.__autopremiereWorkerBusy = true;

  try {
    // 1. Pick up any QUEUED jobs
    const queued = listJobs(25).filter((j) => j.stage === "QUEUED");
    for (const job of queued) {
      await processVideoJob(job.id);
    }

    // 2. Dispatch due scheduled drip-feed posts
    await dispatchDueScheduledPosts();

    // 3. Check Auto-Pilot cron timer
    const ap = getAutoPilotState();
    if (ap.enabled) {
      const due =
        !ap.nextRunAt || new Date(ap.nextRunAt).getTime() <= Date.now();
      if (due) {
        await triggerAutoPilotCycle();
      }
    }
  } catch {
    // Keep background daemon resilient
  } finally {
    globalThis.__autopremiereWorkerBusy = false;
  }
}

export function ensureWorkerStarted(): void {
  if (globalThis.__autopremiereWorkerStarted) return;
  globalThis.__autopremiereWorkerStarted = true;
  setInterval(() => {
    void workerTick();
  }, 10000);
}
