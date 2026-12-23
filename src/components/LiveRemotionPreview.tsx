"use client";

import React, { useMemo } from "react";
import { Player } from "@remotion/player";
import { AutopremiereVideo } from "@/remotion/AutopremiereVideo";
import { resolveEffectiveStyleProfile } from "@/lib/engines/style-presets";
import type { AutopremiereVideoProps } from "@/remotion/types";
import type { TimelineOverrides, VideoJob } from "@/lib/types";

export function LiveRemotionPreview({
  job,
  overrides,
  previewFormat,
}: {
  job: VideoJob;
  overrides: TimelineOverrides;
  previewFormat: "9:16" | "16:9";
}) {
  const isVertical = previewFormat === "9:16";
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;
  const fps = 30;

  const durationSec = Math.max(
    4,
    job.edl?.editedDurationSec || job.script?.totalDurationSec || 12
  );
  const durationInFrames = Math.max(120, Math.round(durationSec * fps));

  const inputProps: AutopremiereVideoProps = useMemo(() => {
    const script = job.script;
    const captions =
      overrides.customCaptions && overrides.customCaptions.length > 0
        ? overrides.customCaptions
        : job.edl?.captions ?? [];

    const effectiveStyle = resolveEffectiveStyleProfile(
      overrides.animationStyle ?? job.animationStyle,
      overrides.styleProfile ?? job.styleProfile
    );
    const captionStyle =
      overrides.captionStyle ??
      effectiveStyle.typography.captionVariant ??
      "bold_pop";

    return {
      topic: job.topic,
      hookTitle: overrides.hookTitle || script?.hookTitle || job.topic.toUpperCase(),
      hookSubtitle:
        overrides.hookSubtitle || script?.hookSubtitle || "AUTOPREMIERE STUDIO",
      lowerThirdTitle:
        overrides.lowerThirdTitle || script?.lowerThirdTitle || job.topic,
      lowerThirdSubtitle:
        overrides.lowerThirdSubtitle ||
        script?.lowerThirdSubtitle ||
        "Autopremiere Brief",
      scenes: (script?.scenes ?? []).map((s) => ({
        ...s,
        brollUrl: s.brollUrl
          ? s.brollUrl.startsWith("http") || s.brollUrl.startsWith("/api/")
            ? s.brollUrl
            : `/api/storage/${s.brollUrl}`
          : undefined,
      })),
      captions,
      captionsEnabled: overrides.captionsEnabled !== false,
      captionStyle,
      colorGrade: overrides.colorGrade ?? job.colorGrade,
      animationStyle: effectiveStyle.styleKind,
      styleProfile: effectiveStyle,
      audioSrc: job.outputs.mixedAudioPath
        ? `/api/storage/${job.outputs.mixedAudioPath}`
        : undefined,
      durationInFrames,
      width,
      height,
    };
  }, [job, overrides, durationInFrames, width, height]);

  return (
    <div className="flex w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100/80 p-5">
      <div
        className={
          isVertical
            ? "aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-xl border border-slate-300/80 bg-slate-950 shadow-xl shadow-slate-900/10"
            : "aspect-video w-full max-w-[640px] overflow-hidden rounded-xl border border-slate-300/80 bg-slate-950 shadow-xl shadow-slate-900/10"
        }
      >
        <Player
          component={AutopremiereVideo}
          inputProps={inputProps}
          durationInFrames={durationInFrames}
          fps={fps}
          compositionWidth={width}
          compositionHeight={height}
          style={{ width: "100%", height: "100%" }}
          controls
          loop
          acknowledgeRemotionLicense
        />
      </div>
    </div>
  );
}
