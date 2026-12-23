import { getEnvValue } from "../env";
import type {
  CameraMotion,
  CharacterAction,
  CharacterExpression,
  DialogueLine,
  LightingMood,
  SceneProp,
  StoryboardScene,
  StoryCharacterDef,
  StoryEnvironment,
  StorySceneVisuals,
  StyleProfile,
  VideoLanguage,
  VideoMetadata,
  VideoScript,
  WeatherEffect,
} from "../types";

const VALID_ENVIRONMENTS: StoryEnvironment[] = [
  "airport_terminal",
  "city_night",
  "mountain_storm",
  "ocean_horizon",
  "cozy_workshop",
  "tech_lab",
  "desert_expedition",
  "forest_trail",
];

const VALID_LIGHTING: LightingMood[] = [
  "golden_hour",
  "neon_night",
  "stormy_blue",
  "warm_indoor",
  "cyber_glow",
];

const VALID_WEATHER: WeatherEffect[] = [
  "rain",
  "snow",
  "embers",
  "dust_motes",
  "stars",
  "sunbeams",
  "none",
];

const VALID_ACTIONS: CharacterAction[] = [
  "walking",
  "running",
  "holding_prop",
  "thinking",
  "celebrating",
  "looking_up",
];

const VALID_EXPRESSIONS: CharacterExpression[] = [
  "curious",
  "determined",
  "amazed",
  "relieved",
  "focused",
];

const VALID_PROPS: SceneProp[] = [
  "suitcase",
  "smart_gadget",
  "headphones",
  "compass",
  "lantern",
  "backpack",
  "laptop",
  "hologram",
  "camera",
  "coffee_mug",
  "none",
];

const VALID_CAMERA: CameraMotion[] = [
  "push_in",
  "pan_left",
  "pan_right",
  "crane_up",
];

const ENV_PALETTES: Record<
  StoryEnvironment,
  { accent: string; gradient: [string, string] }
> = {
  airport_terminal: { accent: "#fbbf24", gradient: ["#1e1b4b", "#7c2d12"] },
  city_night: { accent: "#38bdf8", gradient: ["#090d1a", "#1e1b4b"] },
  mountain_storm: { accent: "#60a5fa", gradient: ["#08111e", "#1e293b"] },
  ocean_horizon: { accent: "#2dd4bf", gradient: ["#061626", "#0f3443"] },
  cozy_workshop: { accent: "#f59e0b", gradient: ["#1c1208", "#3b2314"] },
  tech_lab: { accent: "#818cf8", gradient: ["#070b19", "#172554"] },
  desert_expedition: { accent: "#fb923c", gradient: ["#2a1205", "#7c2d12"] },
  forest_trail: { accent: "#34d399", gradient: ["#051910", "#064e3b"] },
};

function inferStoryArcVisuals(topic: string, count: number): StorySceneVisuals[] {
  const t = topic.toLowerCase();
  let pool: StorySceneVisuals[];

  if (/(travel|trip|flight|airport|holiday|vacation|hotel|luggage|gadget|सफर|यात्रा)/.test(t)) {
    pool = [
      {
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
      {
        environment: "city_night",
        lightingMood: "neon_night",
        weatherEffect: "rain",
        characterRole: "Traveler",
        characterAction: "holding_prop",
        characterExpression: "curious",
        prop: "smart_gadget",
        cameraMotion: "pan_right",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
      {
        environment: "cozy_workshop",
        lightingMood: "warm_indoor",
        weatherEffect: "dust_motes",
        characterRole: "Traveler",
        characterAction: "holding_prop",
        characterExpression: "relieved",
        prop: "headphones",
        cameraMotion: "pan_left",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
      {
        environment: "mountain_storm",
        lightingMood: "stormy_blue",
        weatherEffect: "snow",
        characterRole: "Traveler",
        characterAction: "walking",
        characterExpression: "focused",
        prop: "backpack",
        cameraMotion: "push_in",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
      {
        environment: "ocean_horizon",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Traveler",
        characterAction: "celebrating",
        characterExpression: "amazed",
        prop: "camera",
        cameraMotion: "crane_up",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
      {
        environment: "forest_trail",
        lightingMood: "golden_hour",
        weatherEffect: "dust_motes",
        characterRole: "Traveler",
        characterAction: "looking_up",
        characterExpression: "relieved",
        prop: "compass",
        cameraMotion: "pan_right",
        jacketColor: "#0284c7",
        hairColor: "#1e293b",
        skinTone: "#f1c27d",
      },
    ];
  } else if (/(survive|survival|struggle|problem|hardship|resilience|human|life|storm|alone|जीवन|मुश्किल)/.test(t)) {
    pool = [
      {
        environment: "mountain_storm",
        lightingMood: "stormy_blue",
        weatherEffect: "rain",
        characterRole: "Survivor",
        characterAction: "walking",
        characterExpression: "determined",
        prop: "lantern",
        cameraMotion: "push_in",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
      {
        environment: "forest_trail",
        lightingMood: "stormy_blue",
        weatherEffect: "embers",
        characterRole: "Survivor",
        characterAction: "thinking",
        characterExpression: "focused",
        prop: "compass",
        cameraMotion: "pan_right",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
      {
        environment: "desert_expedition",
        lightingMood: "golden_hour",
        weatherEffect: "dust_motes",
        characterRole: "Survivor",
        characterAction: "running",
        characterExpression: "determined",
        prop: "backpack",
        cameraMotion: "pan_left",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
      {
        environment: "cozy_workshop",
        lightingMood: "warm_indoor",
        weatherEffect: "embers",
        characterRole: "Survivor",
        characterAction: "holding_prop",
        characterExpression: "relieved",
        prop: "coffee_mug",
        cameraMotion: "push_in",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
      {
        environment: "ocean_horizon",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Survivor",
        characterAction: "looking_up",
        characterExpression: "relieved",
        prop: "lantern",
        cameraMotion: "crane_up",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
      {
        environment: "city_night",
        lightingMood: "neon_night",
        weatherEffect: "stars",
        characterRole: "Survivor",
        characterAction: "celebrating",
        characterExpression: "amazed",
        prop: "none",
        cameraMotion: "pan_right",
        jacketColor: "#b45309",
        hairColor: "#0f172a",
        skinTone: "#d99b66",
      },
    ];
  } else if (/(ai|tech|code|robot|future|space|cyber|software|digital|video|एआई|तकनीक)/.test(t)) {
    pool = [
      {
        environment: "cozy_workshop",
        lightingMood: "warm_indoor",
        weatherEffect: "dust_motes",
        characterRole: "Creator",
        characterAction: "thinking",
        characterExpression: "curious",
        prop: "coffee_mug",
        cameraMotion: "push_in",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
      {
        environment: "tech_lab",
        lightingMood: "cyber_glow",
        weatherEffect: "stars",
        characterRole: "Engineer",
        characterAction: "holding_prop",
        characterExpression: "focused",
        prop: "hologram",
        cameraMotion: "pan_right",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
      {
        environment: "city_night",
        lightingMood: "neon_night",
        weatherEffect: "rain",
        characterRole: "Builder",
        characterAction: "walking",
        characterExpression: "determined",
        prop: "laptop",
        cameraMotion: "pan_left",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
      {
        environment: "airport_terminal",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Creator",
        characterAction: "holding_prop",
        characterExpression: "amazed",
        prop: "smart_gadget",
        cameraMotion: "push_in",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
      {
        environment: "tech_lab",
        lightingMood: "cyber_glow",
        weatherEffect: "stars",
        characterRole: "Creator",
        characterAction: "celebrating",
        characterExpression: "amazed",
        prop: "hologram",
        cameraMotion: "crane_up",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
      {
        environment: "ocean_horizon",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Visionary",
        characterAction: "looking_up",
        characterExpression: "relieved",
        prop: "camera",
        cameraMotion: "pan_right",
        jacketColor: "#4f46e5",
        hairColor: "#111827",
        skinTone: "#e0ac69",
      },
    ];
  } else {
    pool = [
      {
        environment: "forest_trail",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Explorer",
        characterAction: "walking",
        characterExpression: "curious",
        prop: "backpack",
        cameraMotion: "push_in",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
      {
        environment: "city_night",
        lightingMood: "neon_night",
        weatherEffect: "rain",
        characterRole: "Explorer",
        characterAction: "thinking",
        characterExpression: "focused",
        prop: "smart_gadget",
        cameraMotion: "pan_right",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
      {
        environment: "cozy_workshop",
        lightingMood: "warm_indoor",
        weatherEffect: "embers",
        characterRole: "Storyteller",
        characterAction: "holding_prop",
        characterExpression: "amazed",
        prop: "lantern",
        cameraMotion: "pan_left",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
      {
        environment: "mountain_storm",
        lightingMood: "stormy_blue",
        weatherEffect: "snow",
        characterRole: "Explorer",
        characterAction: "walking",
        characterExpression: "determined",
        prop: "compass",
        cameraMotion: "push_in",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
      {
        environment: "ocean_horizon",
        lightingMood: "golden_hour",
        weatherEffect: "sunbeams",
        characterRole: "Explorer",
        characterAction: "celebrating",
        characterExpression: "relieved",
        prop: "compass",
        cameraMotion: "crane_up",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
      {
        environment: "desert_expedition",
        lightingMood: "golden_hour",
        weatherEffect: "dust_motes",
        characterRole: "Explorer",
        characterAction: "looking_up",
        characterExpression: "amazed",
        prop: "camera",
        cameraMotion: "pan_right",
        jacketColor: "#0f766e",
        hairColor: "#1e293b",
        skinTone: "#e0ac69",
      },
    ];
  }

  return Array.from({ length: count }, (_, i) => pool[i % pool.length]);
}

function sanitizeVisuals(
  raw: Partial<StorySceneVisuals> | undefined,
  fallback: StorySceneVisuals
): StorySceneVisuals {
  return {
    environment: VALID_ENVIRONMENTS.includes(raw?.environment as StoryEnvironment)
      ? (raw!.environment as StoryEnvironment)
      : fallback.environment,
    lightingMood: VALID_LIGHTING.includes(raw?.lightingMood as LightingMood)
      ? (raw!.lightingMood as LightingMood)
      : fallback.lightingMood,
    weatherEffect: VALID_WEATHER.includes(raw?.weatherEffect as WeatherEffect)
      ? (raw!.weatherEffect as WeatherEffect)
      : fallback.weatherEffect,
    characterRole: raw?.characterRole || fallback.characterRole,
    characterAction: VALID_ACTIONS.includes(raw?.characterAction as CharacterAction)
      ? (raw!.characterAction as CharacterAction)
      : fallback.characterAction,
    characterExpression: VALID_EXPRESSIONS.includes(
      raw?.characterExpression as CharacterExpression
    )
      ? (raw!.characterExpression as CharacterExpression)
      : fallback.characterExpression,
    prop: VALID_PROPS.includes(raw?.prop as SceneProp)
      ? (raw!.prop as SceneProp)
      : fallback.prop,
    cameraMotion: VALID_CAMERA.includes(raw?.cameraMotion as CameraMotion)
      ? (raw!.cameraMotion as CameraMotion)
      : fallback.cameraMotion,
    jacketColor: raw?.jacketColor || fallback.jacketColor,
    hairColor: raw?.hairColor || fallback.hairColor,
    skinTone: raw?.skinTone || fallback.skinTone,
  };
}

function deriveHashtags(topic: string, language: VideoLanguage): string[] {
  if (language === "hi") {
    return ["#hindi", "#hindishorts", "#storytelling", "#shorts", "#india"];
  }
  const stopWords = new Set([
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "how",
    "why",
    "what",
    "into",
    "your",
    "just",
    "even",
    "after",
    "make",
  ]);
  const tokens = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w))
    .slice(0, 4);

  const tags = tokens.map((t) => `#${t}`);
  for (const base of ["#storytelling", "#shorts", "#creator"]) {
    if (!tags.includes(base) && tags.length < 6) tags.push(base);
  }
  return tags;
}

function sceneCountForDuration(targetDurationSec: number): number {
  if (targetDurationSec <= 18) return 3;
  if (targetDurationSec <= 35) return 4;
  if (targetDurationSec <= 50) return 5;
  return 6;
}

function defaultCharactersForLanguage(language: VideoLanguage): StoryCharacterDef[] {
  if (language === "hi") {
    return [
      {
        id: "char_1",
        name: "मीरा",
        role: "जिज्ञासु खोजी",
        voiceGender: "female",
        voiceStyle: "bright",
        jacketColor: "#e11d48",
        hairColor: "#18181b",
        skinTone: "#d99b66",
        glasses: false,
      },
      {
        id: "char_2",
        name: "आरव",
        role: "समझदार मार्गदर्शक",
        voiceGender: "male",
        voiceStyle: "warm",
        jacketColor: "#0284c7",
        hairColor: "#0f172a",
        skinTone: "#c68642",
        glasses: true,
      },
    ];
  }
  return [
    {
      id: "char_1",
      name: "Maya",
      role: "Curious Explorer",
      voiceGender: "female",
      voiceStyle: "bright",
      jacketColor: "#0284c7",
      hairColor: "#1e1b4b",
      skinTone: "#e8b490",
      glasses: false,
    },
    {
      id: "char_2",
      name: "Leo",
      role: "Sharp Partner",
      voiceGender: "male",
      voiceStyle: "warm",
      jacketColor: "#d97706",
      hairColor: "#292524",
      skinTone: "#c68642",
      glasses: true,
    },
  ];
}

function buildDeterministicScript(
  topic: string,
  targetDurationSec: number,
  language: VideoLanguage,
  contextSummary?: string
): {
  script: VideoScript;
  metadata: VideoMetadata;
} {
  const cleanTopic = topic.trim().replace(/\s+/g, " ");
  const shortTitle =
    cleanTopic.length > 44 ? `${cleanTopic.slice(0, 41).trim()}...` : cleanTopic;
  const count = sceneCountForDuration(targetDurationSec);
  const perSceneDur = Number((targetDurationSec / count).toFixed(2));
  const visualArc = inferStoryArcVisuals(cleanTopic, count);
  const characters = defaultCharactersForLanguage(language);
  const c1 = characters[0];
  const c2 = characters[1];

  const templates: Array<{
    title: string;
    keyPointLabel: string;
    keyPointValue: string;
    turns: Array<{ speaker: StoryCharacterDef; text: string; emotion: CharacterExpression; action: CharacterAction; reaction: DialogueLine["reactionToOther"] }>;
  }> =
    language === "hi"
      ? [
          {
            title: "शुरुआती खोज",
            keyPointLabel: "शुरुआत",
            keyPointValue: "01",
            turns: [
              {
                speaker: c1,
                text: `आरव, क्या तुमने ${cleanTopic} के बारे में सुना है?`,
                emotion: "curious",
                action: "looking_up",
                reaction: "surprised",
              },
              {
                speaker: c2,
                text: `हाँ मीरा, यहीं से हमारी असली कहानी शुरू होती है।`,
                emotion: "determined",
                action: "holding_prop",
                reaction: "nod",
              },
            ],
          },
          {
            title: "असली रहस्य",
            keyPointLabel: "रफ़्तार",
            keyPointValue: "70%",
            turns: [
              {
                speaker: c1,
                text: `देखो! पुराना रास्ता अब काम नहीं कर रहा, हमें तेज़ सोचना होगा।`,
                emotion: "focused",
                action: "thinking",
                reaction: "think",
              },
              {
                speaker: c2,
                text: `बिल्कुल, ध्यान से देखो हर संकेत यहीं इशारा कर रहा है।`,
                emotion: "amazed",
                action: "walking",
                reaction: "nod",
              },
            ],
          },
          {
            title: "बड़ा मोड़",
            keyPointLabel: "बदलाव",
            keyPointValue: "3X",
            turns: [
              {
                speaker: c1,
                text: `मिल गया! एक स्मार्ट बदलाव पूरा खेल पलट सकता है।`,
                emotion: "amazed",
                action: "celebrating",
                reaction: "cheer",
              },
              {
                speaker: c2,
                text: `कमाल कर दिया! अब सारा नज़ारा बिल्कुल साफ दिख रहा है।`,
                emotion: "relieved",
                action: "holding_prop",
                reaction: "cheer",
              },
            ],
          },
        ]
      : [
          {
            title: "The Spark",
            keyPointLabel: "ACT 01",
            keyPointValue: "01",
            turns: [
              {
                speaker: c1,
                text: `Leo, look closer at ${cleanTopic} — something extraordinary is happening right here.`,
                emotion: "curious",
                action: "looking_up",
                reaction: "surprised",
              },
              {
                speaker: c2,
                text: `Wait Maya, look at that glow! That changes everything we thought we knew.`,
                emotion: "amazed",
                action: "holding_prop",
                reaction: "nod",
              },
            ],
          },
          {
            title: "The Obstacle",
            keyPointLabel: "TENSION",
            keyPointValue: "70%",
            turns: [
              {
                speaker: c1,
                text: `${contextSummary ? contextSummary.split(".")[0].trim() : "Every clue points deeper inside"}, but the timing window is closing fast.`,
                emotion: "focused",
                action: "walking",
                reaction: "think",
              },
              {
                speaker: c2,
                text: `Then let's move together right now before we miss our shot.`,
                emotion: "determined",
                action: "running",
                reaction: "nod",
              },
            ],
          },
          {
            title: "The Breakthrough",
            keyPointLabel: "CLIMAX",
            keyPointValue: "100%",
            turns: [
              {
                speaker: c1,
                text: `It worked! Watch how every single piece snaps right into place.`,
                emotion: "amazed",
                action: "celebrating",
                reaction: "cheer",
              },
              {
                speaker: c2,
                text: `Unreal! That is how ${shortTitle} turns from a mystery into magic.`,
                emotion: "relieved",
                action: "celebrating",
                reaction: "cheer",
              },
            ],
          },
        ];

  const cleanAsciiTopic = cleanTopic
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const baseKeywords = cleanAsciiTopic
    .split(" ")
    .filter((w) => w.length > 2)
    .slice(0, 4)
    .join(" ");

  let cursor = 0;
  const scenes: StoryboardScene[] = Array.from({ length: count }, (_, idx) => {
    const spec = templates[idx % templates.length];
    const visuals = visualArc[idx];
    const palette = ENV_PALETTES[visuals.environment];
    const dur =
      idx === count - 1
        ? Number(Math.max(2.5, targetDurationSec - cursor).toFixed(2))
        : perSceneDur;
    const turnDur = Number((dur / spec.turns.length).toFixed(2));
    let turnCursor = cursor;
    const dialogue: DialogueLine[] = spec.turns.map((t) => {
      const startSec = Number(turnCursor.toFixed(2));
      const endSec = Number((turnCursor + turnDur).toFixed(2));
      turnCursor += turnDur;
      return {
        speakerId: t.speaker.id,
        speakerName: t.speaker.name,
        text: t.text,
        emotion: t.emotion,
        action: t.action,
        reactionToOther: t.reaction,
        startSec,
        endSec,
        durationSec: turnDur,
      };
    });

    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: spec.title,
      narration: dialogue.map((d) => d.text).join(" "),
      visualPrompt: `${visuals.environment.replace(/_/g, " ")} scenery backdrop for ${cleanTopic} (${spec.title}), ${visuals.lightingMood.replace(/_/g, " ")} lighting, scenic background stage with no people in foreground`,
      searchKeywords: baseKeywords || visuals.environment.replace(/_/g, " "),
      keyPointLabel: spec.keyPointLabel,
      keyPointValue: spec.keyPointValue,
      accentColor: palette.accent,
      bgGradient: palette.gradient,
      startSec: Number(cursor.toFixed(2)),
      durationSec: dur,
      speakerId: dialogue[0].speakerId,
      speakerName: dialogue[0].speakerName,
      charactersInScene: [c1.id, c2.id],
      dialogue,
      visuals,
    };
    cursor += dur;
    return scene;
  });

  const hashtags = deriveHashtags(cleanTopic, language);
  const hookTitle =
    language === "hi"
      ? `${cleanTopic.split(" ").slice(0, 5).join(" ")}`
      : cleanTopic.split(" ").slice(0, 5).join(" ").toUpperCase();
  const hookSubtitle = language === "hi" ? "दो किरदारों की कहानी" : "TWO-CHARACTER STORY";

  return {
    script: {
      topic: cleanTopic,
      hookTitle,
      hookSubtitle,
      lowerThirdTitle: shortTitle,
      lowerThirdSubtitle:
        language === "hi" ? "हिंदी स्टोरी · Autopremiere" : "Story Mode · Autopremiere",
      narrationFullText: scenes.map((s) => s.narration).join(" "),
      totalDurationSec: Number(targetDurationSec.toFixed(2)),
      characters,
      scenes,
    },
    metadata: {
      title: `${shortTitle} #Shorts`,
      description: `${cleanTopic}\n\n${hashtags.join(" ")}`,
      hashtags,
      tags: hashtags.map((h) => h.replace(/^#/, "")),
      category: "Entertainment",
    },
  };
}

function buildStoryPrompt(
  topic: string,
  targetDurationSec: number,
  language: VideoLanguage,
  contextSummary?: string,
  styleProfile?: StyleProfile | null
): string {
  const count = sceneCountForDuration(targetDurationSec);
  const targetWords = Math.max(24, Math.min(138, Math.round(targetDurationSec * 2.2)));
  const perScene = Number((targetDurationSec / count).toFixed(1));
  const langRule =
    language === "hi"
      ? `- LANGUAGE REQUIREMENT: Write ALL spoken "dialogue[].text", "narration", "characters[].name", "characters[].role", "title", "hookTitle", "hookSubtitle", "lowerThirdTitle", "lowerThirdSubtitle", and "metadata" fields in natural conversational HINDI (Devanagari script हिंदी). Keep JSON keys, "visualPrompt", and "visuals" enum values in English.`
      : `- LANGUAGE REQUIREMENT: Write in vivid conversational English dialogue.`;
  const styleRule = styleProfile
    ? `- VISUAL ANIMATION STYLE: "${styleProfile.name}" (${styleProfile.styleKind}) — ${styleProfile.promptDirective}`
    : "";

  return `You are an award-winning animated series director and scriptwriter.
Create an engaging ${count}-scene animated character story about: "${topic}".
${contextSummary ? `Context: ${contextSummary}` : ""}
${styleRule}

CAST & CHARACTER-BY-CHARACTER DIALOGUE RULES:
- Define 2 recurring characters in "characters" ("char_1" with voiceGender "female", and "char_2" with voiceGender "male") with names, roles, distinct outfit colors, hair/skin hex colors.
- Write interactive back-and-forth story dialogue! In every scene, "char_1" speaks and "char_2" replies (1–2 crisp lines per scene inside "dialogue"), moving the story plot forward dynamically so visuals and character emotions react as the story progresses.
- Total spoken dialogue across ALL scenes MUST stay concise (~${targetWords} words total) so multi-voice audio finishes within ${targetDurationSec} seconds (strictly <= 60s).
${langRule}
- IMPORTANT FOR BACKGROUND GENERATION: "visualPrompt" must describe ONLY the background setting/environment matching the scene AND animation style with NO people or characters in the foreground ("empty scenic backdrop stage, no characters, no people, no text, no frame") because our animated characters composite onto that backdrop and act out the dialogue!
- Pick exact visual enums reacting to each scene:
  * environment: "airport_terminal" | "city_night" | "mountain_storm" | "ocean_horizon" | "cozy_workshop" | "tech_lab" | "desert_expedition" | "forest_trail"
  * lightingMood: "golden_hour" | "neon_night" | "stormy_blue" | "warm_indoor" | "cyber_glow"
  * weatherEffect: "rain" | "snow" | "embers" | "dust_motes" | "stars" | "sunbeams" | "none"
  * characterAction / dialogue[].action: "walking" | "running" | "holding_prop" | "thinking" | "celebrating" | "looking_up"
  * characterExpression / dialogue[].emotion: "curious" | "determined" | "amazed" | "relieved" | "focused"
  * prop: "suitcase" | "smart_gadget" | "headphones" | "compass" | "lantern" | "backpack" | "laptop" | "hologram" | "camera" | "coffee_mug" | "none"
  * cameraMotion: "push_in" | "pan_left" | "pan_right" | "crane_up"

Return STRICT JSON matching:
{
  "hookTitle": "3-6 word hook title",
  "hookSubtitle": "2-4 word subtitle",
  "lowerThirdTitle": "short story title",
  "lowerThirdSubtitle": "Animated Dialogue Story",
  "characters": [
    {
      "id": "char_1",
      "name": "Maya",
      "role": "Curious Explorer",
      "voiceGender": "female",
      "voiceStyle": "bright",
      "jacketColor": "#0284c7",
      "hairColor": "#1e1b4b",
      "skinTone": "#e8b490",
      "glasses": false
    },
    {
      "id": "char_2",
      "name": "Leo",
      "role": "Clever Partner",
      "voiceGender": "male",
      "voiceStyle": "warm",
      "jacketColor": "#d97706",
      "hairColor": "#292524",
      "skinTone": "#c68642",
      "glasses": true
    }
  ],
  "scenes": [
    {
      "title": "Scene name",
      "charactersInScene": ["char_1", "char_2"],
      "dialogue": [
        {
          "speakerId": "char_1",
          "speakerName": "Maya",
          "text": "Wait, look what happens right when the clouds part!",
          "emotion": "curious",
          "action": "looking_up",
          "reactionToOther": "surprised"
        },
        {
          "speakerId": "char_2",
          "speakerName": "Leo",
          "text": "Whoa, hold on—let me scan that ridge right now!",
          "emotion": "amazed",
          "action": "holding_prop",
          "reactionToOther": "nod"
        }
      ],
      "visualPrompt": "Full-bleed empty scenic environment backdrop matching this exact story moment with zero people in foreground, no borders, no text",
      "searchKeywords": "2-4 English backdrop keywords",
      "keyPointLabel": "1-2 word beat label",
      "keyPointValue": "short punchy value",
      "durationSec": ${perScene},
      "visuals": {
        "environment": "mountain_storm",
        "lightingMood": "stormy_blue",
        "weatherEffect": "snow",
        "characterRole": "Maya",
        "characterAction": "looking_up",
        "characterExpression": "curious",
        "prop": "lantern",
        "cameraMotion": "push_in",
        "jacketColor": "#0284c7",
        "hairColor": "#1e1b4b",
        "skinTone": "#e8b490"
      }
    }
  ],
  "metadata": {
    "title": "Catchy video title under 75 chars",
    "description": "2 concise story sentences + CTA",
    "hashtags": ["#story", "#animation", "#shorts"]
  }
}`;
}

function hydrateParsedPayload(
  topic: string,
  targetDurationSec: number,
  language: VideoLanguage,
  parsed: {
    hookTitle?: string;
    hookSubtitle?: string;
    lowerThirdTitle?: string;
    lowerThirdSubtitle?: string;
    characters?: Array<Partial<StoryCharacterDef>>;
    scenes?: Array<{
      title?: string;
      narration?: string;
      charactersInScene?: string[];
      dialogue?: Array<{
        speakerId?: string;
        speakerName?: string;
        text?: string;
        emotion?: CharacterExpression;
        action?: CharacterAction;
        reactionToOther?: DialogueLine["reactionToOther"];
      }>;
      visualPrompt?: string;
      searchKeywords?: string;
      keyPointLabel?: string;
      keyPointValue?: string;
      durationSec?: number;
      visuals?: Partial<StorySceneVisuals>;
    }>;
    metadata?: {
      title?: string;
      description?: string;
      hashtags?: string[];
    };
  }
): { script: VideoScript; metadata: VideoMetadata } | null {
  if (!parsed.scenes || parsed.scenes.length === 0) return null;
  const limitedScenes = parsed.scenes.slice(0, 6);
  const fallbackArc = inferStoryArcVisuals(topic, limitedScenes.length);
  const defaults = defaultCharactersForLanguage(language);

  const rawChars = Array.isArray(parsed.characters) ? parsed.characters : [];
  const characters: StoryCharacterDef[] = [0, 1].map((idx) => {
    const raw = rawChars[idx];
    const d = defaults[idx];
    return {
      id: idx === 0 ? "char_1" : "char_2",
      name: (raw?.name || d.name).trim(),
      role: (raw?.role || d.role).trim(),
      voiceGender:
        raw?.voiceGender === "female" ||
        raw?.voiceGender === "male" ||
        raw?.voiceGender === "neutral"
          ? raw.voiceGender
          : d.voiceGender,
      voiceStyle:
        raw?.voiceStyle === "warm" ||
        raw?.voiceStyle === "energetic" ||
        raw?.voiceStyle === "deep" ||
        raw?.voiceStyle === "bright"
          ? raw.voiceStyle
          : d.voiceStyle,
      jacketColor: raw?.jacketColor || d.jacketColor,
      hairColor: raw?.hairColor || d.hairColor,
      skinTone: raw?.skinTone || d.skinTone,
      glasses: typeof raw?.glasses === "boolean" ? raw.glasses : d.glasses,
    };
  });

  const rawTotal =
    limitedScenes.reduce((acc, s) => acc + Math.max(2, Number(s.durationSec) || 5), 0) ||
    targetDurationSec;
  const scale = targetDurationSec / rawTotal;

  let cursor = 0;
  const scenes: StoryboardScene[] = limitedScenes.map((s, idx) => {
    const dur =
      idx === limitedScenes.length - 1
        ? Number(Math.max(2.0, targetDurationSec - cursor).toFixed(2))
        : Number(Math.max(2.0, (Number(s.durationSec) || 5) * scale).toFixed(2));
    const visuals = sanitizeVisuals(s.visuals, fallbackArc[idx]);
    const palette = ENV_PALETTES[visuals.environment];

    const rawDialogue = (Array.isArray(s.dialogue) ? s.dialogue : []).filter(
      (d) => d && typeof d.text === "string" && d.text.trim().length > 0
    );

    let dialogue: DialogueLine[];
    if (rawDialogue.length > 0) {
      const totalChars =
        rawDialogue.reduce((acc, d) => acc + Math.max(8, (d.text || "").length), 0) || 1;
      let tc = cursor;
      dialogue = rawDialogue.map((d, dIdx) => {
        const mappedChar =
          characters.find(
            (c) =>
              c.id === d.speakerId ||
              c.name.toLowerCase() === (d.speakerName || "").toLowerCase()
          ) ?? characters[(idx + dIdx) % characters.length];
        const lDur =
          dIdx === rawDialogue.length - 1
            ? Math.max(0.8, Number((cursor + dur - tc).toFixed(2)))
            : Math.max(
                0.8,
                Number(((dur * Math.max(8, (d.text || "").length)) / totalChars).toFixed(2))
              );
        const startSec = Number(tc.toFixed(2));
        const endSec = Number((tc + lDur).toFixed(2));
        tc += lDur;
        return {
          speakerId: mappedChar.id,
          speakerName: mappedChar.name,
          text: (d.text || "").trim(),
          emotion: VALID_EXPRESSIONS.includes(d.emotion as CharacterExpression)
            ? (d.emotion as CharacterExpression)
            : visuals.characterExpression,
          action: VALID_ACTIONS.includes(d.action as CharacterAction)
            ? (d.action as CharacterAction)
            : visuals.characterAction,
          reactionToOther: d.reactionToOther || (dIdx % 2 === 0 ? "surprised" : "nod"),
          startSec,
          endSec,
          durationSec: lDur,
        };
      });
    } else {
      const speaker = characters[idx % characters.length];
      dialogue = [
        {
          speakerId: speaker.id,
          speakerName: speaker.name,
          text: (s.narration || topic).trim(),
          emotion: visuals.characterExpression,
          action: visuals.characterAction,
          reactionToOther: "nod",
          startSec: Number(cursor.toFixed(2)),
          endSec: Number((cursor + dur).toFixed(2)),
          durationSec: dur,
        },
      ];
    }

    const charsInScene = Array.from(
      new Set([
        ...(Array.isArray(s.charactersInScene) ? s.charactersInScene : []),
        ...dialogue.map((d) => d.speakerId),
      ])
    ).filter((id) => characters.some((c) => c.id === id));

    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: s.title || `Scene ${idx + 1}`,
      narration: dialogue.map((d) => d.text).join(" "),
      visualPrompt: s.visualPrompt || topic,
      searchKeywords: s.searchKeywords,
      keyPointLabel:
        s.keyPointLabel || (language === "hi" ? `चरण 0${idx + 1}` : `BEAT 0${idx + 1}`),
      keyPointValue:
        s.keyPointValue || `${Math.round(((idx + 1) / limitedScenes.length) * 100)}%`,
      accentColor: palette.accent,
      bgGradient: palette.gradient,
      startSec: Number(cursor.toFixed(2)),
      durationSec: dur,
      speakerId: dialogue[0].speakerId,
      speakerName: dialogue[0].speakerName,
      charactersInScene: charsInScene.length > 0 ? charsInScene : [characters[0].id, characters[1].id],
      dialogue,
      visuals,
    };
    cursor += dur;
    return scene;
  });

  const hashtags =
    parsed.metadata?.hashtags && parsed.metadata.hashtags.length > 0
      ? parsed.metadata.hashtags
      : deriveHashtags(topic, language);

  return {
    script: {
      topic,
      hookTitle: parsed.hookTitle || topic.slice(0, 32),
      hookSubtitle:
        parsed.hookSubtitle || (language === "hi" ? "दो किरदारों की कहानी" : "CHARACTER DIALOGUE"),
      lowerThirdTitle: parsed.lowerThirdTitle || topic.slice(0, 42),
      lowerThirdSubtitle:
        parsed.lowerThirdSubtitle ||
        (language === "hi" ? "हिंदी स्टोरी · Autopremiere" : "Autopremiere Story"),
      narrationFullText: scenes.map((s) => s.narration).join(" "),
      totalDurationSec: Number(targetDurationSec.toFixed(2)),
      characters,
      scenes,
    },
    metadata: {
      title: parsed.metadata?.title || `${topic.slice(0, 65)} #Shorts`,
      description: `${parsed.metadata?.description || topic}\n\n${hashtags.join(" ")}`,
      hashtags,
      tags: hashtags.map((h) => h.replace(/^#/, "")),
      category: "Entertainment",
    },
  };
}

async function generateWithGemini(
  topic: string,
  targetDurationSec: number,
  language: VideoLanguage,
  contextSummary: string | undefined,
  styleProfile: StyleProfile | null | undefined,
  warnings: string[]
): Promise<{ script: VideoScript; metadata: VideoMetadata } | null> {
  const apiKey = getEnvValue("GEMINI_API_KEY");
  if (!apiKey) return null;

  const models = [
    "gemini-3-flash-preview",
    "gemini-flash-latest",
    "gemini-3.1-flash-lite-preview",
  ];
  const prompt = buildStoryPrompt(
    topic,
    targetDurationSec,
    language,
    contextSummary,
    styleProfile
  );

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (!res.ok) {
        const errText = (await res.text()).slice(0, 140);
        warnings.push(`Gemini (${model}) HTTP ${res.status}: ${errText}`);
        continue;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      const hydrated = hydrateParsedPayload(
        topic,
        targetDurationSec,
        language,
        parsed
      );
      if (hydrated) return hydrated;
    } catch (err) {
      warnings.push(
        `Gemini (${model}) error: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }
  return null;
}

async function generateWithOpenAI(
  topic: string,
  targetDurationSec: number,
  language: VideoLanguage,
  contextSummary: string | undefined,
  styleProfile: StyleProfile | null | undefined,
  warnings: string[]
): Promise<{ script: VideoScript; metadata: VideoMetadata } | null> {
  const apiKey = getEnvValue("OPENAI_API_KEY");
  if (!apiKey) return null;

  const model = getEnvValue("OPENAI_MODEL", "gpt-4o-mini");
  const prompt = buildStoryPrompt(
    topic,
    targetDurationSec,
    language,
    contextSummary,
    styleProfile
  );

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
        temperature: 0.75,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errTxt = (await res.text()).slice(0, 140);
      warnings.push(`OpenAI (${model}) HTTP ${res.status}: ${errTxt}`);
      return null;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return null;
    return hydrateParsedPayload(
      topic,
      targetDurationSec,
      language,
      JSON.parse(raw)
    );
  } catch (err) {
    warnings.push(
      `OpenAI error: ${err instanceof Error ? err.message : "unknown"}`
    );
    return null;
  }
}

export async function generateScriptAndMetadata(
  topic: string,
  options?: {
    targetDurationSec?: number;
    language?: VideoLanguage;
    contextSummary?: string;
    styleProfile?: StyleProfile | null;
  }
): Promise<{
  script: VideoScript;
  metadata: VideoMetadata;
  provider: "gemini" | "openai" | "local-synthesizer";
  warnings: string[];
}> {
  const targetDurationSec = Math.min(
    60,
    Math.max(10, Math.round(options?.targetDurationSec ?? 30))
  );
  const language: VideoLanguage = options?.language === "hi" ? "hi" : "en";
  const warnings: string[] = [];

  const geminiResult = await generateWithGemini(
    topic,
    targetDurationSec,
    language,
    options?.contextSummary,
    options?.styleProfile,
    warnings
  );
  if (geminiResult) {
    return { ...geminiResult, provider: "gemini", warnings };
  }

  const openAiResult = await generateWithOpenAI(
    topic,
    targetDurationSec,
    language,
    options?.contextSummary,
    options?.styleProfile,
    warnings
  );
  if (openAiResult) {
    return { ...openAiResult, provider: "openai", warnings };
  }

  const fallback = buildDeterministicScript(
    topic,
    targetDurationSec,
    language,
    options?.contextSummary
  );
  return { ...fallback, provider: "local-synthesizer", warnings };
}
