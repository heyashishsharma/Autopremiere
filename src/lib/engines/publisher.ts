import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  appendJobLog,
  createPublishingRecord,
  createScheduledPost,
  listScheduledPosts,
  updateScheduledPostStatus,
  getJobById,
} from "../db";
import { getEnvValue } from "../env";
import { resolveChromePath, resolvePythonBin } from "../binaries";
import { resolveStoragePath } from "../storage";
import type {
  PublishMode,
  PublishingRecord,
  SocialPlatform,
  VideoJob,
} from "../types";

const execFileAsync = promisify(execFile);

async function publishViaOfficialApi(
  platform: SocialPlatform,
  job: VideoJob,
  videoAbsPath: string
): Promise<{ externalId: string; postUrl: string; payload: unknown }> {
  const title = job.metadata?.title || job.topic;
  const description = job.metadata?.description || job.topic;

  if (platform === "youtube") {
    const clientId = getEnvValue("YOUTUBE_CLIENT_ID");
    const clientSecret = getEnvValue("YOUTUBE_CLIENT_SECRET");
    const refreshToken = getEnvValue("YOUTUBE_REFRESH_TOKEN");
    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error(
        "YouTube OAuth credentials (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN) are missing in Settings."
      );
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!tokenRes.ok) {
      throw new Error(`YouTube OAuth refresh failed (${tokenRes.status})`);
    }
    const tokenData = (await tokenRes.json()) as { access_token: string };
    const stat = fs.statSync(videoAbsPath);

    const initRes = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Length": String(stat.size),
          "X-Upload-Content-Type": "video/mp4",
        },
        body: JSON.stringify({
          snippet: {
            title: title.slice(0, 100),
            description,
            tags: job.metadata?.tags ?? ["shorts", "ai"],
            categoryId: "28",
          },
          status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
        }),
      }
    );

    const uploadUrl = initRes.headers.get("location");
    if (!initRes.ok || !uploadUrl) {
      throw new Error(`YouTube resumable upload init failed (${initRes.status})`);
    }

    const fileBuf = fs.readFileSync(videoAbsPath);
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(fileBuf.byteLength),
      },
      body: fileBuf,
    });
    if (!uploadRes.ok) {
      throw new Error(`YouTube upload PUT failed (${uploadRes.status})`);
    }
    const uploaded = (await uploadRes.json()) as { id: string };
    return {
      externalId: uploaded.id,
      postUrl: `https://youtube.com/shorts/${uploaded.id}`,
      payload: uploaded,
    };
  }

  if (platform === "tiktok") {
    const token = getEnvValue("TIKTOK_ACCESS_TOKEN");
    if (!token) {
      throw new Error("TIKTOK_ACCESS_TOKEN is missing in Settings.");
    }
    const stat = fs.statSync(videoAbsPath);
    const initRes = await fetch(
      "https://open.tiktokapis.com/v2/post/publish/video/init/",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          post_info: {
            title: title.slice(0, 150),
            privacy_level: "PUBLIC_TO_EVERYONE",
          },
          source_info: {
            source: "FILE_UPLOAD",
            video_size: stat.size,
            chunk_size: stat.size,
            total_chunk_count: 1,
          },
        }),
      }
    );
    const data = (await initRes.json()) as {
      data?: { publish_id?: string; upload_url?: string };
      error?: { message?: string };
    };
    if (!initRes.ok || !data.data?.upload_url) {
      throw new Error(data.error?.message || `TikTok API failed (${initRes.status})`);
    }
    const buf = fs.readFileSync(videoAbsPath);
    await fetch(data.data.upload_url, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": `bytes 0-${buf.byteLength - 1}/${buf.byteLength}`,
      },
      body: buf,
    });
    const publishId = data.data.publish_id || crypto.randomUUID();
    return {
      externalId: publishId,
      postUrl: `https://www.tiktok.com/@autopremiere/video/${publishId}`,
      payload: data,
    };
  }

  // Instagram Reels Graph API
  const igToken = getEnvValue("INSTAGRAM_ACCESS_TOKEN");
  const igUserId = getEnvValue("INSTAGRAM_IG_USER_ID");
  if (!igToken || !igUserId) {
    throw new Error(
      "INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_IG_USER_ID are required for Instagram API publishing."
    );
  }
  const appUrl = getEnvValue("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  const publicVideoUrl = `${appUrl}/api/storage/${job.outputs.renders[0]?.relativePath}`;
  const containerRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        media_type: "REELS",
        video_url: publicVideoUrl,
        caption: `${title}\n\n${(job.metadata?.hashtags ?? []).join(" ")}`,
        access_token: igToken,
      }),
    }
  );
  const containerData = (await containerRes.json()) as { id?: string; error?: { message?: string } };
  if (!containerRes.ok || !containerData.id) {
    throw new Error(containerData.error?.message || "Instagram container creation failed");
  }
  const publishRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: containerData.id,
        access_token: igToken,
      }),
    }
  );
  const publishData = (await publishRes.json()) as { id?: string; error?: { message?: string } };
  if (!publishRes.ok || !publishData.id) {
    throw new Error(publishData.error?.message || "Instagram media publish failed");
  }
  return {
    externalId: publishData.id,
    postUrl: `https://www.instagram.com/reel/${publishData.id}/`,
    payload: publishData,
  };
}

async function publishViaBrowserOrDryRun(
  platform: SocialPlatform,
  mode: PublishMode,
  job: VideoJob,
  videoAbsPath: string
): Promise<{ externalId: string; postUrl: string; payload: unknown }> {
  const pythonBin = resolvePythonBin();
  const brokerScript = path.join(
    process.cwd(),
    "python",
    "broker",
    "publish_browser.py"
  );
  const cfgPath = path.join(
    path.dirname(videoAbsPath),
    `broker_${platform}_${Date.now()}.json`
  );
  const title = job.metadata?.title || job.topic;
  const description = job.metadata?.description || job.topic;

  fs.writeFileSync(
    cfgPath,
    JSON.stringify({
      platform,
      mode,
      videoPath: videoAbsPath,
      title,
      description,
      hashtags: job.metadata?.hashtags ?? [],
      userDataDir: getEnvValue("BROWSER_USER_DATA_DIR", "./data/browser-profile"),
      headless: getEnvValue("BROWSER_HEADLESS", "true") !== "false",
      chromePath: resolveChromePath(),
    }),
    "utf8"
  );

  try {
    const { stdout } = await execFileAsync(
      pythonBin,
      [brokerScript, "--config", cfgPath],
      { timeout: 35000 }
    );
    const parsed = JSON.parse(stdout.trim()) as {
      ok: boolean;
      externalId?: string;
      postUrl?: string;
      payload?: unknown;
      error?: string;
    };
    if (!parsed.ok) {
      throw new Error(parsed.error || "Browser broker returned failure");
    }
    return {
      externalId: parsed.externalId || `ap_${platform}_${Date.now()}`,
      postUrl: parsed.postUrl || `https://${platform}.com`,
      payload: parsed.payload ?? parsed,
    };
  } finally {
    if (fs.existsSync(cfgPath)) fs.unlinkSync(cfgPath);
  }
}

export async function publishJobToPlatforms(
  job: VideoJob,
  platforms: SocialPlatform[],
  modeOverride?: PublishMode
): Promise<PublishingRecord[]> {
  const primaryRender = job.outputs.renders[0];
  if (!primaryRender) {
    throw new Error("No rendered MP4 artifact found for publishing.");
  }
  const videoAbsPath = resolveStoragePath(primaryRender.relativePath);
  if (!fs.existsSync(videoAbsPath)) {
    throw new Error(`Rendered file missing at ${videoAbsPath}`);
  }

  const mode =
    modeOverride ||
    (getEnvValue("PUBLISH_MODE", "dry_run") as PublishMode) ||
    "dry_run";
  const results: PublishingRecord[] = [];

  for (const platform of platforms) {
    const recordId = `pub_${crypto.randomUUID().slice(0, 12)}`;
    const title = job.metadata?.title || job.topic;
    try {
      appendJobLog(
        job.id,
        "PUBLISHING",
        "engine",
        `Dispatching to ${platform.toUpperCase()} via ${mode} broker...`
      );

      const res =
        mode === "api"
          ? await publishViaOfficialApi(platform, job, videoAbsPath)
          : await publishViaBrowserOrDryRun(platform, mode, job, videoAbsPath);

      const record = createPublishingRecord({
        id: recordId,
        jobId: job.id,
        platform,
        mode,
        status: "published",
        title,
        postUrl: res.postUrl,
        externalId: res.externalId,
        thumbnailPath: job.outputs.thumbnailPath ?? null,
        responseJson: JSON.stringify(res.payload),
        publishedAt: new Date().toISOString(),
      });
      results.push(record);

      appendJobLog(
        job.id,
        "PUBLISHING",
        "info",
        `Published to ${platform}: ${res.postUrl}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Publishing failed";
      const record = createPublishingRecord({
        id: recordId,
        jobId: job.id,
        platform,
        mode,
        status: "failed",
        title,
        thumbnailPath: job.outputs.thumbnailPath ?? null,
        error: msg,
      });
      results.push(record);
      appendJobLog(job.id, "PUBLISHING", "error", `${platform} failed: ${msg}`);
    }
  }

  return results;
}

export function scheduleJobDripPosts(
  job: VideoJob,
  platforms: SocialPlatform[],
  startAtIso: string,
  staggerHours = 4
) {
  const startMs = new Date(startAtIso).getTime() || Date.now();
  const created = platforms.map((platform, idx) => {
    const scheduledFor = new Date(
      startMs + idx * staggerHours * 3600 * 1000
    ).toISOString();
    return createScheduledPost({
      id: `sched_${crypto.randomUUID().slice(0, 12)}`,
      jobId: job.id,
      platform,
      scheduledFor,
      status: "pending",
      title: job.metadata?.title || job.topic,
      hashtags: job.metadata?.hashtags ?? [],
    });
  });
  return created;
}

export async function dispatchDueScheduledPosts(): Promise<number> {
  const all = listScheduledPosts();
  const now = Date.now();
  let dispatched = 0;

  for (const item of all) {
    if (item.status !== "pending") continue;
    if (new Date(item.scheduledFor).getTime() > now) continue;

    const job = getJobById(item.jobId);
    if (!job || job.outputs.renders.length === 0) {
      updateScheduledPostStatus(item.id, "failed");
      continue;
    }

    updateScheduledPostStatus(item.id, "dispatched");
    const recs = await publishJobToPlatforms(job, [item.platform]);
    const ok = recs.some((r) => r.status === "published");
    updateScheduledPostStatus(item.id, ok ? "published" : "failed");
    dispatched++;
  }

  return dispatched;
}
