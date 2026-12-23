import fs from "node:fs";
import path from "node:path";
import type { EnvConfigEntry } from "./types";

const ENV_LOCAL_PATH = path.join(process.cwd(), ".env.local");

export interface EnvSchemaItem {
  key: string;
  label: string;
  category: "ai" | "media" | "publishing" | "runtime";
  secret: boolean;
  defaultValue: string;
  description: string;
}

export const ENV_SCHEMA: EnvSchemaItem[] = [
  {
    key: "OPENAI_API_KEY",
    label: "OpenAI API Key",
    category: "ai",
    secret: true,
    defaultValue: "",
    description: "Script, storyboard, hook & metadata generation + OpenAI TTS fallback",
  },
  {
    key: "OPENAI_MODEL",
    label: "OpenAI Model",
    category: "ai",
    secret: false,
    defaultValue: "gpt-4o-mini",
    description: "Model ID used for script & metadata orchestration",
  },
  {
    key: "GEMINI_API_KEY",
    label: "Google Gemini API Key",
    category: "ai",
    secret: true,
    defaultValue: "",
    description: "Optional Gemini LLM orchestration for scripts & SEO metadata",
  },
  {
    key: "ANTHROPIC_API_KEY",
    label: "Anthropic API Key",
    category: "ai",
    secret: true,
    defaultValue: "",
    description: "Optional Claude orchestration for script writing",
  },
  {
    key: "ELEVENLABS_API_KEY",
    label: "ElevenLabs API Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "AI voiceover synthesis + ElevenLabs Scribe word-level transcription",
  },
  {
    key: "ELEVENLABS_VOICE_ID",
    label: "ElevenLabs Voice ID",
    category: "media",
    secret: false,
    defaultValue: "JBFqnCBsd6RMkjVDRZzb",
    description: "Target voice ID (default: George - Storyteller, auto-recovers accessible free voices)",
  },
  {
    key: "HEYGEN_API_KEY",
    label: "HeyGen API Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "HeyGen / HyperFrames cloud avatar & asset integrations",
  },
  {
    key: "COVERR_API_KEY",
    label: "Coverr Stock Video API Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "Coverr stock MP4 B-roll fetcher (prioritized ahead of Pexels)",
  },
  {
    key: "PEXELS_API_KEY",
    label: "Pexels Stock Media Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "Optional Pexels B-roll stock clip & photo fallback",
  },
  {
    key: "PIXABAY_API_KEY",
    label: "Pixabay Video & Photo Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "Optional Pixabay MP4 stock video & photo fetcher",
  },
  {
    key: "UNSPLASH_ACCESS_KEY",
    label: "Unsplash Photo Access Key",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "Optional Unsplash high-resolution photography fetcher",
  },
  {
    key: "POLLINATIONS_API_KEY",
    label: "Pollinations AI Key (Optional)",
    category: "media",
    secret: true,
    defaultValue: "",
    description: "Optional API token for higher-volume Pollinations AI scene illustrations",
  },
  {
    key: "POLLINATIONS_MODEL",
    label: "Pollinations Image Model",
    category: "media",
    secret: false,
    defaultValue: "flux",
    description:
      "Pollinations image model (e.g. flux, zimage, openmoss/moss-image, flux-klein)",
  },
  {
    key: "POLLINATIONS_VIDEO_MODEL",
    label: "Pollinations Video Model",
    category: "media",
    secret: false,
    defaultValue: "auto",
    description:
      "Pollinations video model (auto | bytedance/seedance-1-pro-fast | veo | wan | off). Requires paid pollen balance; auto-animates generated images into MP4 fallback.",
  },
  {
    key: "PUBLISH_MODE",
    label: "Publishing Broker Mode",
    category: "publishing",
    secret: false,
    defaultValue: "dry_run",
    description: "dry_run | browser_use | api",
  },
  {
    key: "YOUTUBE_CLIENT_ID",
    label: "YouTube OAuth Client ID",
    category: "publishing",
    secret: false,
    defaultValue: "",
    description: "Google Cloud OAuth2 Client ID for YouTube Data API v3",
  },
  {
    key: "YOUTUBE_CLIENT_SECRET",
    label: "YouTube OAuth Client Secret",
    category: "publishing",
    secret: true,
    defaultValue: "",
    description: "Google Cloud OAuth2 Client Secret",
  },
  {
    key: "YOUTUBE_REFRESH_TOKEN",
    label: "YouTube OAuth Refresh Token",
    category: "publishing",
    secret: true,
    defaultValue: "",
    description: "Long-lived refresh token for autonomous YouTube Shorts uploads",
  },
  {
    key: "TIKTOK_ACCESS_TOKEN",
    label: "TikTok Access Token",
    category: "publishing",
    secret: true,
    defaultValue: "",
    description: "TikTok Content Posting API v2 OAuth token",
  },
  {
    key: "INSTAGRAM_ACCESS_TOKEN",
    label: "Instagram Graph Access Token",
    category: "publishing",
    secret: true,
    defaultValue: "",
    description: "Meta Graph API token with instagram_content_publish permission",
  },
  {
    key: "INSTAGRAM_IG_USER_ID",
    label: "Instagram Business User ID",
    category: "publishing",
    secret: false,
    defaultValue: "",
    description: "Instagram Professional / Creator IG User ID for Reels publishing",
  },
  {
    key: "AUTOPILOT_INTERVAL_MINUTES",
    label: "Auto-Pilot Interval (Minutes)",
    category: "runtime",
    secret: false,
    defaultValue: "60",
    description: "Interval between autonomous topic fetch & publish cycles",
  },
  {
    key: "BROWSER_HEADLESS",
    label: "Browser-Use Headless Mode",
    category: "runtime",
    secret: false,
    defaultValue: "true",
    description: "Run browser-use / Playwright studio uploader headless (true/false)",
  },
  {
    key: "CHROME_EXECUTABLE_PATH",
    label: "Chrome Binary Path",
    category: "runtime",
    secret: false,
    defaultValue: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    description: "Local Chromium/Chrome executable used by Remotion & browser-use",
  },
];

function parseEnvFile(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function loadEnvMap(): Record<string, string> {
  const fromFile = fs.existsSync(ENV_LOCAL_PATH)
    ? parseEnvFile(fs.readFileSync(ENV_LOCAL_PATH, "utf8"))
    : {};

  const merged: Record<string, string> = {};
  for (const item of ENV_SCHEMA) {
    merged[item.key] =
      fromFile[item.key] || process.env[item.key] || item.defaultValue;
  }
  for (const [k, v] of Object.entries(fromFile)) {
    if (!(k in merged)) {
      merged[k] = v;
    }
  }
  return merged;
}

export function getEnvValue(key: string, fallback = ""): string {
  const map = loadEnvMap();
  const val = map[key] ?? process.env[key];
  return val !== undefined && val !== "" ? val : fallback;
}

export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

export function getEnvEntriesForUI(): EnvConfigEntry[] {
  const map = loadEnvMap();
  return ENV_SCHEMA.map((item) => {
    const raw = map[item.key] ?? "";
    return {
      key: item.key,
      label: item.label,
      category: item.category,
      secret: item.secret,
      value: item.secret ? "" : raw,
      maskedValue: item.secret ? maskSecret(raw) : raw,
      isSet: raw.trim().length > 0,
      description: item.description,
    };
  });
}

export function saveEnvUpdates(updates: Record<string, string>): EnvConfigEntry[] {
  const existing = fs.existsSync(ENV_LOCAL_PATH)
    ? parseEnvFile(fs.readFileSync(ENV_LOCAL_PATH, "utf8"))
    : {};

  const next: Record<string, string> = { ...existing };
  for (const [key, value] of Object.entries(updates)) {
    const schemaItem = ENV_SCHEMA.find((s) => s.key === key);
    if (!schemaItem) continue;
    // Do not overwrite an existing secret with empty string unless explicitly cleared with "__CLEAR__"
    if (schemaItem.secret && value === "") {
      continue;
    }
    const finalVal = value === "__CLEAR__" ? "" : value.trim();
    next[key] = finalVal;
    process.env[key] = finalVal;
  }

  const lines: string[] = [
    "# Autopremiere local environment configuration",
    `# Updated at ${new Date().toISOString()}`,
    "",
  ];
  for (const item of ENV_SCHEMA) {
    const val = next[item.key] ?? item.defaultValue;
    const escaped = val.includes(" ") || val.includes("#") ? `"${val}"` : val;
    lines.push(`${item.key}=${escaped}`);
  }
  fs.writeFileSync(ENV_LOCAL_PATH, lines.join("\n") + "\n", "utf8");

  return getEnvEntriesForUI();
}
