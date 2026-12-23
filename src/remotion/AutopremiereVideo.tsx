import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  AmbientLightLeakOverlay,
  FlashCutBloom,
  KeyPointCalloutCard,
  KineticCaptionsOverlay,
  KineticHookCard,
  StorySegmentProgressBar,
} from "./ReelMotionEffects";
import { StorySceneCanvas } from "./StorySceneCanvas";
import { resolveEffectiveStyleProfile } from "../lib/engines/style-presets";
import type { AutopremiereVideoProps } from "./types";
import type { StorySceneVisuals } from "../lib/types";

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

export const AutopremiereVideo: React.FC<AutopremiereVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const timeSec = frame / fps;
  const totalSec = Math.max(1, (props.durationInFrames || durationInFrames) / fps);
  const isVertical = height > width;

  const scenes = props.scenes.length > 0 ? props.scenes : [];
  const rawTotalSceneSec =
    scenes.reduce((acc, s) => acc + Math.max(1, s.durationSec), 0) || totalSec;

  let accumFrames = 0;
  const sceneSlices = scenes.map((s, idx) => {
    const startFrame = accumFrames;
    const isLast = idx === scenes.length - 1;
    const durFrames = isLast
      ? Math.max(1, durationInFrames - accumFrames)
      : Math.max(
          1,
          Math.round((Math.max(1, s.durationSec) / rawTotalSceneSec) * durationInFrames)
        );
    accumFrames += durFrames;
    return {
      scene: s,
      startFrame,
      durFrames,
      startSec: startFrame / fps,
      durationSec: durFrames / fps,
    };
  });

  const activeSlice =
    sceneSlices.find(
      (sl) => frame >= sl.startFrame && frame < sl.startFrame + sl.durFrames
    ) ?? sceneSlices[sceneSlices.length - 1];

  const activeScene = activeSlice?.scene;
  const activeSceneIndex = activeScene?.index ?? 0;
  const sceneStartSec = activeSlice?.startSec ?? 0;
  const scaledSceneDuration = activeSlice?.durationSec ?? totalSec;
  const sceneTimeSec = Math.max(0, timeSec - sceneStartSec);
  const sceneFrame = Math.round(sceneTimeSec * fps);

  // Snappy transition entrance + chapter badge slide
  const sceneOpacity = interpolate(sceneTimeSec, [0, 0.2], [0.68, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chapterSlide = spring({
    frame: Math.min(18, sceneFrame),
    fps,
    config: { damping: 16, stiffness: 200 },
  });

  // Lower-third editorial card spring
  const lowerThirdEntrance = spring({
    frame: Math.max(0, frame - Math.round(fps * 0.85)),
    fps,
    config: { damping: 16, stiffness: 150 },
  });

  const activeWord = props.captions.find(
    (w) => timeSec >= w.startSec - 0.05 && timeSec <= w.endSec + 0.14
  );
  const hasActiveWord = Boolean(activeWord);
  const activeSpeakerId = activeWord?.speakerId;

  const activeStyle = resolveEffectiveStyleProfile(
    props.animationStyle,
    props.styleProfile
  );
  const accent =
    activeStyle.styleKind !== "auto_story"
      ? activeStyle.palette.accent
      : activeScene?.accentColor ?? "#38bdf8";
  const visuals = activeScene?.visuals ?? FALLBACK_VISUALS;
  const hasHookVisible = timeSec <= 3.25;
  const effectiveCaptionStyle =
    props.captionStyle || activeStyle.typography.captionVariant || "bold_pop";

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#05070c",
        color: "#f8fafc",
        fontFamily:
          '"Nirmala UI", "Noto Sans Devanagari", Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        overflow: "hidden",
      }}
    >
      {props.audioSrc ? <Audio src={props.audioSrc} /> : null}

      {/* Full-Screen Storytelling Environment + Per-Scene Video Sequences */}
      {sceneSlices.length > 0 ? (
        sceneSlices.map((slice) => {
          const sAccent =
            activeStyle.styleKind !== "auto_story"
              ? activeStyle.palette.accent
              : slice.scene.accentColor ?? "#38bdf8";
          const sVisuals = slice.scene.visuals ?? FALLBACK_VISUALS;
          return (
            <Sequence
              key={slice.scene.id || slice.scene.index}
              from={slice.startFrame}
              durationInFrames={slice.durFrames}
              layout="none"
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: interpolate(
                    Math.max(0, timeSec - slice.startSec),
                    [0, 0.2],
                    [0.72, 1],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                  ),
                }}
              >
                <StorySceneCanvas
                  visuals={sVisuals}
                  brollMediaUrl={slice.scene.brollUrl}
                  sceneTitle={slice.scene.title}
                  keyPointValue={slice.scene.keyPointValue}
                  sceneIndex={slice.scene.index}
                  styleProfile={activeStyle}
                  characters={props.characters}
                  charactersInScene={slice.scene.charactersInScene}
                  dialogue={slice.scene.dialogue}
                  hasActiveWord={hasActiveWord}
                  activeSpeakerId={activeSpeakerId}
                  accentColor={sAccent}
                  timeSec={timeSec}
                  sceneTimeSec={Math.max(0, timeSec - slice.startSec)}
                  sceneDurationSec={slice.durationSec}
                  width={width}
                  height={height}
                />
              </div>
            </Sequence>
          );
        })
      ) : (
        <div style={{ position: "absolute", inset: 0, opacity: sceneOpacity }}>
          <StorySceneCanvas
            visuals={visuals}
            brollMediaUrl={activeScene?.brollUrl}
            sceneTitle={activeScene?.title}
            keyPointValue={activeScene?.keyPointValue}
            sceneIndex={activeSceneIndex}
            styleProfile={activeStyle}
            characters={props.characters}
            charactersInScene={activeScene?.charactersInScene}
            dialogue={activeScene?.dialogue}
            hasActiveWord={hasActiveWord}
            activeSpeakerId={activeSpeakerId}
            accentColor={accent}
            timeSec={timeSec}
            sceneTimeSec={sceneTimeSec}
            sceneDurationSec={scaledSceneDuration}
            width={width}
            height={height}
          />
        </div>
      )}

      {/* Atmospheric Light Leaks, Specular Rays & Live Equalizer Bars */}
      <AmbientLightLeakOverlay
        timeSec={timeSec}
        sceneTimeSec={sceneTimeSec}
        accentColor={accent}
        hasActiveWord={hasActiveWord}
        isVertical={isVertical}
        styleKind={activeStyle.styleKind}
      />

      {/* Luminous Flash-Cut Bloom across Scene Transitions */}
      <FlashCutBloom
        sceneTimeSec={sceneTimeSec}
        sceneDurationSec={scaledSceneDuration}
        sceneIndex={activeSceneIndex}
        accentColor={accent}
      />

      {/* Instagram Stories Segmented Top Bar */}
      <StorySegmentProgressBar
        scenes={scenes}
        activeSceneIndex={activeSceneIndex}
        sceneTimeSec={sceneTimeSec}
        scaledSceneDuration={scaledSceneDuration}
        accentColor={accent}
        isVertical={isVertical}
      />

      {/* Animated Chapter Pill + Beat Counter */}
      <div
        style={{
          position: "absolute",
          top: isVertical ? 66 : 42,
          left: isVertical ? 40 : 56,
          right: isVertical ? 40 : 56,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: interpolate(chapterSlide, [0, 1], [0.4, 0.96]),
          transform: `translateY(${interpolate(chapterSlide, [0, 1], [-12, 0])}px)`,
          zIndex: 25,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(6, 10, 22, 0.72)",
            border: `1.5px solid ${accent}88`,
            boxShadow: `0 10px 26px rgba(0,0,0,0.45)`,
          }}
        >
          <div
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              backgroundColor: accent,
              boxShadow: `0 0 10px ${accent}`,
            }}
          />
          <span
            style={{
              fontSize: isVertical ? 19 : 15,
              fontWeight: 800,
              letterSpacing: "0.09em",
              color: "#f8fafc",
            }}
          >
            {(activeScene?.title ?? "STORY").toUpperCase()}
          </span>
        </div>

        <div
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: "rgba(6, 10, 22, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            fontSize: isVertical ? 18 : 14,
            fontWeight: 700,
            color: "#e2e8f0",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {String(activeSceneIndex + 1).padStart(2, "0")} /{" "}
          {String(Math.max(1, scenes.length)).padStart(2, "0")}
        </div>
      </div>

      {/* Staggered Word-Slam 0-3.2s Opening Hook Card */}
      <KineticHookCard
        hookTitle={props.hookTitle}
        hookSubtitle={props.hookSubtitle}
        accentColor={accent}
        isVertical={isVertical}
        styleProfile={activeStyle}
      />

      {/* Per-Scene Animated Stat / Key-Point Callout Badge (with DigitRoll) */}
      <KeyPointCalloutCard
        label={activeScene?.keyPointLabel}
        value={activeScene?.keyPointValue}
        sceneFrame={sceneFrame}
        sceneTimeSec={sceneTimeSec}
        accentColor={accent}
        hasHookVisible={hasHookVisible}
        isVertical={isVertical}
      />

      {/* Compact Story Location & Tag Badge (shows cleanly in top-left once opening hook clears) */}
      {!hasHookVisible && (
        <div
          style={{
            position: "absolute",
            top: isVertical ? 130 : 100,
            left: isVertical ? 40 : 56,
            opacity: interpolate(lowerThirdEntrance, [0, 1], [0, 0.9]),
            zIndex: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 16px",
              borderRadius: 14,
              backgroundColor: "rgba(6, 10, 22, 0.68)",
              border: `1px solid ${accent}44`,
              boxShadow: "0 12px 26px rgba(0, 0, 0, 0.36)",
            }}
          >
            <div
              style={{
                width: 4,
                height: 26,
                borderRadius: 999,
                backgroundColor: accent,
                boxShadow: `0 0 10px ${accent}`,
              }}
            />
            <div>
              <div
                style={{
                  fontSize: isVertical ? 19 : 15,
                  fontWeight: 800,
                  color: "#f8fafc",
                }}
              >
                {props.lowerThirdTitle}
              </div>
              <div
                style={{
                  fontSize: isVertical ? 13 : 11,
                  fontWeight: 600,
                  color: "#cbd5e1",
                }}
              >
                {activeWord?.speakerName ? `${activeWord.speakerName} · ` : ""}
                {visuals.environment.replace(/_/g, " ")}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Energy 3-Word Kinetic Instagram & Styled Captions */}
      {props.captionsEnabled ? (
        <KineticCaptionsOverlay
          captions={props.captions}
          captionStyle={effectiveCaptionStyle}
          accentColor={accent}
          timeSec={timeSec}
          isVertical={isVertical}
        />
      ) : null}

      {/* Minimal Bottom Progress Hairline */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 5,
          backgroundColor: "rgba(255,255,255,0.12)",
          zIndex: 30,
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
