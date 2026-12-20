import fs from "node:fs";
import path from "node:path";
import { getEnvValue } from "./env";

export function getStorageRoot(): string {
  const configured = getEnvValue("AUTOPREMIERE_STORAGE_DIR", "./storage");
  const abs = path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
  fs.mkdirSync(abs, { recursive: true });
  return abs;
}

export function getDataRoot(): string {
  const abs = path.join(process.cwd(), "data");
  fs.mkdirSync(abs, { recursive: true });
  return abs;
}

export interface JobWorkspace {
  root: string;
  audioDir: string;
  mediaDir: string;
  hyperframesDir: string;
  slideshowDir: string;
  editDir: string;
  renderDir: string;
}

export function ensureJobWorkspace(jobId: string): JobWorkspace {
  const storageRoot = getStorageRoot();
  const root = path.join(storageRoot, "jobs", jobId);
  const audioDir = path.join(root, "audio");
  const mediaDir = path.join(root, "media");
  const hyperframesDir = path.join(root, "hyperframes");
  const slideshowDir = path.join(root, "slideshow");
  const editDir = path.join(root, "edit");
  const renderDir = path.join(storageRoot, "renders", jobId);

  for (const dir of [
    root,
    audioDir,
    mediaDir,
    hyperframesDir,
    slideshowDir,
    editDir,
    renderDir,
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return {
    root,
    audioDir,
    mediaDir,
    hyperframesDir,
    slideshowDir,
    editDir,
    renderDir,
  };
}

export function toStorageRelative(absPath: string): string {
  const root = getStorageRoot();
  const rel = path.relative(root, absPath).split(path.sep).join("/");
  return rel;
}

export function resolveStoragePath(relativePath: string): string {
  const root = getStorageRoot();
  const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(path.resolve(root))) {
    throw new Error("Invalid storage path traversal");
  }
  return resolved;
}
