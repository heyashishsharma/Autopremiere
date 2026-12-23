import type {
  AnimationStyleId,
  CaptionWord,
  ColorGradePreset,
  StoryboardScene,
  StyleProfile,
} from "../lib/types";

export interface AutopremiereVideoProps extends Record<string, unknown> {
  topic: string;
  hookTitle: string;
  hookSubtitle: string;
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  scenes: StoryboardScene[];
  captions: CaptionWord[];
  captionsEnabled: boolean;
  captionStyle: "bold_pop" | "neon_pill" | "minimal_clean" | "torn_paper" | "comic_outline";
  colorGrade: ColorGradePreset;
  animationStyle?: AnimationStyleId;
  styleProfile?: StyleProfile | null;
  audioSrc?: string;
  durationInFrames: number;
  width: number;
  height: number;
}

export const DEFAULT_VIDEO_PROPS: AutopremiereVideoProps = {
  topic: "The best gadgets to make traveling easier",
  hookTitle: "TRAVEL SMARTER EVERY MILE",
  hookSubtitle: "A SHORT VISUAL STORY",
  lowerThirdTitle: "Journey Tech Story",
  lowerThirdSubtitle: "Story Mode · Autopremiere",
  scenes: [
    {
      id: "scene-1",
      index: 0,
      title: "Terminal Departure",
      keyPointLabel: "FRICTION",
      keyPointValue: "60% LESS",
      narration:
        "Stepping into a packed terminal before dawn used to mean endless stress and tangled cables.",
      visualPrompt: "Traveler walking through sunlit airport terminal with suitcase",
      accentColor: "#fbbf24",
      bgGradient: ["#1e1b4b", "#7c2d12"],
      startSec: 0,
      durationSec: 4,
      visuals: {
        environment: "airport_terminal",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Traveler",
        characterAction: "walking",
        characterExpression: "determined",
        prop: "suitcase",
        cameraMotion: "push_in",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
    },
    {
      id: "scene-2",
      index: 1,
      title: "Midnight City Layover",
      keyPointLabel: "UPGRADE",
      keyPointValue: "3X SPEED",
      narration:
        "With one pocket smart gadget and noise-canceling focus, every connection turns effortless.",
      visualPrompt: "Traveler checking smart gadget in neon city rain",
      accentColor: "#38bdf8",
      bgGradient: ["#090d1a", "#1e1b4b"],
      startSec: 4,
      durationSec: 4,
      visuals: {
        environment: "city_night",
        lightingMood: "neon_night",
        weatherEffect: "rain",
        characterRole: "Traveler",
        characterAction: "holding_prop",
        characterExpression: "amazed",
        prop: "smart_gadget",
        cameraMotion: "pan_right",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
    },
  ],
  captions: [
    { word: "Stepping", startSec: 0.2, endSec: 0.6 },
    { word: "into", startSec: 0.6, endSec: 0.9 },
    { word: "a", startSec: 0.9, endSec: 1.05 },
    { word: "new", startSec: 1.05, endSec: 1.35 },
    { word: "journey", startSec: 1.35, endSec: 1.85 },
    { word: "effortlessly.", startSec: 1.85, endSec: 2.5 },
  ],
  captionsEnabled: true,
  captionStyle: "bold_pop",
  colorGrade: "cinematic_warm",
  durationInFrames: 240,
  width: 1080,
  height: 1920,
};
