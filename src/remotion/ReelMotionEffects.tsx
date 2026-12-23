import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { AnimationStyleId, CaptionWord, StoryboardScene, StyleProfile } from "../lib/types";

const DIGITS = "0123456789";

/** Odometer digit roll inspired by Shotcraft DigitRoll / AutoClip counter_roll. */
export const ReelDigitRoll: React.FC<{
  value: string;
  localFrame: number;
  fontSize: number;
  color: string;
}> = ({ value, localFrame, fontSize, color }) => {
  const lineH = Math.round(fontSize * 1.15);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        overflow: "hidden",
        height: lineH,
        lineHeight: `${lineH}px`,
      }}
    >
      {value.split("").map((ch, idx) => {
        const target = DIGITS.indexOf(ch);
        if (target < 0) {
          return (
            <span
              key={`${ch}-${idx}`}
              style={{
                fontSize,
                lineHeight: `${lineH}px`,
                color,
                fontWeight: 900,
              }}
            >
              {ch}
            </span>
          );
        }
        const t = interpolate(
          localFrame,
          [4 + idx * 3, 24 + idx * 3],
          [0, 1],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.22, 0.85, 0.25, 1),
          }
        );
        const offset = (10 + target) * t * lineH;
        return (
          <span
            key={`${ch}-${idx}`}
            style={{
              display: "inline-block",
              height: lineH,
              overflow: "hidden",
            }}
          >
            <span
              style={{
                display: "block",
                transform: `translateY(${-offset}px)`,
              }}
            >
              {(DIGITS + DIGITS).split("").map((d, j) => (
                <span
                  key={j}
                  style={{
                    display: "block",
                    fontSize,
                    lineHeight: `${lineH}px`,
                    fontWeight: 900,
                    color,
                  }}
                >
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
};

/** Instagram Stories segmented multi-scene progress indicator at top edge. */
export const StorySegmentProgressBar: React.FC<{
  scenes: StoryboardScene[];
  activeSceneIndex: number;
  sceneTimeSec: number;
  scaledSceneDuration: number;
  accentColor: string;
  isVertical: boolean;
}> = ({
  scenes,
  activeSceneIndex,
  sceneTimeSec,
  scaledSceneDuration,
  accentColor,
  isVertical,
}) => {
  const count = Math.max(1, scenes.length);
  const progress = Math.min(
    1,
    Math.max(0, sceneTimeSec / Math.max(0.5, scaledSceneDuration))
  );

  return (
    <div
      style={{
        position: "absolute",
        top: isVertical ? 34 : 20,
        left: isVertical ? 40 : 56,
        right: isVertical ? 40 : 56,
        display: "flex",
        alignItems: "center",
        gap: isVertical ? 10 : 12,
        zIndex: 30,
      }}
    >
      {Array.from({ length: count }).map((_, idx) => {
        const fillPct =
          idx < activeSceneIndex ? 100 : idx === activeSceneIndex ? progress * 100 : 0;
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: isVertical ? 7 : 5,
              borderRadius: 999,
              backgroundColor: "rgba(255, 255, 255, 0.22)",
              overflow: "hidden",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
            }}
          >
            <div
              style={{
                width: `${fillPct}%`,
                height: "100%",
                borderRadius: 999,
                background:
                  idx === activeSceneIndex
                    ? `linear-gradient(90deg, ${accentColor}, #ffffff)`
                    : "rgba(255, 255, 255, 0.88)",
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/** Luminous flash-cut bloom across scene transition boundaries. */
export const FlashCutBloom: React.FC<{
  sceneTimeSec: number;
  sceneDurationSec: number;
  sceneIndex: number;
  accentColor: string;
}> = ({ sceneTimeSec, sceneDurationSec, sceneIndex, accentColor }) => {
  const enterFlash =
    sceneIndex > 0
      ? interpolate(sceneTimeSec, [0, 0.04, 0.24], [0.72, 0.82, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : interpolate(sceneTimeSec, [0, 0.16], [0.35, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const exitLead = interpolate(
    sceneDurationSec - sceneTimeSec,
    [0, 0.14],
    [0.42, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const opacity = Math.min(0.88, Math.max(enterFlash, exitLead));
  if (opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity,
        background: `radial-gradient(ellipse at 50% 42%, #fff9ed 0%, ${accentColor}99 42%, transparent 78%)`,
        mixBlendMode: "screen",
        zIndex: 18,
      }}
    />
  );
};

/** Ambient light leaks, subtle editorial frame corner marks, and audio waveform bars. */
export const AmbientLightLeakOverlay: React.FC<{
  timeSec: number;
  sceneTimeSec: number;
  accentColor: string;
  hasActiveWord: boolean;
  isVertical: boolean;
  styleKind?: AnimationStyleId;
}> = ({
  timeSec,
  sceneTimeSec,
  accentColor,
  hasActiveWord,
  isVertical,
  styleKind = "auto_story",
}) => {
  const sweepPct = ((sceneTimeSec * 46) % 140) - 20;
  const orbX = 50 + Math.sin(timeSec * 0.7) * 28;
  const orbY = 30 + Math.cos(timeSec * 0.55) * 14;
  const barCount = 9;
  const isTactile = styleKind === "paper_cutout" || styleKind === "rubber_hose";

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 12 }}>
      {/* Soft shifting atmospheric color glow (softened for paper/vintage dioramas) */}
      {!isTactile ? (
        <>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(560px 560px at ${orbX}% ${orbY}%, ${accentColor}26 0%, transparent 72%)`,
              mixBlendMode: "screen",
            }}
          />

          <div
            style={{
              position: "absolute",
              top: "-20%",
              bottom: "-20%",
              left: `${sweepPct}%`,
              width: isVertical ? 160 : 240,
              transform: "rotate(18deg)",
              background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.06), ${accentColor}1a, transparent)`,
            }}
          />

          <div
            style={{
              position: "absolute",
              inset: isVertical ? 28 : 22,
              borderRadius: 24,
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          />
        </>
      ) : null}

      {/* Subtle bottom speech-reactive equalizer bars */}
      <div
        style={{
          position: "absolute",
          bottom: isVertical ? 96 : 36,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: isVertical ? 8 : 6,
          opacity: 0.72,
        }}
      >
        {Array.from({ length: barCount }).map((_, idx) => {
          const wave = Math.abs(Math.sin(timeSec * 9.5 + idx * 0.85));
          const minH = hasActiveWord ? 10 : 5;
          const maxH = hasActiveWord ? (isVertical ? 34 : 24) : 12;
          const barH = Math.round(minH + wave * (maxH - minH));
          return (
            <div
              key={idx}
              style={{
                width: isVertical ? 5 : 4,
                height: barH,
                borderRadius: 999,
                backgroundColor: idx % 2 === 0 ? accentColor : "#f8fafc",
                opacity: idx === 4 ? 0.95 : 0.65,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

/** Staggered word-slam opening hook card (0s-3.2s) inspired by Ink Press TitleCard & Paper-Cut Moral cards. */
export const KineticHookCard: React.FC<{
  hookTitle: string;
  hookSubtitle: string;
  accentColor: string;
  isVertical: boolean;
  styleProfile?: StyleProfile | null;
}> = ({ hookTitle, hookSubtitle, accentColor, isVertical, styleProfile }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeSec = frame / fps;

  if (timeSec > 3.25) return null;

  const styleKind: AnimationStyleId = styleProfile?.styleKind ?? "auto_story";
  const isPaper = styleKind === "paper_cutout" || styleKind === "rubber_hose";
  const isComic = styleKind === "comic_3d" || styleKind === "cartoon_90s";

  const cardSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 185 },
  });
  const exitT = interpolate(timeSec, [2.7, 3.2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitY = interpolate(timeSec, [2.7, 3.2], [0, -28], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const underlineScale = interpolate(frame, [10, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 0, 0.2, 1),
  });

  const words = hookTitle.trim().split(/\s+/).filter(Boolean);
  const highlightThreshold = Math.max(0, words.length - 2);

  const cardBg = isPaper
    ? styleKind === "rubber_hose"
      ? "#efe4cd"
      : "#fbf8f0"
    : isComic
    ? "#18181b"
    : "linear-gradient(155deg, rgba(8, 12, 24, 0.84) 0%, rgba(15, 23, 42, 0.72) 100%)";

  const mainTextColor = isPaper ? "#18181b" : "#ffffff";
  const accentTextColor = isPaper ? "#dc2626" : accentColor;

  return (
    <div
      style={{
        position: "absolute",
        top: isVertical ? 148 : 88,
        left: isVertical ? 48 : 84,
        right: isVertical ? 48 : 84,
        opacity: exitT,
        transform: `scale(${interpolate(cardSpring, [0, 1], [0.92, 1])}) translateY(${
          interpolate(cardSpring, [0, 1], [24, 0]) + exitY
        }px) rotate(${isPaper ? "-0.8deg" : "0deg"})`,
        zIndex: 26,
      }}
    >
      <div
        style={{
          position: "relative",
          padding: isVertical ? "28px 32px 26px" : "22px 32px 20px",
          borderRadius: isComic ? 16 : 26,
          background: cardBg,
          border: isComic
            ? "4px solid #09090b"
            : isPaper
            ? "2px solid #e7decb"
            : `1.5px solid ${accentColor}99`,
          boxShadow: isComic
            ? `8px 8px 0 #09090b`
            : isPaper
            ? "0 20px 44px rgba(15, 10, 5, 0.42)"
            : `0 24px 56px rgba(0, 0, 0, 0.56), 0 0 40px ${accentColor}30`,
          overflow: "hidden",
        }}
      >
        {/* Subtle animated accent rim at top edge */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: isPaper ? 6 : 4,
            background: isPaper
              ? accentTextColor
              : `linear-gradient(90deg, ${accentColor}, #ffffff, ${accentColor})`,
            opacity: 0.95,
          }}
        />

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 14px",
            borderRadius: 999,
            backgroundColor: isPaper ? "#f3ebd8" : `${accentColor}24`,
            border: isPaper ? `1px solid ${accentTextColor}55` : `1px solid ${accentColor}66`,
            marginBottom: 14,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              backgroundColor: accentTextColor,
              boxShadow: isPaper ? undefined : `0 0 12px ${accentColor}`,
            }}
          />
          <span
            style={{
              fontSize: isVertical ? 20 : 16,
              fontWeight: 800,
              letterSpacing: "0.14em",
              color: accentTextColor,
              textTransform: "uppercase",
            }}
          >
            {hookSubtitle}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: "0.26em",
            rowGap: "0.08em",
            fontSize: isVertical ? 54 : 44,
            lineHeight: 1.08,
            fontWeight: 900,
            letterSpacing: "-0.02em",
            color: mainTextColor,
            textShadow: isPaper ? undefined : "0 4px 18px rgba(0,0,0,0.6)",
          }}
        >
          {words.map((rawWord, idx) => {
            const cleaned = rawWord.replace(/^\*|\*$/g, "");
            const isAccent = rawWord.startsWith("*") || idx >= highlightThreshold;
            const delay = 2 + idx * 3;
            const t = interpolate(frame, [delay, delay + 9], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.2, 0.78, 0.25, 1),
            });
            return (
              <span
                key={`${cleaned}-${idx}`}
                style={{
                  display: "inline-block",
                  opacity: t,
                  transform: `scale(${1.22 - 0.22 * t}) translateY(${(1 - t) * 14}px)`,
                  filter: `blur(${(1 - t) * 6}px)`,
                  color: isAccent ? accentTextColor : mainTextColor,
                  fontStyle: isAccent ? "italic" : "normal",
                }}
              >
                {cleaned}
              </span>
            );
          })}
        </div>

        {/* Animated growing underline */}
        <div
          style={{
            marginTop: 18,
            height: 5,
            width: isVertical ? 220 : 260,
            borderRadius: 999,
            background: isPaper ? accentTextColor : `linear-gradient(90deg, ${accentColor}, #fde047)`,
            transform: `scaleX(${underlineScale})`,
            transformOrigin: "left center",
          }}
        />
      </div>
    </div>
  );
};

/** Floating animated key-point / metric card triggered per scene (when label or value exists). */
export const KeyPointCalloutCard: React.FC<{
  label?: string;
  value?: string;
  sceneFrame: number;
  sceneTimeSec: number;
  accentColor: string;
  hasHookVisible: boolean;
  isVertical: boolean;
}> = ({
  label,
  value,
  sceneFrame,
  sceneTimeSec,
  accentColor,
  hasHookVisible,
  isVertical,
}) => {
  const { fps } = useVideoConfig();
  if (!label && !value) return null;
  // Delay slightly while opening hook card occupies top band on scene 0
  const startOffset = hasHookVisible ? 1.55 : 0.35;
  if (sceneTimeSec < startOffset) return null;

  const localFrame = Math.max(0, Math.round((sceneTimeSec - startOffset) * fps));
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 190 },
  });
  const hasDigits = Boolean(value && /\d/.test(value));

  return (
    <div
      style={{
        position: "absolute",
        top: isVertical ? (hasHookVisible ? 430 : 162) : 96,
        right: isVertical ? 48 : 64,
        opacity: interpolate(pop, [0, 1], [0, 0.96]),
        transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px) scale(${interpolate(
          pop,
          [0, 1],
          [0.9, 1]
        )})`,
        zIndex: 22,
      }}
    >
      <div
        style={{
          padding: isVertical ? "14px 20px" : "12px 18px",
          borderRadius: 18,
          background: "rgba(6, 10, 22, 0.78)",
          border: `1.5px solid ${accentColor}88`,
          boxShadow: `0 16px 36px rgba(0, 0, 0, 0.45), 0 0 24px ${accentColor}28`,
          minWidth: isVertical ? 168 : 148,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: value ? 4 : 0,
          }}
        >
          <span
            style={{
              fontSize: isVertical ? 16 : 13,
              fontWeight: 800,
              letterSpacing: "0.12em",
              color: "#cbd5e1",
              textTransform: "uppercase",
            }}
          >
            {label || "KEY BEAT"}
          </span>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: accentColor,
            }}
          />
        </div>
        {value ? (
          hasDigits ? (
            <ReelDigitRoll
              value={value}
              localFrame={localFrame + Math.min(8, sceneFrame)}
              fontSize={isVertical ? 38 : 30}
              color={accentColor}
            />
          ) : (
            <div
              style={{
                fontSize: isVertical ? 32 : 26,
                fontWeight: 900,
                letterSpacing: "-0.01em",
                color: accentColor,
              }}
            >
              {value}
            </div>
          )
        ) : null}
      </div>
    </div>
  );
};

function getCaptionPhrase(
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
        if (captions[i + 1].startSec - captions[i].endSec < 0.48) {
          idx = i;
          break;
        }
      }
    }
  }
  if (idx === -1) return null;

  const phraseStart = Math.floor(idx / 3) * 3;
  const phrase = captions.slice(phraseStart, phraseStart + 3);
  return { words: phrase, activeIndex: idx - phraseStart };
}

/** High-energy 3-word spring-pop Instagram & Paper-Strip subtitles (torn_paper / comic_outline / bold_pop / neon_pill / minimal_clean). */
export const KineticCaptionsOverlay: React.FC<{
  captions: CaptionWord[];
  captionStyle: "bold_pop" | "neon_pill" | "minimal_clean" | "torn_paper" | "comic_outline";
  accentColor: string;
  timeSec: number;
  isVertical: boolean;
}> = ({ captions, captionStyle, accentColor, timeSec, isVertical }) => {
  const { fps } = useVideoConfig();
  const active = getCaptionPhrase(captions, timeSec);
  if (!active) return null;

  const activeWord = active.words[active.activeIndex] ?? active.words[0];
  const speakerName = activeWord?.speakerName;
  const speakerColor = activeWord?.speakerColor || accentColor;

  // Paper-Cut Moral Story caption strip: iconic white/ivory torn paper banner with dark bold + red active keyword
  if (captionStyle === "torn_paper") {
    return (
      <div
        style={{
          position: "absolute",
          bottom: isVertical ? 156 : 70,
          left: isVertical ? 48 : 80,
          right: isVertical ? 48 : 80,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          zIndex: 28,
        }}
      >
        {speakerName && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 14px",
              borderRadius: 6,
              backgroundColor: speakerColor,
              color: "#ffffff",
              fontSize: isVertical ? 20 : 16,
              fontWeight: 900,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              boxShadow: "0 6px 14px rgba(0,0,0,0.45)",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: "#ffffff",
              }}
            />
            {speakerName}
          </div>
        )}
        <div
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            columnGap: isVertical ? 20 : 16,
            rowGap: 6,
            padding: isVertical ? "16px 34px" : "12px 28px",
            backgroundColor: "#fbf8f0",
            borderRadius: 6,
            border: "2px solid #ebe2ce",
            boxShadow: "0 14px 32px rgba(10, 6, 2, 0.55), 0 3px 0 #d6cbb2",
            transform: "rotate(-0.8deg)",
          }}
        >
          {active.words.map((w, idx) => {
            const isCurrent = idx === active.activeIndex;
            const elapsedFrames = Math.max(0, Math.round((timeSec - w.startSec) * fps));
            const wordSpring = spring({
              frame: isCurrent ? elapsedFrames : 6,
              fps,
              config: { damping: 14, stiffness: 260, mass: 0.7 },
            });
            const scale = isCurrent ? interpolate(wordSpring, [0, 1], [0.94, 1.07]) : 1;
            return (
              <span
                key={`${w.word}-${w.startSec}-${idx}`}
                style={{
                  display: "inline-block",
                  padding: isVertical ? "0 4px" : "0 3px",
                  fontSize: isVertical ? 48 : 38,
                  fontWeight: 900,
                  lineHeight: 1.05,
                  letterSpacing: "-0.01em",
                  textTransform: "uppercase",
                  color: isCurrent ? "#dc2626" : "#18181b",
                  transform: `scale(${scale})`,
                  transformOrigin: "center center",
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        bottom: isVertical ? 164 : 74,
        left: isVertical ? 48 : 72,
        right: isVertical ? 48 : 72,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 10,
        zIndex: 28,
      }}
    >
      {speakerName && (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 14px",
            borderRadius: 999,
            backgroundColor: "rgba(9, 13, 26, 0.86)",
            border: `2px solid ${speakerColor}`,
            color: "#ffffff",
            fontSize: isVertical ? 20 : 16,
            fontWeight: 900,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            boxShadow: `0 6px 16px ${speakerColor}44`,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              backgroundColor: speakerColor,
              boxShadow: `0 0 8px ${speakerColor}`,
            }}
          />
          {speakerName}
        </div>
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: isVertical ? 14 : 12,
          flexWrap: "wrap",
        }}
      >
        {active.words.map((w, idx) => {
        const isCurrent = idx === active.activeIndex;
        const isPast = idx < active.activeIndex;
        const elapsedFrames = Math.max(0, Math.round((timeSec - w.startSec) * fps));
        const wordSpring = spring({
          frame: isCurrent ? elapsedFrames : 6,
          fps,
          config: { damping: 12, stiffness: 260, mass: 0.7 },
        });

        const popScale = isCurrent
          ? interpolate(wordSpring, [0, 1], [0.9, 1.1])
          : isPast
          ? 1.0
          : 0.96;
        const popY = isCurrent ? interpolate(wordSpring, [0, 1], [6, -6]) : 0;

        const isMinimal = captionStyle === "minimal_clean";
        const isComic = captionStyle === "comic_outline";
        const bg = isComic
          ? isCurrent
            ? "#facc15"
            : "#ffffff"
          : isMinimal
          ? "rgba(5, 8, 18, 0.58)"
          : captionStyle === "neon_pill"
          ? isCurrent
            ? accentColor
            : "rgba(5, 8, 18, 0.8)"
          : isCurrent
          ? "#facc15"
          : "rgba(5, 8, 18, 0.78)";

        const textColor = isComic
          ? "#09090b"
          : isMinimal
          ? isCurrent
            ? accentColor
            : isPast
            ? "#ffffff"
            : "rgba(248, 250, 252, 0.65)"
          : captionStyle === "neon_pill"
          ? isCurrent
            ? "#03101a"
            : isPast
            ? "#ffffff"
            : "rgba(248, 250, 252, 0.68)"
          : isCurrent
          ? "#09090b"
          : isPast
          ? "#ffffff"
          : "rgba(248, 250, 252, 0.72)";

        const shadow = isComic
          ? "5px 5px 0 #09090b"
          : isCurrent
          ? captionStyle === "neon_pill"
            ? `0 14px 34px ${accentColor}66, 0 8px 20px rgba(0,0,0,0.6)`
            : captionStyle === "bold_pop"
            ? "0 14px 34px rgba(250, 204, 21, 0.45), 0 8px 20px rgba(0,0,0,0.6)"
            : "0 12px 26px rgba(0,0,0,0.65)"
          : "0 10px 22px rgba(0,0,0,0.5)";

        return (
          <span
            key={`${w.word}-${w.startSec}-${idx}`}
            style={{
              position: "relative",
              padding: isVertical ? "11px 22px" : "8px 18px",
              borderRadius: isComic ? 10 : isMinimal ? 12 : 16,
              backgroundColor: bg,
              color: textColor,
              fontSize: isVertical ? 52 : 40,
              fontWeight: 900,
              letterSpacing: "-0.015em",
              lineHeight: 1.08,
              textTransform: "uppercase",
              transform: `scale(${popScale}) translateY(${popY}px) rotate(${
                isComic ? (idx % 2 === 0 ? "-1.5deg" : "1deg") : "0deg"
              })`,
              border: isComic
                ? "3px solid #09090b"
                : isMinimal && isCurrent
                ? `2px solid ${accentColor}`
                : "1px solid rgba(255,255,255,0.12)",
              boxShadow: shadow,
            }}
          >
            {w.word}
          </span>
        );
      })}
      </div>
    </div>
  );
};
