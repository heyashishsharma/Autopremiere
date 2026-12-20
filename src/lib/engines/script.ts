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

function inferStoryArcVisuals(topic: string): StorySceneVisuals[] {
  const t = topic.toLowerCase();

  if (/(travel|trip|flight|airport|holiday|vacation|hotel|luggage|gadget)/.test(t)) {
    return [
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
    ];
  }

  if (/(survive|survival|struggle|problem|hardship|resilience|human|life|storm|alone)/.test(t)) {
    return [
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
    ];
  }

  if (/(ai|tech|code|robot|future|space|cyber|software|digital|video)/.test(t)) {
    return [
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
    ];
  }

  return [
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
  ];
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

function deriveHashtags(topic: string): string[] {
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

function buildDeterministicScript(topic: string, contextSummary?: string): {
  script: VideoScript;
  metadata: VideoMetadata;
} {
  const cleanTopic = topic.trim().replace(/\s+/g, " ");
  const shortTitle =
    cleanTopic.length > 44 ? `${cleanTopic.slice(0, 41).trim()}...` : cleanTopic;

  const hookWords = cleanTopic.split(" ").slice(0, 5).join(" ");
  const hookTitle = hookWords.toUpperCase();
  const hookSubtitle = "A SHORT VISUAL STORY";

  const visualArc = inferStoryArcVisuals(cleanTopic);
  const summarySnippet = contextSummary
    ? contextSummary.split(".")[0].trim()
    : `every obstacle along the way forces you to adapt faster than before`;

  const sceneSpecs = [
    {
      title: "The Opening Moment",
      narration: `Imagine stepping right into ${cleanTopic}. Everything starts in a single quiet moment before the storm hits.`,
      visualPrompt: `Character stepping into ${visualArc[0].environment} holding ${visualArc[0].prop}`,
      durationSec: 4.5,
    },
    {
      title: "The Turning Point",
      narration: `Most people stall right here, because ${summarySnippet}.`,
      visualPrompt: `Character navigating ${visualArc[1].environment} with ${visualArc[1].prop}`,
      durationSec: 4.5,
    },
    {
      title: "The Breakthrough",
      narration: `Yet when you keep moving with the right tools in hand, even heavy pressure turns into calm clarity.`,
      visualPrompt: `Character adapting inside ${visualArc[2].environment}`,
      durationSec: 4.5,
    },
    {
      title: "The Horizon",
      narration: `That is how ${shortTitle} stops feeling overwhelming and turns into an unforgettable journey.`,
      visualPrompt: `Character celebrating at ${visualArc[3].environment}`,
      durationSec: 4.5,
    },
  ];

  let cursor = 0;
  const scenes: StoryboardScene[] = sceneSpecs.map((spec, idx) => {
    const visuals = visualArc[idx % visualArc.length];
    const palette = ENV_PALETTES[visuals.environment];
    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: spec.title,
      narration: spec.narration,
      visualPrompt: spec.visualPrompt,
      accentColor: palette.accent,
      bgGradient: palette.gradient,
      startSec: Number(cursor.toFixed(2)),
      durationSec: spec.durationSec,
      visuals,
    };
    cursor += spec.durationSec;
    return scene;
  });

  const hashtags = deriveHashtags(cleanTopic);

  return {
    script: {
      topic: cleanTopic,
      hookTitle,
      hookSubtitle,
      lowerThirdTitle: shortTitle,
      lowerThirdSubtitle: "Story Mode · Autopremiere",
      narrationFullText: scenes.map((s) => s.narration).join(" "),
      totalDurationSec: Number(cursor.toFixed(2)),
      scenes,
    },
    metadata: {
      title: `${shortTitle} #Shorts`,
      description: `${cleanTopic}\n\n${summarySnippet}.\n\n${hashtags.join(" ")}`,
      hashtags,
      tags: hashtags.map((h) => h.replace(/^#/, "")),
      category: "Entertainment",
    },
  };
}

function buildStoryPrompt(topic: string, contextSummary?: string): string {
  return `You are an award-winning short-form visual storyteller and animation director.
Write a vivid, emotionally engaging 4-scene storytelling narration about: "${topic}".
${contextSummary ? `Context: ${contextSummary}` : ""}

IMPORTANT:
- Write natural spoken storytelling (NOT corporate bullet points or presentation slides!).
- Give each scene a distinct surrounding environment, weather/lighting, character action, expression, and physical prop that visually tells the story of the topic.
- Pick from these exact enums:
  * environment: "airport_terminal" | "city_night" | "mountain_storm" | "ocean_horizon" | "cozy_workshop" | "tech_lab" | "desert_expedition" | "forest_trail"
  * lightingMood: "golden_hour" | "neon_night" | "stormy_blue" | "warm_indoor" | "cyber_glow"
  * weatherEffect: "rain" | "snow" | "embers" | "dust_motes" | "stars" | "sunbeams" | "none"
  * characterAction: "walking" | "running" | "holding_prop" | "thinking" | "celebrating" | "looking_up"
  * characterExpression: "curious" | "determined" | "amazed" | "relieved" | "focused"
  * prop: "suitcase" | "smart_gadget" | "headphones" | "compass" | "lantern" | "backpack" | "laptop" | "hologram" | "camera" | "coffee_mug" | "none"
  * cameraMotion: "push_in" | "pan_left" | "pan_right" | "crane_up"

Return STRICT JSON matching:
{
  "hookTitle": "3-6 WORD CINEMATIC HOOK",
  "hookSubtitle": "SHORT 2-4 WORD MOOD TAG",
  "lowerThirdTitle": "short story title",
  "lowerThirdSubtitle": "Story Mode",
  "scenes": [
    {
      "title": "Scene name",
      "narration": "1-2 vivid spoken storytelling sentences (12-20 words)",
      "visualPrompt": "Cinematic description of character + surrounding environment + action",
      "durationSec": 4.5,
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
  parsed: {
    hookTitle?: string;
    hookSubtitle?: string;
    lowerThirdTitle?: string;
    lowerThirdSubtitle?: string;
    scenes?: Array<{
      title?: string;
      narration?: string;
      visualPrompt?: string;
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
  const fallbackArc = inferStoryArcVisuals(topic);

  let cursor = 0;
  const scenes: StoryboardScene[] = parsed.scenes.slice(0, 6).map((s, idx) => {
    const dur = Math.max(3.0, Math.min(8.5, Number(s.durationSec) || 4.5));
    const visuals = sanitizeVisuals(
      s.visuals,
      fallbackArc[idx % fallbackArc.length]
    );
    const palette = ENV_PALETTES[visuals.environment];
    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      index: idx,
      title: s.title || `Scene ${idx + 1}`,
      narration: s.narration || topic,
      visualPrompt: s.visualPrompt || topic,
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
      : deriveHashtags(topic);

  return {
    script: {
      topic,
      hookTitle: parsed.hookTitle || topic.slice(0, 32).toUpperCase(),
      hookSubtitle: parsed.hookSubtitle || "VISUAL STORY",
      lowerThirdTitle: parsed.lowerThirdTitle || topic.slice(0, 42),
      lowerThirdSubtitle: parsed.lowerThirdSubtitle || "Autopremiere Story",
      narrationFullText: scenes.map((s) => s.narration).join(" "),
      totalDurationSec: Number(cursor.toFixed(2)),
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
  contextSummary: string | undefined,
  warnings: string[]
): Promise<{ script: VideoScript; metadata: VideoMetadata } | null> {
  const apiKey = getEnvValue("GEMINI_API_KEY");
  if (!apiKey) return null;

  const models = [
    "gemini-3-flash-preview",
    "gemini-flash-latest",
    "gemini-3.1-flash-lite-preview",
  ];
  const prompt = buildStoryPrompt(topic, contextSummary);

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
          signal: AbortSignal.timeout(20000),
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
      const hydrated = hydrateParsedPayload(topic, parsed);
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
  contextSummary: string | undefined,
  warnings: string[]
): Promise<{ script: VideoScript; metadata: VideoMetadata } | null> {
  const apiKey = getEnvValue("OPENAI_API_KEY");
  if (!apiKey) return null;

  const model = getEnvValue("OPENAI_MODEL", "gpt-4o-mini");
  const prompt = buildStoryPrompt(topic, contextSummary);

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
    return hydrateParsedPayload(topic, JSON.parse(raw));
  } catch (err) {
    warnings.push(
      `OpenAI error: ${err instanceof Error ? err.message : "unknown"}`
    );
    return null;
  }
}

export async function generateScriptAndMetadata(
  topic: string,
  contextSummary?: string
): Promise<{
  script: VideoScript;
  metadata: VideoMetadata;
  provider: "gemini" | "openai" | "local-synthesizer";
  warnings: string[];
}> {
  const warnings: string[] = [];

  const geminiResult = await generateWithGemini(topic, contextSummary, warnings);
  if (geminiResult) {
    return { ...geminiResult, provider: "gemini", warnings };
  }

  const openAiResult = await generateWithOpenAI(topic, contextSummary, warnings);
  if (openAiResult) {
    return { ...openAiResult, provider: "openai", warnings };
  }

  const fallback = buildDeterministicScript(topic, contextSummary);
  return { ...fallback, provider: "local-synthesizer", warnings };
}
