import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { StorySceneCanvas } from "./StorySceneCanvas";
import type { AutopremiereVideoProps } from "./types";
import type {
  CaptionWord,
  ColorGradePreset,
  StorySceneVisuals,
} from "../lib/types";

const FALLBACK_VISUALS: StorySceneVisuals = {
  environment: "city_night",
  lightingMood: "neon_night",
  weatherEffect: "rain",
  characterRole: "Traveler",
  characterAction: "walking",
  characterExpression: "determined",
  prop: "lantern",
  cameraMotion: "push_in",
  jacketColor: "#0284c7",
  hairColor: "#1e293b",
  skinTone: "#f1c27d",
};

function getGradeFilter(preset: ColorGradePreset): string {
  switch (preset) {
    case "cinematic_warm":
      return "contrast(1.06) saturate(1.14) sepia(0.06)";
    case "neutral_punch":
      return "contrast(1.1) saturate(1.08) brightness(1.02)";
    case "cyber_neon":
      return "contrast(1.15) saturate(1.32) hue-rotate(-6deg)";
    case "noir_contrast":
      return "contrast(1.24) saturate(0.45) brightness(0.96)";
    default:
      return "none";
  }
}

function getActiveCaptionPair(
  captions: CaptionWord[],
  timeSec: number
): { words: CaptionWord[]; activeIndex: number } | null {
  if (!captions.length) return null;
  let idx = captions.findIndex(
    (w) => timeSec >= w.startSec - 0.05 && timeSec <= w.endSec + 0.14
  );
  if (idx === -1) {
    for (let i = 0; i < captions.length - 1; i++) {
      if (timeSec > captions[i].endSec && timeSec < captions[i + 1].startSec) {
        if (captions[i + 1].startSec - captions[i].endSec < 0.45) {
          idx = i;
          break;
        }
      }
    }
  }
  if (idx === -1) return null;

  const pairStart = Math.floor(idx / 2) * 2;
  const pair = captions.slice(pairStart, pairStart + 2);
  return { words: pair, activeIndex: idx - pairStart };
}

export const AutopremiereVideo: React.FC<AutopremiereVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const timeSec = frame / fps;
  const totalSec = Math.max(1, (props.durationInFrames || durationInFrames) / fps);
  const isVertical = height > width;

  const scenes = props.scenes.length > 0 ? props.scenes : [];
  const rawTotalSceneSec =
    scenes.reduce((acc, s) => acc + Math.max(1, s.durationSec), 0) || totalSec;
  const scaleFactor = totalSec / rawTotalSceneSec;

  let activeScene = scenes[0];
  let accum = 0;
  let sceneStartSec = 0;
  let scaledSceneDuration = totalSec;

  for (const s of scenes) {
    const dur = Math.max(1, s.durationSec) * scaleFactor;
    if (timeSec >= accum) {
      activeScene = s;
      sceneStartSec = accum;
      scaledSceneDuration = dur;
    }
    accum += dur;
  }

  const sceneTimeSec = Math.max(0, timeSec - sceneStartSec);
  const sceneFrame = Math.round(sceneTimeSec * fps);

  // Smooth crossfade / dissolve pulse on scene transitions
  const sceneOpacity = interpolate(
    sceneTimeSec,
    [0, 0.28],
    [0.55, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // 0-3s Hook banner tucked cleanly in the upper atmospheric band above character
  const showHook = timeSec <= 3.1;
  const hookSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 160 },
  });
  const hookExit = interpolate(timeSec, [2.6, 3.1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Subtle lower-third pill
  const lowerThirdEntrance = spring({
    frame: Math.max(0, frame - Math.round(fps * 1.0)),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const activeCaption = props.captionsEnabled
    ? getActiveCaptionPair(props.captions, timeSec)
    : null;

  const accent = activeScene?.accentColor ?? "#38bdf8";
  const visuals = activeScene?.visuals ?? FALLBACK_VISUALS;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#05070c",
        color: "#f8fafc",
        fontFamily:
          '"Nirmala UI", "Noto Sans Devanagari", Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        filter: getGradeFilter(props.colorGrade),
        overflow: "hidden",
      }}
    >
      {props.audioSrc ? <Audio src={props.audioSrc} /> : null}

      {/* Full-Screen Storytelling Environment + Animated Character or B-Roll */}
      <div style={{ position: "absolute", inset: 0, opacity: sceneOpacity }}>
        <StorySceneCanvas
          visuals={visuals}
          brollMediaUrl={activeScene?.brollUrl}
          accentColor={accent}
          timeSec={timeSec}
          sceneTimeSec={sceneTimeSec}
          sceneDurationSec={scaledSceneDuration}
          width={width}
          height={height}
        />
      </div>

      {/* Subtle Top Chapter Pill */}
      <div
        style={{
          position: "absolute",
          top: isVertical ? 68 : 36,
          left: isVertical ? 48 : 64,
          right: isVertical ? 48 : 64,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: 0.9,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: "rgba(5, 7, 14, 0.58)",
            border: `1px solid ${accent}55`,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: accent,
            }}
          />
          <span
            style={{
              fontSize: isVertical ? 20 : 16,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "#e2e8f0",
            }}
          >
            {(activeScene?.title ?? "STORY").toUpperCase()}
          </span>
        </div>

        <div
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: "rgba(5, 7, 14, 0.58)",
            border: "1px solid rgba(148, 163, 184, 0.25)",
            fontSize: isVertical ? 19 : 15,
            fontWeight: 600,
            color: "#cbd5e1",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {(activeScene?.index ?? 0) + 1} / {Math.max(1, scenes.length)}
        </div>
      </div>

      {/* First 3-Second Hook Banner (positioned in upper sky band so character stays clear) */}
      {showHook ? (
        <div
          style={{
            position: "absolute",
            top: isVertical ? 155 : 96,
            left: isVertical ? 48 : 84,
            right: isVertical ? 48 : 84,
            opacity: hookExit,
            transform: `scale(${interpolate(hookSpring, [0, 1], [0.92, 1])}) translateY(${interpolate(
              hookSpring,
              [0, 1],
              [22, 0]
            )}px)`,
          }}
        >
          <div
            style={{
              padding: isVertical ? "22px 28px" : "18px 28px",
              borderRadius: 22,
              background: "rgba(5, 8, 18, 0.68)",
              border: `1.5px solid ${accent}88`,
              boxShadow: "0 18px 42px rgba(0, 0, 0, 0.45)",
            }}
          >
            <div
              style={{
                fontSize: isVertical ? 20 : 16,
                fontWeight: 800,
                letterSpacing: "0.14em",
                color: accent,
                marginBottom: 6,
              }}
            >
              {props.hookSubtitle}
            </div>
            <div
              style={{
                fontSize: isVertical ? 48 : 40,
                lineHeight: 1.08,
                fontWeight: 900,
                color: "#ffffff",
                textShadow: "0 4px 16px rgba(0,0,0,0.65)",
              }}
            >
              {props.hookTitle}
            </div>
          </div>
        </div>
      ) : null}

      {/* Compact Lower-Third Story Tag */}
      <div
        style={{
          position: "absolute",
          bottom: isVertical ? 345 : 175,
          left: isVertical ? 48 : 64,
          opacity: interpolate(lowerThirdEntrance, [0, 1], [0, 0.92]),
          transform: `translateX(${interpolate(
            lowerThirdEntrance,
            [0, 1],
            [-28, 0]
          )}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 18px",
            borderRadius: 14,
            backgroundColor: "rgba(5, 8, 18, 0.62)",
            border: "1px solid rgba(148, 163, 184, 0.22)",
          }}
        >
          <div
            style={{
              width: 5,
              height: 30,
              borderRadius: 999,
              backgroundColor: accent,
            }}
          />
          <div>
            <div
              style={{
                fontSize: isVertical ? 22 : 18,
                fontWeight: 800,
                color: "#f8fafc",
              }}
            >
              {props.lowerThirdTitle}
            </div>
            <div
              style={{
                fontSize: isVertical ? 16 : 14,
                fontWeight: 500,
                color: "#cbd5e1",
              }}
            >
              {visuals.characterRole} · {visuals.environment.replace("_", " ")}
            </div>
          </div>
        </div>
      </div>

      {/* Word-by-Word Kinetic Storytelling Captions */}
      {activeCaption ? (
        <div
          style={{
            position: "absolute",
            bottom: isVertical ? 185 : 80,
            left: 44,
            right: 44,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          {activeCaption.words.map((w, idx) => {
            const isCurrent = idx === activeCaption.activeIndex;
            const bg =
              props.captionStyle === "neon_pill"
                ? isCurrent
                  ? accent
                  : "rgba(5, 8, 18, 0.78)"
                : props.captionStyle === "bold_pop"
                ? isCurrent
                  ? "#facc15"
                  : "rgba(5, 8, 18, 0.72)"
                : "rgba(5, 8, 18, 0.58)";

            const textColor =
              props.captionStyle === "neon_pill"
                ? isCurrent
                  ? "#04121d"
                  : "#f8fafc"
                : props.captionStyle === "bold_pop"
                ? isCurrent
                  ? "#09090b"
                  : "#ffffff"
                : isCurrent
                ? accent
                : "#e2e8f0";

            return (
              <span
                key={`${w.word}-${idx}`}
                style={{
                  padding: isVertical ? "12px 24px" : "9px 18px",
                  borderRadius: 16,
                  backgroundColor: bg,
                  color: textColor,
                  fontSize: isVertical ? 56 : 42,
                  fontWeight: 900,
                  letterSpacing: "-0.01em",
                  textTransform: "uppercase",
                  transform: `scale(${isCurrent ? 1.08 : 0.98})`,
                  boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}

      {/* Minimal Bottom Progress Hairline */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 6,
          backgroundColor: "rgba(255,255,255,0.1)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.min(100, (sceneFrame >= 0 ? frame / Math.max(1, durationInFrames) : 0) * 100)}%`,
            backgroundColor: accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
