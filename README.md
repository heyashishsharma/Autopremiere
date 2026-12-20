# Autopremiere

Autonomous full-stack AI video creation, editing, rendering, and publishing studio powered by **Next.js (App Router)**, **HyperFrames**, **Remotion**, **FFmpeg**, **Python `video-use`**, **SQLite (`node:sqlite`)**, and **Browser-Use**.

## Architecture & Engines

- **Autonomous Creation (`src/lib/engines/`)**:
  - `rss.ts`: Live RSS/Atom trend ingestion + curated fallback pool.
  - `script.ts`: LLM orchestration (OpenAI or local deterministic synthesizer) producing 0–3s hooks, lower-thirds, multi-scene storyboards, and SEO metadata.
  - `tts.ts`: ElevenLabs (`/with-timestamps`), OpenAI TTS, and zero-dependency local PCM WAV speech-cadence + background music synthesis (`energetic`, `ambient`, `lofi`).
  - `hyperframes.ts`: Generates HyperFrames compositions (`@hyperframes/core` + `@hyperframes/sdk` `openComposition`) and validates via `hyperframes lint`.
- **AI Editing (`python/video_use/processor.py`, `src/lib/engines/video-use.ts`)**:
  - FFmpeg `silencedetect` + filler-word (`umm`, `uh`, `er`) removal with 25–30ms `afade` cut crossfades.
  - Timestamp remapping for dynamic 2-word highlight captions (`.ass` & `.srt`).
  - Sidechain audio ducking (`sidechaincompress`) + EBU R128 loudness normalization (`loudnorm=-14 LUFS`).
- **Render & Export (`src/remotion/`, `src/lib/engines/renderer.ts`)**:
  - Interactive live browser preview via `@remotion/player`.
  - Background 30 fps H.264 MP4 rendering via `@remotion/bundler` + `@remotion/renderer` (with automatic FFmpeg + ASS burn-in fallback) for `9:16` (`1080x1920`) and `16:9` (`1920x1080`), plus thumbnail frame extraction.
- **Autonomous Publishing & Auto-Pilot (`src/lib/engines/publisher.ts`, `src/lib/worker/pipeline.ts`)**:
  - Supports `dry_run`, `browser_use` (`python/broker/publish_browser.py`), and official APIs (YouTube Data API v3, TikTok Content Posting API, Instagram Reels Graph API).
  - Drip-feed calendar scheduler (`scheduled_posts`) + persistent Auto-Pilot cron loop.

## Quick Start

1. Copy `.env.example` to `.env.local` (or configure API keys directly in the **Settings & .env** UI tab).
2. Run the end-to-end dry-run verification:
   ```bash
   npm run dry-run
   ```
3. Start the web studio & background pipeline:
   ```bash
   npm run dev
   ```
   Optionally run the standalone queue worker in a second terminal:
   ```bash
   npm run worker
   ```
4. Launch Remotion Studio directly on the video compositions:
   ```bash
   npm run remotion:studio
   ```
