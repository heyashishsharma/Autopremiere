import fs from "node:fs";
import path from "node:path";
import { getEnvValue } from "./env";
import { getDataRoot } from "./storage";
import type {
  AnimationStyleId,
  AspectFormat,
  AutoPilotState,
  ColorGradePreset,
  EditDecisionList,
  JobLogEntry,
  JobOutputs,
  JobStage,
  MusicMood,
  PublishingRecord,
  QualityPreset,
  ScheduledPost,
  SocialPlatform,
  StyleProfile,
  TimelineOverrides,
  VideoJob,
  VideoLanguage,
  VideoMetadata,
  VideoScript,
} from "./types";

interface SqliteStatement {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Record<string, unknown>[];
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
}

declare global {
  var __autopremiereSqliteDb: SqliteDatabase | undefined;
}

function openSqlite(): SqliteDatabase {
  if (globalThis.__autopremiereSqliteDb) {
    return globalThis.__autopremiereSqliteDb;
  }

  getDataRoot();
  const configuredDb = getEnvValue("AUTOPREMIERE_DB_PATH", "./data/autopremiere.db");
  const dbPath = path.isAbsolute(configuredDb)
    ? configuredDb
    : path.join(process.cwd(), configuredDb);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const sqliteMod = (
    process as unknown as {
      getBuiltinModule?: (id: string) => {
        DatabaseSync: new (path: string) => SqliteDatabase;
      };
    }
  ).getBuiltinModule?.("node:sqlite");

  if (!sqliteMod?.DatabaseSync) {
    throw new Error("Node built-in node:sqlite DatabaseSync is unavailable (requires Node.js 22+).");
  }

  const db = new sqliteMod.DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  initSchema(db);
  globalThis.__autopremiereSqliteDb = db;
  return db;
}

function initSchema(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      campaign_id TEXT,
      topic TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'manual',
      source_url TEXT,
      stage TEXT NOT NULL DEFAULT 'QUEUED',
      progress INTEGER NOT NULL DEFAULT 0,
      autopilot INTEGER NOT NULL DEFAULT 0,
      approval_required INTEGER NOT NULL DEFAULT 1,
      format TEXT NOT NULL DEFAULT '9:16',
      language TEXT NOT NULL DEFAULT 'en',
      target_duration_sec INTEGER NOT NULL DEFAULT 30,
      target_platforms_json TEXT NOT NULL DEFAULT '["youtube","tiktok","instagram"]',
      quality TEXT NOT NULL DEFAULT 'standard',
      music_mood TEXT NOT NULL DEFAULT 'energetic',
      color_grade TEXT NOT NULL DEFAULT 'cinematic_warm',
      script_json TEXT,
      edl_json TEXT,
      overrides_json TEXT NOT NULL DEFAULT '{}',
      metadata_json TEXT,
      outputs_json TEXT NOT NULL DEFAULT '{"renders":[]}',
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS job_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL,
      stage TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'info',
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS publishing_logs (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      platform TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'dry_run',
      status TEXT NOT NULL DEFAULT 'queued',
      title TEXT NOT NULL,
      post_url TEXT,
      external_id TEXT,
      thumbnail_path TEXT,
      scheduled_for TEXT,
      response_json TEXT,
      error TEXT,
      created_at TEXT NOT NULL,
      published_at TEXT,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scheduled_posts (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      platform TEXT NOT NULL,
      scheduled_for TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      title TEXT NOT NULL,
      hashtags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS autopilot_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 0,
      interval_minutes INTEGER NOT NULL DEFAULT 60,
      last_run_at TEXT,
      next_run_at TEXT,
      rss_feeds_json TEXT NOT NULL,
      default_platforms_json TEXT NOT NULL,
      default_format TEXT NOT NULL DEFAULT '9:16',
      default_language TEXT NOT NULL DEFAULT 'en',
      default_duration_sec INTEGER NOT NULL DEFAULT 30,
      default_color_grade TEXT NOT NULL DEFAULT 'cinematic_warm',
      default_music_mood TEXT NOT NULL DEFAULT 'energetic',
      total_runs INTEGER NOT NULL DEFAULT 0,
      processed_topics_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS style_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      style_kind TEXT NOT NULL,
      source_folder TEXT,
      profile_json TEXT NOT NULL,
      analyzed_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_stage ON jobs(stage);
    CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_job_logs_job ON job_logs(job_id, id);
    CREATE INDEX IF NOT EXISTS idx_pub_logs_job ON publishing_logs(job_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sched_posts_time ON scheduled_posts(scheduled_for, status);
  `);

  // Safe migrations for existing SQLite databases
  for (const stmt of [
    "ALTER TABLE jobs ADD COLUMN language TEXT NOT NULL DEFAULT 'en'",
    "ALTER TABLE jobs ADD COLUMN target_duration_sec INTEGER NOT NULL DEFAULT 30",
    "ALTER TABLE jobs ADD COLUMN animation_style TEXT NOT NULL DEFAULT 'auto_story'",
    "ALTER TABLE jobs ADD COLUMN style_profile_id TEXT",
    "ALTER TABLE jobs ADD COLUMN style_profile_json TEXT",
    "ALTER TABLE autopilot_state ADD COLUMN default_language TEXT NOT NULL DEFAULT 'en'",
    "ALTER TABLE autopilot_state ADD COLUMN default_duration_sec INTEGER NOT NULL DEFAULT 30",
  ]) {
    try {
      db.exec(stmt);
    } catch {
      // Column already exists
    }
  }

  const defaultFeeds = getEnvValue(
    "AUTOPILOT_RSS_FEEDS",
    "https://hnrss.org/frontpage,https://techcrunch.com/feed/"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const defaultPlatforms = getEnvValue(
    "AUTOPILOT_DEFAULT_PLATFORMS",
    "youtube,tiktok,instagram"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const defaultInterval = Number(getEnvValue("AUTOPILOT_INTERVAL_MINUTES", "60")) || 60;
  const enabledDefault = getEnvValue("AUTOPILOT_ENABLED", "false") === "true" ? 1 : 0;

  db.prepare(
    `INSERT OR IGNORE INTO autopilot_state (
      id, enabled, interval_minutes, rss_feeds_json, default_platforms_json,
      default_format, default_color_grade, default_music_mood, total_runs, processed_topics_json
    ) VALUES (1, ?, ?, ?, ?, '9:16', 'cinematic_warm', 'energetic', 0, '[]')`
  ).run(
    enabledDefault,
    defaultInterval,
    JSON.stringify(defaultFeeds),
    JSON.stringify(defaultPlatforms)
  );
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToJob(row: Record<string, unknown>): VideoJob {
  return {
    id: String(row.id),
    campaignId: row.campaign_id ? String(row.campaign_id) : null,
    topic: String(row.topic),
    sourceType: (row.source_type as VideoJob["sourceType"]) || "manual",
    sourceUrl: row.source_url ? String(row.source_url) : null,
    stage: (row.stage as JobStage) || "QUEUED",
    progress: Number(row.progress ?? 0),
    autopilot: Boolean(row.autopilot),
    approvalRequired: Boolean(row.approval_required),
    format: (row.format as AspectFormat) || "9:16",
    language: (row.language as VideoLanguage) || "en",
    targetDurationSec: Math.min(60, Math.max(10, Number(row.target_duration_sec ?? 30))),
    animationStyle: (row.animation_style as AnimationStyleId) || "auto_story",
    styleProfileId: row.style_profile_id ? String(row.style_profile_id) : null,
    styleProfile: safeJsonParse<StyleProfile | null>(row.style_profile_json, null),
    targetPlatforms: safeJsonParse<SocialPlatform[]>(row.target_platforms_json, ["youtube"]),
    quality: (row.quality as QualityPreset) || "standard",
    musicMood: (row.music_mood as MusicMood) || "energetic",
    colorGrade: (row.color_grade as ColorGradePreset) || "cinematic_warm",
    script: safeJsonParse<VideoScript | null>(row.script_json, null),
    edl: safeJsonParse<EditDecisionList | null>(row.edl_json, null),
    overrides: safeJsonParse<TimelineOverrides>(row.overrides_json, {}),
    metadata: safeJsonParse<VideoMetadata | null>(row.metadata_json, null),
    outputs: safeJsonParse<JobOutputs>(row.outputs_json, { renders: [] }),
    error: row.error ? String(row.error) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
  };
}

export interface CreateJobInput {
  id: string;
  campaignId?: string | null;
  topic: string;
  sourceType?: "manual" | "rss" | "autopilot";
  sourceUrl?: string | null;
  autopilot?: boolean;
  approvalRequired?: boolean;
  format?: AspectFormat;
  language?: VideoLanguage;
  targetDurationSec?: number;
  animationStyle?: AnimationStyleId;
  styleProfileId?: string | null;
  styleProfile?: StyleProfile | null;
  targetPlatforms?: SocialPlatform[];
  quality?: QualityPreset;
  musicMood?: MusicMood;
  colorGrade?: ColorGradePreset;
}

export function createJob(input: CreateJobInput): VideoJob {
  const db = openSqlite();
  const now = new Date().toISOString();
  const clampedDuration = Math.min(
    60,
    Math.max(10, Math.round(Number(input.targetDurationSec ?? 30)))
  );
  const lang: VideoLanguage = input.language === "hi" ? "hi" : "en";
  const animStyle: AnimationStyleId = input.animationStyle || "auto_story";

  db.prepare(
    `INSERT INTO jobs (
      id, campaign_id, topic, source_type, source_url, stage, progress,
      autopilot, approval_required, format, language, target_duration_sec,
      animation_style, style_profile_id, style_profile_json,
      target_platforms_json, quality, music_mood, color_grade, overrides_json,
      outputs_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'QUEUED', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', '{"renders":[]}', ?, ?)`
  ).run(
    input.id,
    input.campaignId ?? null,
    input.topic,
    input.sourceType ?? "manual",
    input.sourceUrl ?? null,
    input.autopilot ? 1 : 0,
    input.approvalRequired ? 1 : 0,
    input.format ?? "9:16",
    lang,
    clampedDuration,
    animStyle,
    input.styleProfileId ?? null,
    input.styleProfile ? JSON.stringify(input.styleProfile) : null,
    JSON.stringify(input.targetPlatforms ?? ["youtube", "tiktok", "instagram"]),
    input.quality ?? "standard",
    input.musicMood ?? "energetic",
    input.colorGrade ?? "cinematic_warm",
    now,
    now
  );

  appendJobLog(
    input.id,
    "QUEUED",
    "info",
    `Job queued (${lang.toUpperCase()}, ${clampedDuration}s, style: ${animStyle}): "${input.topic}"`
  );
  return getJobById(input.id)!;
}

export function getJobById(id: string): VideoJob | null {
  const db = openSqlite();
  const row = db.prepare("SELECT * FROM jobs WHERE id = ?").get(id);
  return row ? rowToJob(row) : null;
}

export function listJobs(limit = 50): VideoJob[] {
  const db = openSqlite();
  const rows = db
    .prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?")
    .all(limit);
  return rows.map(rowToJob);
}

export function updateJob(
  id: string,
  patch: Partial<{
    stage: JobStage;
    progress: number;
    script: VideoScript | null;
    edl: EditDecisionList | null;
    overrides: TimelineOverrides;
    metadata: VideoMetadata | null;
    outputs: JobOutputs;
    error: string | null;
    completedAt: string | null;
    format: AspectFormat;
    quality: QualityPreset;
    musicMood: MusicMood;
    colorGrade: ColorGradePreset;
    targetPlatforms: SocialPlatform[];
    approvalRequired: boolean;
  }>
): VideoJob | null {
  const db = openSqlite();
  const current = getJobById(id);
  if (!current) return null;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE jobs SET
      stage = ?,
      progress = ?,
      script_json = ?,
      edl_json = ?,
      overrides_json = ?,
      metadata_json = ?,
      outputs_json = ?,
      error = ?,
      completed_at = ?,
      format = ?,
      quality = ?,
      music_mood = ?,
      color_grade = ?,
      target_platforms_json = ?,
      approval_required = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.stage ?? current.stage,
    patch.progress ?? current.progress,
    patch.script !== undefined
      ? patch.script
        ? JSON.stringify(patch.script)
        : null
      : current.script
      ? JSON.stringify(current.script)
      : null,
    patch.edl !== undefined
      ? patch.edl
        ? JSON.stringify(patch.edl)
        : null
      : current.edl
      ? JSON.stringify(current.edl)
      : null,
    JSON.stringify(patch.overrides ?? current.overrides),
    patch.metadata !== undefined
      ? patch.metadata
        ? JSON.stringify(patch.metadata)
        : null
      : current.metadata
      ? JSON.stringify(current.metadata)
      : null,
    JSON.stringify(patch.outputs ?? current.outputs),
    patch.error !== undefined ? patch.error : current.error ?? null,
    patch.completedAt !== undefined ? patch.completedAt : current.completedAt ?? null,
    patch.format ?? current.format,
    patch.quality ?? current.quality,
    patch.musicMood ?? current.musicMood,
    patch.colorGrade ?? current.colorGrade,
    JSON.stringify(patch.targetPlatforms ?? current.targetPlatforms),
    patch.approvalRequired !== undefined
      ? patch.approvalRequired
        ? 1
        : 0
      : current.approvalRequired
      ? 1
      : 0,
    now,
    id
  );

  return getJobById(id);
}

export function deleteJob(id: string): boolean {
  const db = openSqlite();
  const res = db.prepare("DELETE FROM jobs WHERE id = ?").run(id);
  return res.changes > 0;
}

export function appendJobLog(
  jobId: string,
  stage: JobStage,
  level: JobLogEntry["level"],
  message: string
): void {
  const db = openSqlite();
  db.prepare(
    `INSERT INTO job_logs (job_id, stage, level, message, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(jobId, stage, level, message, new Date().toISOString());
}

export function getJobLogs(jobId: string, limit = 250): JobLogEntry[] {
  const db = openSqlite();
  const rows = db
    .prepare(
      "SELECT * FROM job_logs WHERE job_id = ? ORDER BY id ASC LIMIT ?"
    )
    .all(jobId, limit);
  return rows.map((r) => ({
    id: Number(r.id),
    jobId: String(r.job_id),
    stage: r.stage as JobStage,
    level: r.level as JobLogEntry["level"],
    message: String(r.message),
    createdAt: String(r.created_at),
  }));
}

export function getRecentLogs(limit = 100): JobLogEntry[] {
  const db = openSqlite();
  const rows = db
    .prepare("SELECT * FROM job_logs ORDER BY id DESC LIMIT ?")
    .all(limit);
  return rows
    .map((r) => ({
      id: Number(r.id),
      jobId: String(r.job_id),
      stage: r.stage as JobStage,
      level: r.level as JobLogEntry["level"],
      message: String(r.message),
      createdAt: String(r.created_at),
    }))
    .reverse();
}

export function createPublishingRecord(
  record: Omit<PublishingRecord, "createdAt">
): PublishingRecord {
  const db = openSqlite();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO publishing_logs (
      id, job_id, platform, mode, status, title, post_url, external_id,
      thumbnail_path, scheduled_for, response_json, error, created_at, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.jobId,
    record.platform,
    record.mode,
    record.status,
    record.title,
    record.postUrl ?? null,
    record.externalId ?? null,
    record.thumbnailPath ?? null,
    record.scheduledFor ?? null,
    record.responseJson ?? null,
    record.error ?? null,
    now,
    record.publishedAt ?? null
  );
  return { ...record, createdAt: now };
}

export function listPublishingRecords(limit = 100): PublishingRecord[] {
  const db = openSqlite();
  const rows = db
    .prepare("SELECT * FROM publishing_logs ORDER BY created_at DESC LIMIT ?")
    .all(limit);
  return rows.map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    platform: r.platform as SocialPlatform,
    mode: r.mode as PublishingRecord["mode"],
    status: r.status as PublishingRecord["status"],
    title: String(r.title),
    postUrl: r.post_url ? String(r.post_url) : null,
    externalId: r.external_id ? String(r.external_id) : null,
    thumbnailPath: r.thumbnail_path ? String(r.thumbnail_path) : null,
    scheduledFor: r.scheduled_for ? String(r.scheduled_for) : null,
    responseJson: r.response_json ? String(r.response_json) : null,
    error: r.error ? String(r.error) : null,
    createdAt: String(r.created_at),
    publishedAt: r.published_at ? String(r.published_at) : null,
  }));
}

export function createScheduledPost(
  input: Omit<ScheduledPost, "createdAt" | "updatedAt">
): ScheduledPost {
  const db = openSqlite();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO scheduled_posts (
      id, job_id, platform, scheduled_for, status, title, hashtags_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.id,
    input.jobId,
    input.platform,
    input.scheduledFor,
    input.status,
    input.title,
    JSON.stringify(input.hashtags),
    now,
    now
  );
  return { ...input, createdAt: now, updatedAt: now };
}

export function listScheduledPosts(): ScheduledPost[] {
  const db = openSqlite();
  const rows = db
    .prepare("SELECT * FROM scheduled_posts ORDER BY scheduled_for ASC")
    .all();
  return rows.map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    platform: r.platform as SocialPlatform,
    scheduledFor: String(r.scheduled_for),
    status: r.status as ScheduledPost["status"],
    title: String(r.title),
    hashtags: safeJsonParse<string[]>(r.hashtags_json, []),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function updateScheduledPostStatus(
  id: string,
  status: ScheduledPost["status"]
): void {
  const db = openSqlite();
  db.prepare("UPDATE scheduled_posts SET status = ?, updated_at = ? WHERE id = ?").run(
    status,
    new Date().toISOString(),
    id
  );
}

export function getAutoPilotState(): AutoPilotState {
  const db = openSqlite();
  const row = db.prepare("SELECT * FROM autopilot_state WHERE id = 1").get()!;
  return {
    enabled: Boolean(row.enabled),
    intervalMinutes: Number(row.interval_minutes ?? 60),
    lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
    nextRunAt: row.next_run_at ? String(row.next_run_at) : null,
    rssFeeds: safeJsonParse<string[]>(row.rss_feeds_json, []),
    defaultPlatforms: safeJsonParse<SocialPlatform[]>(row.default_platforms_json, ["youtube"]),
    defaultFormat: (row.default_format as AspectFormat) || "9:16",
    defaultLanguage: (row.default_language as VideoLanguage) || "en",
    defaultDurationSec: Math.min(60, Math.max(10, Number(row.default_duration_sec ?? 30))),
    defaultColorGrade: (row.default_color_grade as ColorGradePreset) || "cinematic_warm",
    defaultMusicMood: (row.default_music_mood as MusicMood) || "energetic",
    totalRuns: Number(row.total_runs ?? 0),
    processedTopics: safeJsonParse<string[]>(row.processed_topics_json, []),
  };
}

export function updateAutoPilotState(patch: Partial<AutoPilotState>): AutoPilotState {
  const db = openSqlite();
  const current = getAutoPilotState();
  const next: AutoPilotState = { ...current, ...patch };
  db.prepare(
    `UPDATE autopilot_state SET
      enabled = ?,
      interval_minutes = ?,
      last_run_at = ?,
      next_run_at = ?,
      rss_feeds_json = ?,
      default_platforms_json = ?,
      default_format = ?,
      default_language = ?,
      default_duration_sec = ?,
      default_color_grade = ?,
      default_music_mood = ?,
      total_runs = ?,
      processed_topics_json = ?
     WHERE id = 1`
  ).run(
    next.enabled ? 1 : 0,
    next.intervalMinutes,
    next.lastRunAt,
    next.nextRunAt,
    JSON.stringify(next.rssFeeds),
    JSON.stringify(next.defaultPlatforms),
    next.defaultFormat,
    next.defaultLanguage,
    Math.min(60, Math.max(10, Math.round(next.defaultDurationSec || 30))),
    next.defaultColorGrade,
    next.defaultMusicMood,
    next.totalRuns,
    JSON.stringify(next.processedTopics.slice(-50))
  );
  return getAutoPilotState();
}

export function getDashboardStats() {
  const db = openSqlite();
  const totalJobs = Number((db.prepare("SELECT COUNT(*) AS c FROM jobs").get()?.c) ?? 0);
  const autonomousRuns = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE autopilot = 1").get()?.c) ?? 0
  );
  const publishedJobs = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE stage = 'PUBLISHED'").get()?.c) ?? 0
  );
  const activeJobs = Number(
    (db
      .prepare(
        "SELECT COUNT(*) AS c FROM jobs WHERE stage IN ('QUEUED','GENERATING','EDITING','RENDERING','PUBLISHING')"
      )
      .get()?.c) ?? 0
  );
  const awaitingApproval = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE stage = 'AWAITING_APPROVAL'").get()?.c) ?? 0
  );
  const totalPublishedPosts = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM publishing_logs WHERE status = 'published'").get()?.c) ?? 0
  );
  const scheduledCount = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM scheduled_posts WHERE status = 'pending'").get()?.c) ?? 0
  );

  return {
    totalJobs,
    autonomousRuns,
    publishedJobs,
    activeJobs,
    awaitingApproval,
    totalPublishedPosts,
    scheduledCount,
  };
}

export function saveStyleProfile(profile: StyleProfile): StyleProfile {
  const db = openSqlite();
  db.prepare(
    `INSERT OR REPLACE INTO style_profiles (id, name, style_kind, source_folder, profile_json, analyzed_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    profile.id,
    profile.name,
    profile.styleKind,
    profile.sourceFolder ?? null,
    JSON.stringify(profile),
    profile.analyzedAt || new Date().toISOString()
  );
  return profile;
}

export function listStyleProfiles(): StyleProfile[] {
  const db = openSqlite();
  const rows = db
    .prepare("SELECT profile_json FROM style_profiles ORDER BY analyzed_at DESC")
    .all();
  return rows
    .map((r) => safeJsonParse<StyleProfile | null>(r.profile_json, null))
    .filter((p): p is StyleProfile => Boolean(p));
}

export function getStyleProfileById(id: string): StyleProfile | null {
  const db = openSqlite();
  const row = db
    .prepare("SELECT profile_json FROM style_profiles WHERE id = ?")
    .get(id);
  return row ? safeJsonParse<StyleProfile | null>(row.profile_json, null) : null;
}

export function deleteStyleProfile(id: string): boolean {
  const db = openSqlite();
  const res = db.prepare("DELETE FROM style_profiles WHERE id = ?").run(id);
  return res.changes > 0;
}
