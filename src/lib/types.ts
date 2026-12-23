export type JobStage =
  | "QUEUED"
  | "GENERATING"
  | "EDITING"
  | "RENDERING"
  | "AWAITING_APPROVAL"
  | "EXPORTED"
  | "PUBLISHING"
  | "PUBLISHED"
  | "FAILED";

export type AspectFormat = "9:16" | "16:9" | "both";
export type VideoLanguage = "en" | "hi";
export type QualityPreset = "draft" | "standard" | "high";
export type AnimationStyleId =
  | "auto_story"
  | "paper_cutout"
  | "3d_clay"
  | "cartoon_90s"
  | "comic_3d"
  | "rubber_hose"
  | "custom_reference";

export type CaptionStyleVariant =
  | "torn_paper"
  | "bold_pop"
  | "neon_pill"
  | "minimal_clean"
  | "comic_outline";

export interface ReferenceVideoBreakdown {
  fileName: string;
  relativePath: string;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  cutCount: number;
  avgShotSec: number;
  loudnessLufs: number;
  loudnessRangeLu: number;
  previewImageRel?: string;
  detectedStyle: AnimationStyleId;
  mediumLabel: string;
  visualSummary: string;
  motionSummary: string;
  audioSummary: string;
  captionStyleDetected: string;
  dominantColors: string[];
}

export interface StyleProfile {
  id: string;
  name: string;
  tagline: string;
  styleKind: AnimationStyleId;
  sourceFolder?: string | null;
  isBuiltin?: boolean;
  analyzedAt: string;
  palette: {
    skyTop: string;
    skyMid: string;
    horizon: string;
    ground: string;
    ink: string;
    surface: string;
    accent: string;
    highlightWord: string;
  };
  motion: {
    cadenceFps: number;
    steppedMotion: boolean;
    cutCadenceSec: number;
    transitionKind: "flash_cut" | "paper_flip" | "wipe_slide" | "dissolve";
    cameraPunch: number;
  };
  typography: {
    captionVariant: CaptionStyleVariant;
    primaryColor: string;
    highlightColor: string;
    cardBgColor: string;
  };
  visualTreatment: {
    paperGrain: number;
    dropShadowDepth: number;
    inkOutlineWidth: number;
    halftoneDots: boolean;
    crtScanlines: boolean;
    sepiaTone: number;
    softClayShading: boolean;
    rimLightColor: string;
  };
  audioProfile: {
    targetLufs: number;
    pacingNotes: string;
    musicMood: MusicMood;
  };
  promptDirective: string;
  videos?: ReferenceVideoBreakdown[];
}
export type MusicMood = "energetic" | "ambient" | "lofi" | "none";
export type SocialPlatform = "youtube" | "tiktok" | "instagram";
export type PublishMode = "dry_run" | "browser_use" | "api";

export interface CaptionWord {
  word: string;
  startSec: number;
  endSec: number;
  speakerId?: string;
  speakerName?: string;
  speakerColor?: string;
  isFiller?: boolean;
  confidence?: number;
}

export type StoryEnvironment =
  | "airport_terminal"
  | "city_night"
  | "mountain_storm"
  | "ocean_horizon"
  | "cozy_workshop"
  | "tech_lab"
  | "desert_expedition"
  | "forest_trail";

export type LightingMood =
  | "golden_hour"
  | "neon_night"
  | "stormy_blue"
  | "warm_indoor"
  | "cyber_glow";

export type WeatherEffect =
  | "rain"
  | "snow"
  | "embers"
  | "dust_motes"
  | "stars"
  | "sunbeams"
  | "none";

export type CharacterAction =
  | "walking"
  | "running"
  | "holding_prop"
  | "thinking"
  | "celebrating"
  | "looking_up";

export type CharacterExpression =
  | "curious"
  | "determined"
  | "amazed"
  | "relieved"
  | "focused";

export type SceneProp =
  | "suitcase"
  | "smart_gadget"
  | "headphones"
  | "compass"
  | "lantern"
  | "backpack"
  | "laptop"
  | "hologram"
  | "camera"
  | "coffee_mug"
  | "none";

export type CameraMotion = "push_in" | "pan_left" | "pan_right" | "crane_up";

export interface StorySceneVisuals {
  environment: StoryEnvironment;
  lightingMood: LightingMood;
  weatherEffect: WeatherEffect;
  characterRole: string;
  characterAction: CharacterAction;
  characterExpression: CharacterExpression;
  prop: SceneProp;
  cameraMotion: CameraMotion;
  jacketColor?: string;
  hairColor?: string;
  skinTone?: string;
  sceneImagePath?: string;
}

export interface StoryCharacterDef {
  id: string;
  name: string;
  role: string;
  voiceGender: "female" | "male" | "neutral";
  voiceStyle: "warm" | "energetic" | "deep" | "bright";
  jacketColor: string;
  hairColor: string;
  skinTone: string;
  glasses?: boolean;
}

export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  text: string;
  emotion: CharacterExpression;
  action: CharacterAction;
  reactionToOther?: "nod" | "surprised" | "think" | "cheer" | "listen";
  startSec?: number;
  endSec?: number;
  durationSec?: number;
}

export interface StoryboardScene {
  id: string;
  index: number;
  title: string;
  narration: string;
  visualPrompt: string;
  searchKeywords?: string;
  keyPointLabel?: string;
  keyPointValue?: string;
  accentColor: string;
  bgGradient: [string, string];
  startSec: number;
  durationSec: number;
  brollUrl?: string;
  speakerId?: string;
  speakerName?: string;
  charactersInScene?: string[];
  dialogue?: DialogueLine[];
  visuals?: StorySceneVisuals;
}

export interface VideoScript {
  topic: string;
  hookTitle: string;
  hookSubtitle: string;
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  narrationFullText: string;
  totalDurationSec: number;
  characters?: StoryCharacterDef[];
  scenes: StoryboardScene[];
}

export interface CutSegment {
  startSec: number;
  endSec: number;
  reason: "speech" | "silence_removed" | "filler_removed";
  removedText?: string;
}

export interface EditDecisionList {
  originalDurationSec: number;
  editedDurationSec: number;
  removedSilenceSec: number;
  removedFillerCount: number;
  fillerWordsFound: string[];
  audioDuckingApplied: boolean;
  loudnessLufs: number;
  keepSegments: CutSegment[];
  removedSegments: CutSegment[];
  captions: CaptionWord[];
}

export interface TimelineOverrides {
  hookTitle?: string;
  hookSubtitle?: string;
  lowerThirdTitle?: string;
  lowerThirdSubtitle?: string;
  musicMood?: MusicMood;
  musicVolume?: number;
  duckingRatio?: number;
  captionStyle?: "bold_pop" | "neon_pill" | "minimal_clean" | "torn_paper" | "comic_outline";
  captionsEnabled?: boolean;
  customCaptions?: CaptionWord[];
  quality?: QualityPreset;
  animationStyle?: AnimationStyleId;
  styleProfile?: StyleProfile | null;
}

export interface VideoMetadata {
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
  category: string;
}

export interface RenderArtifact {
  format: "9:16" | "16:9";
  fileName: string;
  relativePath: string;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  quality: QualityPreset;
  engine: "remotion+ffmpeg" | "ffmpeg+hyperframes";
  renderedAt: string;
}

export interface JobOutputs {
  voiceoverPath?: string;
  bgmPath?: string;
  mixedAudioPath?: string;
  hyperframesHtmlPath?: string;
  slideshowHtmlPath?: string;
  brollAssets?: string[];
  captionsAssPath?: string;
  captionsSrtPath?: string;
  thumbnailPath?: string;
  renders: RenderArtifact[];
}

export interface VideoJob {
  id: string;
  campaignId?: string | null;
  topic: string;
  sourceType: "manual" | "rss" | "autopilot";
  sourceUrl?: string | null;
  stage: JobStage;
  progress: number;
  autopilot: boolean;
  approvalRequired: boolean;
  format: AspectFormat;
  language: VideoLanguage;
  targetDurationSec: number;
  animationStyle: AnimationStyleId;
  styleProfileId?: string | null;
  styleProfile?: StyleProfile | null;
  targetPlatforms: SocialPlatform[];
  quality: QualityPreset;
  musicMood: MusicMood;
  script: VideoScript | null;
  edl: EditDecisionList | null;
  overrides: TimelineOverrides;
  metadata: VideoMetadata | null;
  outputs: JobOutputs;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface JobLogEntry {
  id: number;
  jobId: string;
  stage: JobStage;
  level: "info" | "warn" | "error" | "engine";
  message: string;
  createdAt: string;
}

export interface PublishingRecord {
  id: string;
  jobId: string;
  platform: SocialPlatform;
  mode: PublishMode;
  status: "queued" | "publishing" | "published" | "failed" | "scheduled";
  title: string;
  postUrl?: string | null;
  externalId?: string | null;
  thumbnailPath?: string | null;
  scheduledFor?: string | null;
  responseJson?: string | null;
  error?: string | null;
  createdAt: string;
  publishedAt?: string | null;
}

export interface ScheduledPost {
  id: string;
  jobId: string;
  platform: SocialPlatform;
  scheduledFor: string;
  status: "pending" | "dispatched" | "published" | "failed" | "cancelled";
  title: string;
  hashtags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AutoPilotState {
  enabled: boolean;
  intervalMinutes: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  rssFeeds: string[];
  defaultPlatforms: SocialPlatform[];
  defaultFormat: AspectFormat;
  defaultLanguage: VideoLanguage;
  defaultDurationSec: number;
  defaultMusicMood: MusicMood;
  totalRuns: number;
  processedTopics: string[];
}

export interface RssTopicItem {
  title: string;
  link: string;
  summary: string;
  source: string;
  pubDate: string;
}

export interface EnvConfigEntry {
  key: string;
  label: string;
  category: "ai" | "media" | "publishing" | "runtime";
  secret: boolean;
  value: string;
  maskedValue: string;
  isSet: boolean;
  description: string;
}

export interface EngineDiagnostic {
  name: string;
  available: boolean;
  versionOrPath: string;
  details: string;
}
