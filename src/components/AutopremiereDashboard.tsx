"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  Film,
  Flame,
  FolderOpen,
  KeyRound,
  Layers,
  Loader2,
  Music,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Rss,
  Scissors,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  Video,
  Volume2,
  Wand2,
} from "lucide-react";
import { Button, Card, StageBadge, cn, formatBytes } from "./ui";
import { LiveRemotionPreview } from "./LiveRemotionPreview";
import type {
  AnimationStyleId,
  AspectFormat,
  AutoPilotState,
  CaptionStyleVariant,
  ColorGradePreset,
  EngineDiagnostic,
  EnvConfigEntry,
  JobLogEntry,
  JobStage,
  MusicMood,
  PublishingRecord,
  QualityPreset,
  ReferenceVideoBreakdown,
  RssTopicItem,
  ScheduledPost,
  SocialPlatform,
  StyleProfile,
  TimelineOverrides,
  VideoJob,
  VideoLanguage,
} from "@/lib/types";

type NavTab = "overview" | "create" | "styles" | "timeline" | "publishing" | "settings";

const PIPELINE_STAGES: JobStage[] = [
  "GENERATING",
  "EDITING",
  "RENDERING",
  "EXPORTED",
  "PUBLISHING",
  "PUBLISHED",
];

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15";

const SELECT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15";

export function AutopremiereDashboard() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [stats, setStats] = useState({
    totalJobs: 0,
    autonomousRuns: 0,
    publishedJobs: 0,
    activeJobs: 0,
    awaitingApproval: 0,
    totalPublishedPosts: 0,
    scheduledCount: 0,
  });
  const [recentLogs, setRecentLogs] = useState<JobLogEntry[]>([]);
  const [autopilot, setAutopilot] = useState<AutoPilotState | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showLogsConsole, setShowLogsConsole] = useState(false);

  // Create form state
  const [topicInput, setTopicInput] = useState("");
  const [rssEnabled, setRssEnabled] = useState(false);
  const [rssTopics, setRssTopics] = useState<RssTopicItem[]>([]);
  const [loadingRss, setLoadingRss] = useState(false);
  const [formatInput, setFormatInput] = useState<AspectFormat>("9:16");
  const [languageInput, setLanguageInput] = useState<VideoLanguage>("en");
  const [durationSecInput, setDurationSecInput] = useState<number>(30);
  const [animationStyleInput, setAnimationStyleInput] =
    useState<AnimationStyleId>("auto_story");
  const [styleProfileIdInput, setStyleProfileIdInput] = useState<string | null>(
    null
  );
  const [musicMoodInput, setMusicMoodInput] = useState<MusicMood>("energetic");
  const [colorGradeInput, setColorGradeInput] =
    useState<ColorGradePreset>("cinematic_warm");
  const [qualityInput, setQualityInput] = useState<QualityPreset>("standard");
  const [platformsInput, setPlatformsInput] = useState<SocialPlatform[]>([
    "youtube",
    "tiktok",
    "instagram",
  ]);
  const [runAutopilotInput, setRunAutopilotInput] = useState(true);
  const [creatingJob, setCreatingJob] = useState(false);

  // Reference Style Lab state
  const [builtinStyles, setBuiltinStyles] = useState<StyleProfile[]>([]);
  const [customStyles, setCustomStyles] = useState<StyleProfile[]>([]);
  const [refFolderInput, setRefFolderInput] = useState("reference videos");
  const [analyzingStyles, setAnalyzingStyles] = useState(false);
  const [lastBreakdowns, setLastBreakdowns] = useState<ReferenceVideoBreakdown[]>(
    []
  );
  const [analysisNotes, setAnalysisNotes] = useState<string[]>([]);
  const [analysisUsedVision, setAnalysisUsedVision] = useState<boolean | null>(
    null
  );

  // Studio (Timeline & Preview) state
  const [previewMode, setPreviewMode] = useState<
    "remotion" | "mp4" | "hyperframes" | "slideshow"
  >("remotion");
  const [previewFormat, setPreviewFormat] = useState<"9:16" | "16:9">("9:16");
  const [studioPanelTab, setStudioPanelTab] = useState<"edit" | "exports">("edit");
  const [draftOverrides, setDraftOverrides] = useState<TimelineOverrides>({});
  const [captionTextDraft, setCaptionTextDraft] = useState("");
  const [rerendering, setRerendering] = useState(false);
  const [publishingNow, setPublishingNow] = useState(false);

  // Publishing & Scheduler state
  const [publishingRecords, setPublishingRecords] = useState<PublishingRecord[]>([]);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [scheduleDateTime, setScheduleDateTime] = useState(() => {
    const dt = new Date(Date.now() + 2 * 3600 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [scheduleStaggerHours, setScheduleStaggerHours] = useState(4);

  // Settings state
  const [settingsSubTab, setSettingsSubTab] = useState<
    "keys" | "social" | "diagnostics"
  >("keys");
  const [envEntries, setEnvEntries] = useState<EnvConfigEntry[]>([]);
  const [diagnostics, setDiagnostics] = useState<EngineDiagnostic[]>([]);
  const [envDraft, setEnvDraft] = useState<Record<string, string>>({});
  const [savingEnv, setSavingEnv] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  }, []);

  const refreshCore = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setJobs(data.jobs ?? []);
      setStats(data.stats ?? {});
      setRecentLogs(data.recentLogs ?? []);
      setAutopilot(data.autopilot ?? null);
      if (!selectedJobId && data.jobs?.length > 0) {
        setSelectedJobId(data.jobs[0].id);
      }
    } catch {
      // ignore transient network errors
    }
  }, [selectedJobId]);

  const refreshPublishing = useCallback(async () => {
    try {
      const res = await fetch("/api/publishing", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setPublishingRecords(data.records ?? []);
      setScheduledPosts(data.scheduledPosts ?? []);
    } catch {
      // ignore
    }
  }, []);

  const refreshStyles = useCallback(async () => {
    try {
      const res = await fetch("/api/styles", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setBuiltinStyles(data.presets ?? []);
      const customs = (data.customProfiles ?? []) as StyleProfile[];
      setCustomStyles(customs);
      if (customs.length > 0 && lastBreakdowns.length === 0) {
        const latestWithVideos = customs.find((c) => (c.videos?.length ?? 0) > 0);
        if (latestWithVideos?.videos) {
          setLastBreakdowns(latestWithVideos.videos);
        }
      }
    } catch {
      // ignore
    }
  }, [lastBreakdowns.length]);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setEnvEntries(data.entries ?? []);
      setDiagnostics(data.diagnostics ?? []);
      const initial: Record<string, string> = {};
      for (const item of (data.entries ?? []) as EnvConfigEntry[]) {
        if (!item.secret) initial[item.key] = item.value;
      }
      setEnvDraft(initial);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshCore();
    void refreshPublishing();
    void refreshSettings();
    void refreshStyles();
    const timer = setInterval(() => {
      void refreshCore();
      void refreshPublishing();
    }, 2500);
    return () => clearInterval(timer);
  }, [refreshCore, refreshPublishing, refreshSettings, refreshStyles]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? jobs[0] ?? null,
    [jobs, selectedJobId]
  );

  useEffect(() => {
    if (!selectedJob) return;
    setDraftOverrides({
      hookTitle: selectedJob.overrides.hookTitle ?? selectedJob.script?.hookTitle ?? "",
      hookSubtitle:
        selectedJob.overrides.hookSubtitle ??
        selectedJob.script?.hookSubtitle ??
        "",
      lowerThirdTitle:
        selectedJob.overrides.lowerThirdTitle ??
        selectedJob.script?.lowerThirdTitle ??
        "",
      lowerThirdSubtitle:
        selectedJob.overrides.lowerThirdSubtitle ??
        selectedJob.script?.lowerThirdSubtitle ??
        "",
      musicMood: selectedJob.overrides.musicMood ?? selectedJob.musicMood,
      musicVolume: selectedJob.overrides.musicVolume ?? 0.25,
      duckingRatio: selectedJob.overrides.duckingRatio ?? 0.75,
      colorGrade: selectedJob.overrides.colorGrade ?? selectedJob.colorGrade,
      captionStyle:
        selectedJob.overrides.captionStyle ??
        selectedJob.styleProfile?.typography.captionVariant ??
        "bold_pop",
      animationStyle:
        selectedJob.overrides.animationStyle ??
        selectedJob.animationStyle ??
        "auto_story",
      captionsEnabled: selectedJob.overrides.captionsEnabled !== false,
      quality: selectedJob.overrides.quality ?? selectedJob.quality,
    });
    const caps =
      selectedJob.overrides.customCaptions ?? selectedJob.edl?.captions ?? [];
    setCaptionTextDraft(caps.map((c) => c.word).join(" "));
    if (selectedJob.format === "16:9") {
      setPreviewFormat("16:9");
    } else {
      setPreviewFormat("9:16");
    }
  }, [selectedJob?.id, selectedJob?.updatedAt]);

  async function handleToggleAutopilot() {
    if (!autopilot) return;
    const nextEnabled = !autopilot.enabled;
    const res = await fetch("/api/autopilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: nextEnabled }),
    });
    if (res.ok) {
      const data = await res.json();
      setAutopilot(data.autopilot);
      notify(
        nextEnabled
          ? "Hands-Free Auto-Pilot enabled."
          : "Switched to Manual Approval mode."
      );
    }
  }

  async function handleRunAutoPilotNow() {
    const res = await fetch("/api/autopilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_now" }),
    });
    if (res.ok) {
      const data = await res.json();
      setSelectedJobId(data.jobId);
      setActiveTab("overview");
      notify("Autonomous Auto-Pilot run launched.");
      await refreshCore();
    }
  }

  async function handleFetchRss() {
    setLoadingRss(true);
    try {
      const res = await fetch("/api/rss");
      if (res.ok) {
        const data = await res.json();
        setRssTopics(data.topics ?? []);
      }
    } finally {
      setLoadingRss(false);
    }
  }

  async function handleAnalyzeReferenceFolder() {
    setAnalyzingStyles(true);
    setAnalysisNotes([]);
    try {
      const res = await fetch("/api/styles/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderPath: refFolderInput.trim() || "reference videos",
          useVision: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Reference analysis failed");
        return;
      }
      setLastBreakdowns(data.breakdowns ?? []);
      setCustomStyles(data.customProfiles ?? []);
      setAnalysisNotes(data.warnings ?? []);
      setAnalysisUsedVision(Boolean(data.usedVision));
      notify(
        `Analyzed ${data.breakdowns?.length ?? 0} reference video(s) & saved style profiles.`
      );
    } finally {
      setAnalyzingStyles(false);
    }
  }

  function handleSelectStyleProfile(profile: StyleProfile) {
    setAnimationStyleInput(profile.styleKind);
    setStyleProfileIdInput(profile.isBuiltin ? null : profile.id);
    setMusicMoodInput(profile.audioProfile.musicMood);
    notify(`Applied "${profile.name}" to new video builder.`);
  }

  async function handleDeleteCustomStyle(id: string) {
    const res = await fetch(`/api/styles?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshStyles();
      if (styleProfileIdInput === id) {
        setStyleProfileIdInput(null);
      }
      notify("Custom style profile removed.");
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!topicInput.trim()) return;
    setCreatingJob(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topicInput.trim(),
          sourceType: rssEnabled ? "rss" : "manual",
          autopilot: runAutopilotInput,
          approvalRequired: !runAutopilotInput,
          format: formatInput,
          language: languageInput,
          targetDurationSec: Math.min(60, Math.max(10, durationSecInput)),
          animationStyle: animationStyleInput,
          styleProfileId: styleProfileIdInput,
          targetPlatforms: platformsInput,
          quality: qualityInput,
          musicMood: musicMoodInput,
          colorGrade: colorGradeInput,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedJobId(data.job.id);
        setTopicInput("");
        setActiveTab("overview");
        notify(`Pipeline launched for ${data.job.id}`);
        await refreshCore();
      }
    } finally {
      setCreatingJob(false);
    }
  }

  function buildUpdatedOverrides(): TimelineOverrides {
    const existingCaps = selectedJob?.edl?.captions ?? [];
    const editedWords = captionTextDraft.trim().split(/\s+/).filter(Boolean);
    let customCaptions = existingCaps;
    if (editedWords.length > 0 && existingCaps.length > 0) {
      const totalDur =
        selectedJob?.edl?.editedDurationSec ||
        selectedJob?.script?.totalDurationSec ||
        12;
      const step = totalDur / editedWords.length;
      customCaptions = editedWords.map((w, i) => ({
        word: w,
        startSec: existingCaps[i]?.startSec ?? Number((i * step).toFixed(3)),
        endSec:
          existingCaps[i]?.endSec ??
          Number(((i + 0.85) * step).toFixed(3)),
      }));
    }
    return { ...draftOverrides, customCaptions };
  }

  async function handleReRender() {
    if (!selectedJob) return;
    setRerendering(true);
    try {
      const overrides = buildUpdatedOverrides();
      const res = await fetch(`/api/jobs/${selectedJob.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrides, rerender: true }),
      });
      if (res.ok) {
        notify("Re-rendering MP4 with your changes...");
        await refreshCore();
      }
    } finally {
      setRerendering(false);
    }
  }

  async function handleApproveAndPublish(jobId: string) {
    setPublishingNow(true);
    try {
      const res = await fetch(`/api/jobs/${jobId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        notify("Published to target social platforms.");
        await refreshCore();
        await refreshPublishing();
      }
    } finally {
      setPublishingNow(false);
    }
  }

  async function handleScheduleDrip() {
    if (!selectedJob) return;
    const res = await fetch(`/api/jobs/${selectedJob.id}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platforms: selectedJob.targetPlatforms,
        startAt: new Date(scheduleDateTime).toISOString(),
        staggerHours: scheduleStaggerHours,
      }),
    });
    if (res.ok) {
      notify("Scheduled drip-feed posts.");
      await refreshPublishing();
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingEnv(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: envDraft }),
      });
      if (res.ok) {
        const data = await res.json();
        setEnvEntries(data.entries ?? []);
        setDiagnostics(data.diagnostics ?? []);
        notify("Environment settings saved to .env.local.");
      }
    } finally {
      setSavingEnv(false);
    }
  }

  async function handleDeleteJob(id: string) {
    await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (selectedJobId === id) setSelectedJobId(null);
    await refreshCore();
  }

  const togglePlatform = (p: SocialPlatform) => {
    setPlatformsInput((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((x) => x !== p)
          : prev
        : [...prev, p]
    );
  };

  const apiKeyEntries = useMemo(
    () =>
      envEntries.filter(
        (e) => e.category === "ai" || e.category === "media"
      ),
    [envEntries]
  );

  const socialAndRuntimeEntries = useMemo(
    () =>
      envEntries.filter(
        (e) => e.category === "publishing" || e.category === "runtime"
      ),
    [envEntries]
  );

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900">
      {/* Clean Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-8">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <Clapperboard className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                Autopremiere
              </span>
              <span className="ml-2 hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                Autonomous Video Studio
              </span>
            </div>
          </div>

          {/* Primary Top Segmented Navigation */}
          <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100/90 p-1 lg:order-2 lg:w-auto">
            {[
              { id: "overview" as const, label: "Overview", icon: Layers },
              { id: "create" as const, label: "Create", icon: Plus },
              { id: "styles" as const, label: "Reference Lab", icon: Palette },
              { id: "timeline" as const, label: "Studio", icon: Scissors },
              { id: "publishing" as const, label: "Publish", icon: Send },
              { id: "settings" as const, label: "Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer",
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="order-2 flex items-center gap-2.5 lg:order-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 md:flex">
              <Activity
                className={cn(
                  "h-3.5 w-3.5",
                  stats.activeJobs > 0
                    ? "text-indigo-600 animate-pulse"
                    : "text-emerald-600"
                )}
              />
              <span>
                {stats.activeJobs > 0
                  ? `${stats.activeJobs} Running`
                  : stats.awaitingApproval > 0
                  ? `${stats.awaitingApproval} Awaiting Review`
                  : "Idle"}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleAutopilot}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                autopilot?.enabled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              )}
              title="Toggle Hands-Free Auto-Pilot vs Manual Approval"
            >
              <Bot className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {autopilot?.enabled ? "Auto-Pilot ON" : "Manual Review"}
              </span>
              <span
                className={cn(
                  "flex h-3 w-5.5 items-center rounded-full p-0.5 transition-colors",
                  autopilot?.enabled
                    ? "justify-end bg-emerald-600"
                    : "justify-start bg-slate-300"
                )}
              >
                <span className="h-2 w-2 rounded-full bg-white" />
              </span>
            </button>

            <Button size="sm" variant="primary" onClick={handleRunAutoPilotNow}>
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Run Auto-Pilot</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8">
        {/* OVERVIEW TAB */}
        {activeTab === "overview" ? (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Campaigns & Runs
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Monitor autonomous topic discovery, video editing, MP4 exports, and distribution.
                </p>
              </div>
              <Button variant="primary" onClick={() => setActiveTab("create")}>
                <Plus className="h-4 w-4" />
                Create Video
              </Button>
            </div>

            {/* 4 Clean KPI Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total Videos</span>
                  <Film className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {stats.totalJobs}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {stats.activeJobs} active in queue
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Auto-Pilot Runs</span>
                  <Bot className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {stats.autonomousRuns}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Every {autopilot?.intervalMinutes ?? 60} mins
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Published Posts</span>
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {stats.totalPublishedPosts}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {stats.publishedJobs} jobs distributed
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Pending Queue</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <div className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {stats.awaitingApproval + stats.scheduledCount}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {stats.awaitingApproval} review · {stats.scheduledCount} scheduled
                </div>
              </Card>
            </div>

            {/* Clean Stepper for Selected Job */}
            {selectedJob ? (
              <Card className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Active Pipeline
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {selectedJob.topic}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {selectedJob.id} · {selectedJob.progress}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  {PIPELINE_STAGES.map((st, idx) => {
                    const currentIdx = PIPELINE_STAGES.indexOf(selectedJob.stage);
                    const isCurrent = selectedJob.stage === st;
                    const isDone =
                      selectedJob.stage === "PUBLISHED" ||
                      (currentIdx > idx && selectedJob.stage !== "FAILED");
                    return (
                      <div
                        key={st}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors",
                          isCurrent
                            ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                            : isDone
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                            : "border-slate-200/80 bg-slate-50/60 text-slate-400"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                            isCurrent
                              ? "bg-indigo-600 text-white"
                              : isDone
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-200 text-slate-500"
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate">{st}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ) : null}

            {/* Clean Full-Width Runs List */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recent Video Runs
                </h2>
                <span className="text-xs text-slate-500">
                  Click any row to inspect or open in Studio
                </span>
              </div>

              {jobs.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-sm text-slate-500">
                    No video runs yet. Create your first video or trigger an Auto-Pilot cycle.
                  </p>
                  <Button
                    className="mt-4"
                    variant="primary"
                    onClick={() => setActiveTab("create")}
                  >
                    <Plus className="h-4 w-4" />
                    Create New Video
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {jobs.map((job) => {
                    const isSelected = selectedJob?.id === job.id;
                    return (
                      <div
                        key={job.id}
                        onClick={() => setSelectedJobId(job.id)}
                        className={cn(
                          "flex flex-col gap-3 px-6 py-4 transition-colors cursor-pointer sm:flex-row sm:items-center sm:justify-between",
                          isSelected ? "bg-indigo-50/50" : "hover:bg-slate-50/80"
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {job.topic}
                            </span>
                            {job.autopilot ? (
                              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                                Auto-Pilot
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span className="font-mono text-[11px]">{job.id}</span>
                            <span>·</span>
                            <span>{job.format}</span>
                            <span>·</span>
                            <span className="font-medium text-slate-700">
                              {job.language === "hi" ? "हिंदी (HI)" : "EN"} · {job.targetDurationSec}s
                            </span>
                            <span>·</span>
                            <span className="capitalize">
                              {job.targetPlatforms.join(", ")}
                            </span>
                            {job.edl ? (
                              <>
                                <span>·</span>
                                <span className="text-indigo-600 font-medium">
                                  {job.edl.editedDurationSec}s (−{job.edl.removedSilenceSec}s cut)
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <StageBadge stage={job.stage} />
                          {job.stage === "AWAITING_APPROVAL" ? (
                            <Button
                              size="sm"
                              variant="emerald"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleApproveAndPublish(job.id);
                              }}
                            >
                              Approve
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedJobId(job.id);
                              setActiveTab("timeline");
                            }}
                          >
                            <Play className="h-3.5 w-3.5" />
                            Studio
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteJob(job.id);
                            }}
                            title="Delete job"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-rose-600" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Collapsible Engine Logs Drawer */}
            <Card className="overflow-hidden">
              <button
                type="button"
                onClick={() => setShowLogsConsole((v) => !v)}
                className="flex w-full items-center justify-between px-6 py-3.5 text-left transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
                  <Terminal className="h-4 w-4 text-slate-500" />
                  Live Engine Telemetry
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {recentLogs.length} events
                  </span>
                </div>
                {showLogsConsole ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>
              {showLogsConsole ? (
                <div className="border-t border-slate-200/80 bg-slate-50/70 p-4 font-mono text-xs leading-relaxed max-h-72 overflow-y-auto space-y-1.5">
                  {recentLogs.length === 0 ? (
                    <div className="text-slate-400">No telemetry recorded yet.</div>
                  ) : (
                    recentLogs.map((log) => (
                      <div key={log.id} className="flex gap-2.5">
                        <span className="shrink-0 text-slate-400">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-semibold",
                            log.level === "error"
                              ? "text-rose-600"
                              : log.level === "warn"
                              ? "text-amber-600"
                              : log.level === "engine"
                              ? "text-indigo-600"
                              : "text-emerald-600"
                          )}
                        >
                          [{log.stage}]
                        </span>
                        <span className="text-slate-700 break-words">
                          {log.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </Card>
          </div>
        ) : null}

        {/* CREATE NEW VIDEO TAB */}
        {activeTab === "create" ? (
          <div className="mx-auto max-w-3xl space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Create New Video
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Turn any topic or trending feed item into an animated storytelling short with AI voiceover and auto-captions.
              </p>
            </div>

            <Card className="p-6 sm:p-8">
              <form onSubmit={handleCreateJob} className="space-y-6">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-800">
                      Topic or Story Prompt
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !rssEnabled;
                        setRssEnabled(next);
                        if (next && rssTopics.length === 0) {
                          void handleFetchRss();
                        }
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                        rssEnabled
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      <Rss className="h-3.5 w-3.5" />
                      {rssEnabled ? "Hide Trending Feeds" : "Browse RSS Trends"}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="e.g., The best gadgets to make traveling easier this holiday season"
                    className={INPUT_CLASS}
                  />

                  {/* Expandable RSS Picker */}
                  {rssEnabled ? (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Flame className="h-3.5 w-3.5 text-amber-500" />
                          Trending Topics
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleFetchRss}
                          disabled={loadingRss}
                        >
                          <RefreshCw
                            className={cn(
                              "h-3 w-3",
                              loadingRss && "animate-spin"
                            )}
                          />
                          Refresh
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto">
                        {rssTopics.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setTopicInput(item.title);
                              setRssEnabled(false);
                            }}
                            className="rounded-lg border border-slate-200 bg-white p-3 text-left transition-colors hover:border-indigo-300 cursor-pointer"
                          >
                            <div className="line-clamp-2 text-xs font-semibold text-slate-800">
                              {item.title}
                            </div>
                            <div className="mt-1 text-[11px] text-indigo-600">
                              {item.source} →
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Aspect Format & Target Platforms */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Format
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "9:16", label: "9:16 Reel" },
                          { id: "16:9", label: "16:9 Wide" },
                          { id: "both", label: "Both" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFormatInput(opt.id)}
                          className={cn(
                            "rounded-xl border py-2 text-xs font-semibold transition-all cursor-pointer",
                            formatInput === opt.id
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Platforms
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["youtube", "tiktok", "instagram"] as SocialPlatform[]).map(
                        (plat) => {
                          const active = platformsInput.includes(plat);
                          return (
                            <button
                              key={plat}
                              type="button"
                              onClick={() => togglePlatform(plat)}
                              className={cn(
                                "rounded-xl border py-2 text-xs font-semibold capitalize transition-all cursor-pointer",
                                active
                                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              )}
                            >
                              {plat}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>

                {/* Voice Language & Video Length (Max 60s) */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Voice & Script Language
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "en", label: "English (US)" },
                          { id: "hi", label: "Hindi (हिंदी)" },
                        ] as const
                      ).map((lang) => (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => setLanguageInput(lang.id)}
                          className={cn(
                            "rounded-xl border py-2.5 text-xs font-semibold transition-all cursor-pointer",
                            languageInput === lang.id
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Video Length (Max 60s)
                      </label>
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {durationSecInput}s
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[15, 30, 45, 60].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setDurationSecInput(sec)}
                            className={cn(
                              "rounded-lg border py-1.5 text-xs font-semibold transition-all cursor-pointer",
                              durationSecInput === sec
                                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            )}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={60}
                        step={5}
                        value={durationSecInput}
                        onChange={(e) =>
                          setDurationSecInput(
                            Math.min(60, Math.max(10, Number(e.target.value) || 30))
                          )
                        }
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Visual Animation Style Selector */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Visual Animation Style
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveTab("styles")}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      Analyze Reference Folder →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {[...builtinStyles, ...customStyles.slice(0, 6)].map((st) => {
                      const isSelected = st.isBuiltin
                        ? animationStyleInput === st.styleKind && !styleProfileIdInput
                        : styleProfileIdInput === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleSelectStyleProfile(st)}
                          className={cn(
                            "rounded-xl border p-3 text-left transition-all cursor-pointer",
                            isSelected
                              ? "border-indigo-600 bg-indigo-50/75 ring-2 ring-indigo-500/15"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-slate-900">
                              {st.name}
                            </span>
                            <span className="flex shrink-0 items-center gap-1">
                              {[
                                st.palette.skyTop,
                                st.palette.ground,
                                st.palette.accent,
                              ].map((hex, i) => (
                                <span
                                  key={i}
                                  className="h-2.5 w-2.5 rounded-full border border-slate-300/60"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                            {st.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Audio, Grade, Quality */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Music Mood
                    </label>
                    <select
                      value={musicMoodInput}
                      onChange={(e) =>
                        setMusicMoodInput(e.target.value as MusicMood)
                      }
                      className={SELECT_CLASS}
                    >
                      <option value="energetic">Energetic (Ducked)</option>
                      <option value="ambient">Studio Ambient</option>
                      <option value="lofi">Lo-Fi Beat</option>
                      <option value="none">Voiceover Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Color Grade
                    </label>
                    <select
                      value={colorGradeInput}
                      onChange={(e) =>
                        setColorGradeInput(e.target.value as ColorGradePreset)
                      }
                      className={SELECT_CLASS}
                    >
                      <option value="cinematic_warm">Cinematic Warm</option>
                      <option value="neutral_punch">Neutral Punch</option>
                      <option value="cyber_neon">Cyber Neon</option>
                      <option value="noir_contrast">Noir Contrast</option>
                      <option value="none">Natural</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Render Quality
                    </label>
                    <select
                      value={qualityInput}
                      onChange={(e) =>
                        setQualityInput(e.target.value as QualityPreset)
                      }
                      className={SELECT_CLASS}
                    >
                      <option value="draft">Draft (Fast 540p)</option>
                      <option value="standard">Standard (1080p)</option>
                      <option value="high">High Studio (CRF 16)</option>
                    </select>
                  </div>
                </div>

                {/* Approval Mode Switch */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {runAutopilotInput
                        ? "Hands-Free Auto-Publish"
                        : "Pause for Manual Approval"}
                    </div>
                    <div className="text-xs text-slate-500">
                      {runAutopilotInput
                        ? "Automatically publishes once the MP4 render completes."
                        : "Holds in Studio preview before publishing."}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRunAutopilotInput((v) => !v)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      runAutopilotInput
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    )}
                  >
                    {runAutopilotInput ? "Auto-Publish ON" : "Manual Review"}
                  </button>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={creatingJob || !topicInput.trim()}
                  className="w-full"
                >
                  {creatingJob ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4" />
                  )}
                  {creatingJob
                    ? "Launching Autonomous Pipeline..."
                    : "Generate & Render Video"}
                </Button>
              </form>
            </Card>
          </div>
        ) : null}

        {/* STUDIO (TIMELINE & PREVIEW) TAB */}
        {activeTab === "timeline" ? (
          !selectedJob ? (
            <Card className="p-12 text-center text-sm text-slate-500">
              Select or create a video job first to preview and edit in Studio.
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Studio Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={selectedJob.id}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 max-w-sm shadow-2xs"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.topic.slice(0, 48)}
                      </option>
                    ))}
                  </select>
                  <StageBadge stage={selectedJob.stage} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                    {(
                      [
                        { id: "remotion", label: "Live Player" },
                        { id: "mp4", label: "Exported MP4" },
                        { id: "hyperframes", label: "HyperFrames" },
                        { id: "slideshow", label: "Slideshow" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPreviewMode(m.id)}
                        className={cn(
                          "rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                          previewMode === m.id
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                    {(["9:16", "16:9"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setPreviewFormat(fmt)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer",
                          previewFormat === fmt
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Balanced 2-Column Studio */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Player + Compact Timeline Strip */}
                <div className="space-y-5 lg:col-span-7">
                  <Card className="p-4">
                    {previewMode === "remotion" ? (
                      <LiveRemotionPreview
                        job={selectedJob}
                        overrides={draftOverrides}
                        previewFormat={previewFormat}
                      />
                    ) : previewMode === "mp4" ? (
                      selectedJob.outputs.renders.length > 0 ? (
                        <div className="flex justify-center rounded-2xl border border-slate-200 bg-slate-100/80 p-5">
                          <video
                            key={selectedJob.outputs.renders[0].relativePath}
                            src={`/api/storage/${
                              (
                                selectedJob.outputs.renders.find(
                                  (r) => r.format === previewFormat
                                ) ?? selectedJob.outputs.renders[0]
                              ).relativePath
                            }?t=${selectedJob.updatedAt}`}
                            controls
                            className="max-h-[520px] rounded-xl border border-slate-300 shadow-lg"
                          />
                        </div>
                      ) : (
                        <div className="p-12 text-center text-sm text-slate-500">
                          MP4 render in progress ({selectedJob.progress}%).
                        </div>
                      )
                    ) : previewMode === "hyperframes" ? (
                      selectedJob.outputs.hyperframesHtmlPath ? (
                        <div className="flex justify-center rounded-2xl border border-slate-200 bg-slate-100/80 p-5">
                          <iframe
                            title="HyperFrames Composition"
                            src={`/api/storage/${selectedJob.outputs.hyperframesHtmlPath}`}
                            className={
                              previewFormat === "9:16"
                                ? "h-[520px] w-[292px] rounded-xl border border-slate-300 bg-slate-950 shadow-lg"
                                : "h-[340px] w-full rounded-xl border border-slate-300 bg-slate-950 shadow-lg"
                            }
                          />
                        </div>
                      ) : (
                        <div className="p-12 text-center text-sm text-slate-500">
                          HyperFrames composition not generated yet.
                        </div>
                      )
                    ) : selectedJob.outputs.slideshowHtmlPath ? (
                      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-100/80 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-600">
                            Use ← / → to step fragments & slides · Press P for Presenter Notes
                          </span>
                          <a
                            href={`/api/storage/${selectedJob.outputs.slideshowHtmlPath}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            Open Presenter View
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        <iframe
                          title="HyperFrames Interactive Slideshow"
                          src={`/api/storage/${selectedJob.outputs.slideshowHtmlPath}`}
                          className="h-[360px] w-full rounded-xl border border-slate-300 bg-slate-950 shadow-lg"
                        />
                      </div>
                    ) : (
                      <div className="p-12 text-center text-sm text-slate-500">
                        Interactive slideshow deck not generated yet.
                      </div>
                    )}
                  </Card>

                  {/* Simplified Scene & Audio Strip */}
                  <Card className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900">
                        Story Scenes & AI Cuts
                      </h3>
                      {selectedJob.edl ? (
                        <span className="font-mono text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                          {selectedJob.edl.originalDurationSec}s →{" "}
                          {selectedJob.edl.editedDurationSec}s · −
                          {selectedJob.edl.removedSilenceSec}s cut
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(selectedJob.script?.scenes ?? []).map((sc) => (
                        <div
                          key={sc.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                            <span className="truncate">{sc.title}</span>
                            <span className="text-slate-500 font-mono">
                              {sc.durationSec}s
                            </span>
                          </div>
                          {sc.visuals ? (
                            <div className="mt-1 truncate text-[11px] text-indigo-600 font-medium">
                              {sc.visuals.characterRole} ·{" "}
                              {sc.visuals.environment.replace(/_/g, " ")} ·{" "}
                              {sc.visuals.prop.replace(/_/g, " ")}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>

                {/* Right: Clean Tabbed Inspector (Edit vs Exports) */}
                <div className="lg:col-span-5">
                  <Card className="overflow-hidden">
                    <div className="flex border-b border-slate-200 bg-slate-50/70 p-1.5">
                      <button
                        type="button"
                        onClick={() => setStudioPanelTab("edit")}
                        className={cn(
                          "flex-1 rounded-xl py-2 text-xs font-semibold transition-all cursor-pointer",
                          studioPanelTab === "edit"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        <SlidersHorizontal className="mr-1.5 inline h-3.5 w-3.5" />
                        Edit & Overrides
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioPanelTab("exports")}
                        className={cn(
                          "flex-1 rounded-xl py-2 text-xs font-semibold transition-all cursor-pointer",
                          studioPanelTab === "exports"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        <Video className="mr-1.5 inline h-3.5 w-3.5" />
                        Exports ({selectedJob.outputs.renders.length})
                      </button>
                    </div>

                    {studioPanelTab === "edit" ? (
                      <div className="p-5 space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-600">
                            0–3s Hook Title
                          </label>
                          <input
                            value={draftOverrides.hookTitle ?? ""}
                            onChange={(e) =>
                              setDraftOverrides((p) => ({
                                ...p,
                                hookTitle: e.target.value,
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-600">
                            Lower-Third Story Tag
                          </label>
                          <input
                            value={draftOverrides.lowerThirdTitle ?? ""}
                            onChange={(e) =>
                              setDraftOverrides((p) => ({
                                ...p,
                                lowerThirdTitle: e.target.value,
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-600">
                              <Palette className="mr-1 inline h-3 w-3" />
                              Animation Style
                            </label>
                            <select
                              value={draftOverrides.animationStyle ?? "auto_story"}
                              onChange={(e) => {
                                const nextStyle = e.target.value as AnimationStyleId;
                                const matchPreset = builtinStyles.find(
                                  (s) => s.styleKind === nextStyle
                                );
                                setDraftOverrides((p) => ({
                                  ...p,
                                  animationStyle: nextStyle,
                                  styleProfile: matchPreset ?? null,
                                  captionStyle:
                                    matchPreset?.typography.captionVariant ??
                                    p.captionStyle,
                                }));
                              }}
                              className={SELECT_CLASS}
                            >
                              <option value="auto_story">Instagram Story Reel</option>
                              <option value="paper_cutout">Paper-Cut Moral Story</option>
                              <option value="3d_clay">3D Clay Stop-Motion</option>
                              <option value="cartoon_90s">90s Retro Cartoon</option>
                              <option value="comic_3d">Comic Book 3D Pop</option>
                              <option value="rubber_hose">1930s Rubber Hose</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-600">
                              <Music className="mr-1 inline h-3 w-3" />
                              Music Mood
                            </label>
                            <select
                              value={draftOverrides.musicMood ?? "energetic"}
                              onChange={(e) =>
                                setDraftOverrides((p) => ({
                                  ...p,
                                  musicMood: e.target.value as MusicMood,
                                }))
                              }
                              className={SELECT_CLASS}
                            >
                              <option value="energetic">Energetic</option>
                              <option value="ambient">Ambient</option>
                              <option value="lofi">Lo-Fi</option>
                              <option value="none">None</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-600">
                              Color Grade
                            </label>
                            <select
                              value={
                                draftOverrides.colorGrade ?? "cinematic_warm"
                              }
                              onChange={(e) =>
                                setDraftOverrides((p) => ({
                                  ...p,
                                  colorGrade: e.target
                                    .value as ColorGradePreset,
                                }))
                              }
                              className={SELECT_CLASS}
                            >
                              <option value="cinematic_warm">Cinematic Warm</option>
                              <option value="neutral_punch">Neutral Punch</option>
                              <option value="cyber_neon">Cyber Neon</option>
                              <option value="noir_contrast">Noir Contrast</option>
                              <option value="none">None</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-600">
                              Caption Style
                            </label>
                            <select
                              value={draftOverrides.captionStyle ?? "bold_pop"}
                              onChange={(e) =>
                                setDraftOverrides((p) => ({
                                  ...p,
                                  captionStyle: e.target
                                    .value as CaptionStyleVariant,
                                }))
                              }
                              className={SELECT_CLASS}
                            >
                              <option value="bold_pop">Bold Pop</option>
                              <option value="torn_paper">Torn Paper Strip</option>
                              <option value="comic_outline">Comic Outline</option>
                              <option value="neon_pill">Neon Pill</option>
                              <option value="minimal_clean">Minimal Clean</option>
                            </select>
                          </div>

                          <div className="col-span-2">
                            <label className="mb-1.5 block text-xs font-medium text-slate-600">
                              Export Quality
                            </label>
                            <select
                              value={draftOverrides.quality ?? "standard"}
                              onChange={(e) =>
                                setDraftOverrides((p) => ({
                                  ...p,
                                  quality: e.target.value as QualityPreset,
                                }))
                              }
                              className={SELECT_CLASS}
                            >
                              <option value="draft">Draft</option>
                              <option value="standard">Standard 1080p</option>
                              <option value="high">High CRF 16</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-600">
                            Captions Transcript
                          </label>
                          <textarea
                            rows={3}
                            value={captionTextDraft}
                            onChange={(e) => setCaptionTextDraft(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="flex flex-col gap-2.5 pt-2">
                          <Button
                            variant="secondary"
                            disabled={rerendering}
                            onClick={handleReRender}
                            className="w-full"
                          >
                            {rerendering ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RefreshCw className="h-4 w-4" />
                            )}
                            Save & Re-Render MP4
                          </Button>
                          <Button
                            variant="emerald"
                            disabled={
                              publishingNow ||
                              selectedJob.outputs.renders.length === 0
                            }
                            onClick={() => handleApproveAndPublish(selectedJob.id)}
                            className="w-full"
                          >
                            {publishingNow ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                            Approve & Publish Now
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-5 space-y-3">
                        {selectedJob.outputs.renders.length === 0 ? (
                          <p className="py-8 text-center text-sm text-slate-500">
                            Rendering in progress ({selectedJob.progress}%)...
                          </p>
                        ) : (
                          selectedJob.outputs.renders.map((r) => (
                            <div
                              key={r.fileName}
                              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                            >
                              <div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {r.fileName}{" "}
                                  <span className="text-indigo-600">
                                    ({r.format})
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500">
                                  {r.width}×{r.height} · {r.fps}fps ·{" "}
                                  {r.durationSec}s · {formatBytes(r.sizeBytes)}
                                </div>
                              </div>
                              <a
                                href={`/api/storage/${r.relativePath}?download=1`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download
                              </a>
                            </div>
                          ))
                        )}

                        <div className="flex flex-wrap gap-2 pt-2">
                          {selectedJob.outputs.captionsSrtPath ? (
                            <a
                              href={`/api/storage/${selectedJob.outputs.captionsSrtPath}?download=1`}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              captions.srt
                            </a>
                          ) : null}
                          {selectedJob.outputs.thumbnailPath ? (
                            <a
                              href={`/api/storage/${selectedJob.outputs.thumbnailPath}?download=1`}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              thumbnail.jpg
                            </a>
                          ) : null}
                          {selectedJob.outputs.slideshowHtmlPath ? (
                            <a
                              href={`/api/storage/${selectedJob.outputs.slideshowHtmlPath}`}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                            >
                              Present Slideshow ↗
                            </a>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            </div>
          )
        ) : null}

        {/* REFERENCE LAB & STYLE PROFILES TAB */}
        {activeTab === "styles" ? (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Reference Video Analyzer & Animation Styles
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Scan your reference video folder to inspect visual medium (Paper Art, 3D Clay, 90s Cartoon), cut cadence, motion feel, and LUFS audio balance.
                </p>
              </div>
            </div>

            <Card className="p-6 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Reference Folder Path
                  </label>
                  <div className="relative">
                    <FolderOpen className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      value={refFolderInput}
                      onChange={(e) => setRefFolderInput(e.target.value)}
                      placeholder="reference videos"
                      className={cn(INPUT_CLASS, "pl-10 font-mono text-xs")}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  size="lg"
                  disabled={analyzingStyles}
                  onClick={handleAnalyzeReferenceFolder}
                >
                  {analyzingStyles ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {analyzingStyles
                    ? "Analyzing Visuals, Audio & Motion..."
                    : "Analyze Reference Folder"}
                </Button>
              </div>

              {analysisUsedVision !== null ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 font-semibold text-indigo-700">
                    {analysisUsedVision
                      ? "Gemini Vision + FFmpeg Cut/LUFS Engine"
                      : "FFmpeg Telemetry + Local Heuristic Engine"}
                  </span>
                  {analysisNotes.map((n, idx) => (
                    <span key={idx} className="text-amber-700">
                      {n}
                    </span>
                  ))}
                </div>
              ) : null}
            </Card>

            {/* Per-Video Multimodal Breakdown */}
            {lastBreakdowns.length > 0 ? (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Reference Video Breakdown ({lastBreakdowns.length})
                </h2>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {lastBreakdowns.map((vid, idx) => (
                    <Card key={`${vid.fileName}-${idx}`} className="overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-12">
                        {vid.previewImageRel ? (
                          <div className="sm:col-span-4 bg-slate-950 flex items-center justify-center p-2">
                            <img
                              src={`/api/storage/${vid.previewImageRel}`}
                              alt={vid.mediumLabel}
                              className="max-h-60 w-full rounded-lg object-contain"
                            />
                          </div>
                        ) : null}
                        <div
                          className={cn(
                            "p-5 space-y-3",
                            vid.previewImageRel ? "sm:col-span-8" : "sm:col-span-12"
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                                <Palette className="h-3 w-3" />
                                {vid.mediumLabel}
                              </span>
                              <h3 className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-1">
                                {vid.fileName}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1">
                              {vid.dominantColors.map((hex, cIdx) => (
                                <span
                                  key={cIdx}
                                  title={hex}
                                  className="h-4 w-4 rounded-full border border-slate-300"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 font-mono text-[11px] text-slate-600">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              {vid.width}×{vid.height} · {vid.fps}fps
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              {vid.durationSec}s · {vid.cutCount} cuts (avg {vid.avgShotSec}s)
                            </span>
                            <span className="rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5">
                              <Volume2 className="mr-1 inline h-3 w-3" />
                              {vid.loudnessLufs} LUFS
                            </span>
                          </div>

                          <div className="space-y-1.5 text-xs text-slate-600">
                            <div>
                              <strong className="text-slate-800">Visual Style:</strong>{" "}
                              {vid.visualSummary}
                            </div>
                            <div>
                              <strong className="text-slate-800">Motion & Cuts:</strong>{" "}
                              {vid.motionSummary}
                            </div>
                            <div>
                              <strong className="text-slate-800">Audio:</strong>{" "}
                              {vid.audioSummary}
                            </div>
                            <div>
                              <strong className="text-slate-800">Captions:</strong>{" "}
                              {vid.captionStyleDetected}
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Extracted + Built-in Style Presets */}
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ready-to-Render Animation Style Presets
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[...customStyles, ...builtinStyles].map((st) => (
                  <Card key={st.id} className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-600">
                          {st.isBuiltin ? "Built-In Style" : "Extracted Reference"}
                        </span>
                        <div className="flex items-center gap-1">
                          {[
                            st.palette.skyTop,
                            st.palette.skyMid,
                            st.palette.ground,
                            st.palette.accent,
                            st.palette.highlightWord,
                          ].map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full border border-slate-300"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {st.name}
                      </h3>
                      <p className="text-xs text-slate-500">{st.tagline}</p>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-slate-600">
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          {st.motion.steppedMotion
                            ? `Stepped ${st.motion.cadenceFps}fps`
                            : `${st.motion.cadenceFps}fps Smooth`}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          {st.typography.captionVariant.replace("_", " ")}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          {st.audioProfile.targetLufs} LUFS
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          handleSelectStyleProfile(st);
                          setActiveTab("create");
                        }}
                      >
                        Use Style in Create
                      </Button>
                      {!st.isBuiltin ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteCustomStyle(st.id)}
                          title="Delete saved reference profile"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* PUBLISHING & SCHEDULER TAB */}
        {activeTab === "publishing" ? (
          <div className="space-y-8">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Publishing & Scheduler
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage AI-generated metadata, schedule staggered drip-feed posts, and inspect distribution logs.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="p-6 lg:col-span-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Metadata & Thumbnail
                </h2>
                {selectedJob?.metadata ? (
                  <>
                    {selectedJob.outputs.thumbnailPath ? (
                      <img
                        src={`/api/storage/${selectedJob.outputs.thumbnailPath}`}
                        alt="Extracted video thumbnail"
                        className="h-48 w-full rounded-xl border border-slate-200 object-cover"
                      />
                    ) : null}
                    <div className="text-sm font-bold text-slate-900">
                      {selectedJob.metadata.title}
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {selectedJob.metadata.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedJob.metadata.hashtags.map((h) => (
                        <span
                          key={h}
                          className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">
                    Select a completed video job to view metadata.
                  </p>
                )}
              </Card>

              <Card className="p-6 lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
                    <CalendarClock className="h-4.5 w-4.5 text-indigo-600" />
                    Drip-Feed Scheduler
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await fetch("/api/publishing", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "dispatch_due" }),
                      });
                      await refreshPublishing();
                      notify("Checked and dispatched due scheduled posts.");
                    }}
                  >
                    Dispatch Due
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      First Drip Time
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduleDateTime}
                      onChange={(e) => setScheduleDateTime(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Stagger (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={72}
                      value={scheduleStaggerHours}
                      onChange={(e) =>
                        setScheduleStaggerHours(Number(e.target.value) || 4)
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <Button
                  variant="primary"
                  disabled={!selectedJob || selectedJob.outputs.renders.length === 0}
                  onClick={handleScheduleDrip}
                >
                  Schedule Across Platforms
                </Button>

                <div className="space-y-2 max-h-44 overflow-y-auto pt-1">
                  {scheduledPosts.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold capitalize text-slate-900">
                          {sp.platform}
                        </span>{" "}
                        ·{" "}
                        <span className="text-slate-500">
                          {new Date(sp.scheduledFor).toLocaleString()}
                        </span>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                        {sp.status}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <Card className="overflow-hidden">
              <div className="border-b border-slate-200/80 px-6 py-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Publishing History
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Platform</th>
                      <th className="px-6 py-3 font-semibold">Title</th>
                      <th className="px-6 py-3 font-semibold">Mode</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                      <th className="px-6 py-3 font-semibold">Link</th>
                      <th className="px-6 py-3 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {publishingRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-8 text-center text-slate-500"
                        >
                          No publishing records yet.
                        </td>
                      </tr>
                    ) : (
                      publishingRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5 font-semibold capitalize text-slate-900">
                            {rec.platform}
                          </td>
                          <td className="px-6 py-3.5 max-w-xs truncate text-slate-700">
                            {rec.title}
                          </td>
                          <td className="px-6 py-3.5 font-mono text-slate-500">
                            {rec.mode}
                          </td>
                          <td className="px-6 py-3.5">
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase",
                                rec.status === "published"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              )}
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            {rec.postUrl ? (
                              <a
                                href={rec.postUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                              >
                                View
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-rose-600">{rec.error}</span>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-slate-500">
                            {new Date(
                              rec.publishedAt || rec.createdAt
                            ).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        ) : null}

        {/* SETTINGS & DIAGNOSTICS TAB */}
        {activeTab === "settings" ? (
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Settings & Environment
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Configure API keys in .env.local and verify media engine binaries.
                </p>
              </div>

              <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                {(
                  [
                    { id: "keys", label: "AI & Voice Keys" },
                    { id: "social", label: "Social & Runtime" },
                    { id: "diagnostics", label: "Engine Health" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSettingsSubTab(t.id)}
                    className={cn(
                      "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      settingsSubTab === t.id
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {settingsSubTab === "diagnostics" ? (
              <Card className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
                    <Cpu className="h-4.5 w-4.5 text-indigo-600" />
                    Core Media & Broker Binaries
                  </div>
                  <Button size="sm" variant="secondary" onClick={refreshSettings}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-Scan
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {diagnostics.map((d) => (
                    <div
                      key={d.name}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900">
                          {d.name}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10px] font-semibold border",
                            d.available
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          )}
                        >
                          {d.available ? "READY" : "MISSING"}
                        </span>
                      </div>
                      <div className="mt-1.5 truncate font-mono text-[11px] text-indigo-600">
                        {d.versionOrPath}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {d.details}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <Card className="p-6">
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-indigo-600" />
                      <span className="font-display text-base font-semibold text-slate-900">
                        {settingsSubTab === "keys"
                          ? "LLM & Voice Provider Keys"
                          : "Publishing Channels & Browser Runtime"}
                      </span>
                    </div>
                    <Button type="submit" disabled={savingEnv}>
                      {savingEnv ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Save Changes
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {(settingsSubTab === "keys"
                      ? apiKeyEntries
                      : socialAndRuntimeEntries
                    ).map((entry) => (
                      <div
                        key={entry.key}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                      >
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-900">
                            {entry.label}
                          </label>
                          <span className="font-mono text-[10px] text-slate-400">
                            {entry.key}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {entry.description}
                        </p>
                        <input
                          type={entry.secret ? "password" : "text"}
                          value={envDraft[entry.key] ?? ""}
                          onChange={(e) =>
                            setEnvDraft((prev) => ({
                              ...prev,
                              [entry.key]: e.target.value,
                            }))
                          }
                          placeholder={
                            entry.secret
                              ? entry.isSet
                                ? `Configured (${entry.maskedValue}) — leave blank to keep`
                                : "Paste key..."
                              : "Value..."
                          }
                          className={cn(INPUT_CLASS, "mt-2.5 text-xs py-2")}
                        />
                      </div>
                    ))}
                  </div>
                </form>
              </Card>
            )}
          </div>
        ) : null}
      </main>

      {/* Clean Light Toast */}
      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-lg shadow-slate-900/10">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
