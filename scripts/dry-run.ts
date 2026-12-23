import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createJob, getJobById, getJobLogs, listPublishingRecords } from "../src/lib/db";
import { processVideoJob } from "../src/lib/worker/pipeline";
import { resolveStoragePath } from "../src/lib/storage";

async function main() {
  const rawArgs = process.argv.slice(2);
  let language: "en" | "hi" = "en";
  let targetDurationSec = 30;
  let animationStyle: "auto_story" | "paper_cutout" | "3d_clay" | "cartoon_90s" | "comic_3d" | "rubber_hose" = "auto_story";
  const topicParts: string[] = [];

  for (let i = 0; i < rawArgs.length; i++) {
    if (rawArgs[i] === "--lang" && rawArgs[i + 1]) {
      language = rawArgs[++i] === "hi" ? "hi" : "en";
    } else if (rawArgs[i] === "--duration" && rawArgs[i + 1]) {
      targetDurationSec = Math.min(
        60,
        Math.max(10, Number(rawArgs[++i]) || 30)
      );
    } else if (rawArgs[i] === "--style" && rawArgs[i + 1]) {
      const candidate = rawArgs[++i];
      if (
        candidate === "paper_cutout" ||
        candidate === "3d_clay" ||
        candidate === "cartoon_90s" ||
        candidate === "comic_3d" ||
        candidate === "rubber_hose" ||
        candidate === "auto_story"
      ) {
        animationStyle = candidate;
      }
    } else {
      topicParts.push(rawArgs[i]);
    }
  }

  const topic =
    topicParts.join(" ").trim() ||
    "How Autonomous AI Video Engines Edit and Publish Shorts 24/7";

  const jobId = `dryrun_${crypto.randomUUID().slice(0, 8)}`;
  console.log(`\n=== Autopremiere End-to-End Dry Run ===`);
  console.log(`Job ID   : ${jobId}`);
  console.log(`Topic    : ${topic}`);
  console.log(`Language : ${language}`);
  console.log(`Duration : <= ${targetDurationSec}s`);
  console.log(`Style    : ${animationStyle}`);

  createJob({
    id: jobId,
    topic,
    sourceType: "manual",
    autopilot: true,
    approvalRequired: false,
    format: "9:16",
    language,
    targetDurationSec,
    animationStyle,
    targetPlatforms: ["youtube", "tiktok", "instagram"],
    quality: "draft",
    musicMood: "energetic",
    colorGrade: "cinematic_warm",
  });

  await processVideoJob(jobId);

  const job = getJobById(jobId);
  if (!job) {
    throw new Error("Job vanished from SQLite");
  }

  console.log(`\nFinal Stage : ${job.stage} (${job.progress}%)`);
  if (job.error) {
    console.log(`Error       : ${job.error}`);
  }

  if (job.edl) {
    console.log(
      `video-use   : original=${job.edl.originalDurationSec}s -> edited=${job.edl.editedDurationSec}s, silenceCut=${job.edl.removedSilenceSec}s, fillersRemoved=${job.edl.removedFillerCount}, captions=${job.edl.captions.length} words`
    );
  }

  for (const r of job.outputs.renders) {
    const abs = resolveStoragePath(r.relativePath);
    const exists = fs.existsSync(abs);
    console.log(
      `Render MP4  : ${r.fileName} (${r.width}x${r.height} @ ${r.fps}fps, ${r.durationSec}s, ${(
        r.sizeBytes / 1024
      ).toFixed(1)} KB, engine=${r.engine}) exists=${exists} -> ${abs}`
    );
    if (!exists || r.sizeBytes < 10000) {
      throw new Error(`Invalid rendered MP4 at ${abs}`);
    }
  }

  if (job.outputs.thumbnailPath) {
    const thumbAbs = resolveStoragePath(job.outputs.thumbnailPath);
    console.log(`Thumbnail   : ${thumbAbs} exists=${fs.existsSync(thumbAbs)}`);
  }

  if (job.outputs.hyperframesHtmlPath) {
    const hfAbs = resolveStoragePath(job.outputs.hyperframesHtmlPath);
    console.log(`HyperFrames : ${hfAbs} exists=${fs.existsSync(hfAbs)}`);
  }

  const pubs = listPublishingRecords(20).filter((p) => p.jobId === jobId);
  console.log(`Publishing  : ${pubs.length} platform record(s)`);
  for (const p of pubs) {
    console.log(`  - [${p.platform}] ${p.status} (${p.mode}) -> ${p.postUrl}`);
  }

  const logs = getJobLogs(jobId);
  console.log(`Pipeline Log Entries: ${logs.length}`);
  if (job.stage !== "PUBLISHED") {
    throw new Error(`Expected PUBLISHED stage, got ${job.stage}: ${job.error}`);
  }

  console.log("\nDRY-RUN PASSED SUCCESSFULLY!\n");
}

main().catch((err) => {
  console.error("DRY-RUN FAILED:", err);
  process.exit(1);
});
