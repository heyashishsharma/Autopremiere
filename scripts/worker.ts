import { ensureWorkerStarted } from "../src/lib/worker/pipeline";

console.log("[Autopremiere Worker] Starting standalone background queue & Auto-Pilot daemon...");
ensureWorkerStarted();

process.on("SIGINT", () => {
  console.log("\n[Autopremiere Worker] Shutting down gracefully.");
  process.exit(0);
});
