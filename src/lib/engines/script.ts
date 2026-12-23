import { getEnvValue } from "../env";
import type {
  CameraMotion,
  CharacterAction,
  CharacterExpression,
  LightingMood,
  SceneProp,
  StoryboardScene,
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

  const templates =
    language === "hi"
      ? [
          {
            title: "शुरुआती पल",
            keyPointLabel: "शुरुआत",
            keyPointValue: "01",
            narration: `ज़रा सोचिए, जब बात आती है ${cleanTopic} की, तो हर शुरुआत एक शांत लेकिन बड़े बदलाव से होती है।`,
          },
          {
            title: "असली चुनौती",
            keyPointLabel: "चुनौती",
            keyPointValue: "70%",
            narration: `अक्सर हम यहीं रुक जाते हैं, क्योंकि पुराने तरीके आज की तेज़ रफ़्तार और मुश्किलों का सामना नहीं कर पाते।`,
          },
          {
            title: "नया मोड़",
            keyPointLabel: "बदलाव",
            keyPointValue: "3X",
            narration: `लेकिन सही समझ और स्मार्ट टूल्स के साथ, वही मुश्किल रास्ता एक आसान और रोमांचक सफर में बदल जाता है।`,
          },
          {
            title: "गहरा असर",
            keyPointLabel: "रफ़्तार",
            keyPointValue: "+85%",
            narration: `हर छोटे कदम के साथ भरोसा बढ़ता है, और जो काम पहले असंभव लगता था वह अब आंखों के सामने पूरा होने लगता है।`,
          },
          {
            title: "सफलता की दिशा",
            keyPointLabel: "नतीजा",
            keyPointValue: "100%",
            narration: `जब तकनीक और इंसान की सोच एक साथ चलते हैं, तो हर मंज़िल पहले से कहीं ज़्यादा करीब आ जाती है।`,
          },
          {
            title: "नई शुरुआत",
            keyPointLabel: "अगला कदम",
            keyPointValue: "NOW",
            narration: `तो आज ही इस बदलाव को अपनाइए और अपनी कहानी को एक नया मुकाम दीजिए।`,
          },
        ]
      : [
          {
            title: "The Opening Moment",
            keyPointLabel: "PHASE",
            keyPointValue: "01",
            narration: `Imagine stepping right into ${cleanTopic}. Everything begins in one quiet moment before momentum takes over.`,
          },
          {
            title: "The Hidden Friction",
            keyPointLabel: "BOTTLENECK",
            keyPointValue: "70%",
            narration: `Most people stall right here, because ${
              contextSummary
                ? contextSummary.split(".")[0].trim()
                : "old habits crack under pressure when stakes rise"
            }.`,
          },
          {
            title: "The Turning Point",
            keyPointLabel: "MOMENTUM",
            keyPointValue: "3X FASTER",
            narration: `Then one smart shift changes the entire pace, turning chaotic obstacles into calm, deliberate progress.`,
          },
          {
            title: "Building Momentum",
            keyPointLabel: "CLARITY",
            keyPointValue: "+85%",
            narration: `With each step forward, clarity compounds and every detail locks together cleanly without wasted motion.`,
          },
          {
            title: "The Breakthrough",
            keyPointLabel: "CONTROL",
            keyPointValue: "100%",
            narration: `What once felt exhausting now flows effortlessly, giving you back control over both time and craft.`,
          },
          {
            title: "The Horizon",
            keyPointLabel: "NEXT MOVE",
            keyPointValue: "2026",
            narration: `That is how ${shortTitle} turns from an intimidating challenge into an unforgettable journey.`,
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
  const topicKeywordPool = [
    baseKeywords || "storytelling sunrise",
    `${baseKeywords || "city life"} challenge`,
    `${baseKeywords || "creative work"} breakthrough`,
    `${baseKeywords || "modern world"} progress`,
    `${baseKeywords || "future vision"} success`,
    `${baseKeywords || "horizon"} journey`,
  ];

  let cursor = 0;
  const scenes: StoryboardScene[] = Array.from({ length: count }, (_, idx) => {
    const spec = templates[idx % templates.length];
    const visuals = visualArc[idx];
    const palette = ENV_PALETTES[visuals.environment];
    const dur =
      idx === count - 1
        ? Number(Math.max(2.5, targetDurationSec - cursor).toFixed(2))
        : perSceneDur;
    const kw = topicKeywordPool[idx % topicKeywordPool.length];
    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: spec.title,
      narration: spec.narration,
      visualPrompt: `${spec.title} illustrating ${cleanTopic} (${visuals.environment.replace(/_/g, " ")}, ${visuals.characterAction}, ${visuals.lightingMood.replace(/_/g, " ")})`,
      searchKeywords: kw,
      keyPointLabel: spec.keyPointLabel,
      keyPointValue: spec.keyPointValue,
      accentColor: palette.accent,
      bgGradient: palette.gradient,
      startSec: Number(cursor.toFixed(2)),
      durationSec: dur,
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
  const hookSubtitle = language === "hi" ? "एक खास कहानी" : "A SHORT VISUAL STORY";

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
      ? `- LANGUAGE REQUIREMENT: Write ALL spoken "narration", "title", "hookTitle", "hookSubtitle", "lowerThirdTitle", "lowerThirdSubtitle", and "metadata" fields in natural, engaging HINDI using Devanagari script (हिंदी). Keep JSON keys, "visualPrompt", and "visuals" enum values in English.`
      : `- LANGUAGE REQUIREMENT: Write in natural conversational English.`;
  const styleRule = styleProfile
    ? `- VISUAL ANIMATION STYLE: "${styleProfile.name}" — ${styleProfile.promptDirective}`
    : "";

  return `You are an award-winning short-form visual storyteller and animation director.
Write a vivid, emotionally engaging ${count}-scene storytelling script about: "${topic}".
${contextSummary ? `Context: ${contextSummary}` : ""}
${styleRule}

STRICT TIMING & LANGUAGE REQUIREMENTS:
- Total video length MUST fit within ${targetDurationSec} seconds (NEVER more than 60 seconds).
- Output exactly ${count} scenes, about ${perScene}s each, totaling ${targetDurationSec}s.
- Total spoken narration across all scenes MUST be around ${targetWords} words so the voiceover finishes cleanly inside ${targetDurationSec} seconds.
${langRule}
- Write natural spoken storytelling (NOT corporate bullet points or slides).
- Assign each scene a distinct surrounding environment, weather/lighting, character action, expression, and physical prop from these exact enums:
  * environment: "airport_terminal" | "city_night" | "mountain_storm" | "ocean_horizon" | "cozy_workshop" | "tech_lab" | "desert_expedition" | "forest_trail"
  * lightingMood: "golden_hour" | "neon_night" | "stormy_blue" | "warm_indoor" | "cyber_glow"
  * weatherEffect: "rain" | "snow" | "embers" | "dust_motes" | "stars" | "sunbeams" | "none"
  * characterAction: "walking" | "running" | "holding_prop" | "thinking" | "celebrating" | "looking_up"
  * characterExpression: "curious" | "determined" | "amazed" | "relieved" | "focused"
  * prop: "suitcase" | "smart_gadget" | "headphones" | "compass" | "lantern" | "backpack" | "laptop" | "hologram" | "camera" | "coffee_mug" | "none"
  * cameraMotion: "push_in" | "pan_left" | "pan_right" | "crane_up"

Return STRICT JSON matching:
{
  "hookTitle": "3-6 word hook title",
  "hookSubtitle": "2-4 word subtitle",
  "lowerThirdTitle": "short story title",
  "lowerThirdSubtitle": "Story Mode",
  "scenes": [
    {
      "title": "Scene name",
      "narration": "Vivid spoken storytelling sentences",
      "visualPrompt": "Full-bleed visual description specific to this exact story scene (no picture frames, no borders, no text overlays)",
      "searchKeywords": "2-4 vivid English keywords for searching real internet footage/images matching this scene (e.g. 'shepherd mountains flock', 'rainy night storm')",
      "keyPointLabel": "1-2 word stat/beat label (e.g. MOMENTUM, SPEED, STEP 01)",
      "keyPointValue": "Short punchy callout value (e.g. 3X FASTER, +80%, ZERO STRESS)",
      "durationSec": ${perScene},
      "visuals": {
        "environment": "airport_terminal",
        "lightingMood": "golden_hour",
        "weatherEffect": "sunbeams",
        "characterRole": "Traveler",
        "characterAction": "walking",
        "characterExpression": "determined",
        "prop": "suitcase",
        "cameraMotion": "push_in",
        "jacketColor": "#0284c7",
        "hairColor": "#1e293b",
        "skinTone": "#f1c27d"
      }
    }
  ],
  "metadata": {
    "title": "Catchy video title under 75 chars",
    "description": "2 concise narrative sentences + CTA",
    "hashtags": ["#story", "#shorts", "#tag"]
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
    scenes?: Array<{
      title?: string;
      narration?: string;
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
    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: s.title || `Scene ${idx + 1}`,
      narration: s.narration || topic,
      visualPrompt: s.visualPrompt || topic,
      searchKeywords: s.searchKeywords,
      keyPointLabel: s.keyPointLabel || (language === "hi" ? `चरण 0${idx + 1}` : `BEAT 0${idx + 1}`),
      keyPointValue: s.keyPointValue || `${Math.round(((idx + 1) / limitedScenes.length) * 100)}%`,
      accentColor: palette.accent,
      bgGradient: palette.gradient,
      startSec: Number(cursor.toFixed(2)),
      durationSec: dur,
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
        parsed.hookSubtitle || (language === "hi" ? "विज़ुअल स्टोरी" : "VISUAL STORY"),
      lowerThirdTitle: parsed.lowerThirdTitle || topic.slice(0, 42),
      lowerThirdSubtitle:
        parsed.lowerThirdSubtitle ||
        (language === "hi" ? "हिंदी स्टोरी · Autopremiere" : "Autopremiere Story"),
      narrationFullText: scenes.map((s) => s.narration).join(" "),
      totalDurationSec: Number(targetDurationSec.toFixed(2)),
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
