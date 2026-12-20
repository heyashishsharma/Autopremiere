import fs from "node:fs";
import path from "node:path";
import type { EditDecisionList, VideoMetadata, VideoScript } from "../types";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateInteractiveSlideshowDeck(params: {
  script: VideoScript;
  edl: EditDecisionList;
  metadata: VideoMetadata | null;
  slideshowDir: string;
}): { wrapperHtmlPath: string; compositionHtmlPath: string } {
  const { script, edl, metadata, slideshowDir } = params;
  const compDir = path.join(slideshowDir, "composition");
  const assetsDir = path.join(compDir, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  const localGsapSrc = path.join(process.cwd(), "node_modules", "gsap", "dist", "gsap.min.js");
  let gsapSrc = "https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js";
  if (fs.existsSync(localGsapSrc)) {
    fs.copyFileSync(localGsapSrc, path.join(assetsDir, "gsap.min.js"));
    gsapSrc = "assets/gsap.min.js";
  }

  const slideDuration = 6;
  const slideDefs: Array<{
    sceneId: string;
    notes: string;
    fragments: number[];
    hotspots?: Array<{
      id: string;
      label: string;
      target: string;
      region: { x: number; y: number; w: number; h: number };
    }>;
  }> = [];

  const sceneRanges: Array<{
    id: string;
    start: number;
    end: number;
    frag1: number;
    frag2: number;
  }> = [];

  let cursor = 0;
  const slidesMarkup: string[] = [];

  for (const scene of script.scenes) {
    const sid = `slide-${scene.index + 1}`;
    const start = cursor;
    const end = cursor + slideDuration;
    const frag1 = Number((start + 1.5).toFixed(1));
    const frag2 = Number((start + 3.0).toFixed(1));
    const accent = scene.accentColor || "#38bdf8";
    const envName = (scene.visuals?.environment ?? "city_night").replace(/_/g, " ");
    const role = scene.visuals?.characterRole ?? "Narrator";

    slidesMarkup.push(`
      <section
        id="${sid}"
        data-composition-id="${sid}"
        data-start="${start}"
        data-duration="${slideDuration}"
        data-label="${escapeHtml(scene.title)}"
        data-width="1920"
        data-height="1080"
        class="hf-slide clip"
        style="background: linear-gradient(155deg, ${scene.bgGradient[0]} 0%, ${scene.bgGradient[1]} 70%, #05070c 100%);"
      >
        <div class="slide-shell">
          <div class="slide-eyebrow" style="color:${accent};">
            SCENE ${scene.index + 1} · ${escapeHtml(role.toUpperCase())} · ${escapeHtml(envName.toUpperCase())}
          </div>
          <h1 class="slide-title" id="${sid}-title">${escapeHtml(scene.title)}</h1>
          <p class="slide-body" id="${sid}-body" data-frag="1">${escapeHtml(scene.narration)}</p>
          <div class="slide-footer" id="${sid}-footer" data-frag="2">
            <span class="pill" style="border-color:${accent}; color:${accent};">${escapeHtml(
              scene.visualPrompt
            )}</span>
            ${
              scene.index === script.scenes.length - 1
                ? `<span class="hotspot-hint">Inspect AI Edit Telemetry →</span>`
                : ""
            }
          </div>
        </div>
      </section>
    `);

    sceneRanges.push({ id: sid, start, end, frag1, frag2 });

    const def: (typeof slideDefs)[number] = {
      sceneId: sid,
      notes: `${scene.title}: ${scene.narration}`,
      fragments: [frag1, frag2],
    };

    if (scene.index === script.scenes.length - 1) {
      def.hotspots = [
        {
          id: "hs-telemetry",
          label: "Inspect AI Edit Telemetry",
          target: "ai-telemetry",
          region: { x: 64, y: 76, w: 30, h: 16 },
        },
      ];
    }

    slideDefs.push(def);
    cursor = end;
  }

  // Branch sequence slide: AI Edit & Publishing Telemetry
  const branchStart = cursor;
  const branchEnd = branchStart + slideDuration;
  const branchId = "telemetry-detail";
  slidesMarkup.push(`
    <section
      id="${branchId}"
      data-composition-id="${branchId}"
      data-start="${branchStart}"
      data-duration="${slideDuration}"
      data-label="AI Edit & Audio Telemetry"
      data-width="1920"
      data-height="1080"
      class="hf-slide clip"
      style="background: linear-gradient(155deg, #090d1a 0%, #1e1b4b 100%);"
    >
      <div class="slide-shell">
        <div class="slide-eyebrow" style="color:#38bdf8;">BRANCH SEQUENCE · VIDEO-USE TELEMETRY</div>
        <h1 class="slide-title">Automated Edit & Mastering Summary</h1>
        <div class="metrics-grid">
          <div class="metric-box">
            <div class="m-label">DURATION TRIM</div>
            <div class="m-val">${edl.originalDurationSec}s → ${edl.editedDurationSec}s</div>
          </div>
          <div class="metric-box">
            <div class="m-label">SILENCE & FILLERS CUT</div>
            <div class="m-val">−${edl.removedSilenceSec}s (${edl.removedFillerCount} fillers)</div>
          </div>
          <div class="metric-box">
            <div class="m-label">LOUDNESS TARGET</div>
            <div class="m-val">${edl.loudnessLufs} LUFS</div>
          </div>
          <div class="metric-box">
            <div class="m-label">SYNCED CAPTIONS</div>
            <div class="m-val">${edl.captions.length} words</div>
          </div>
        </div>
        <p class="slide-body">${escapeHtml(metadata?.title || script.topic)}</p>
      </div>
    </section>
  `);
  sceneRanges.push({
    id: branchId,
    start: branchStart,
    end: branchEnd,
    frag1: branchStart,
    frag2: branchStart,
  });

  const totalDuration = branchEnd;

  const islandJson = JSON.stringify(
    {
      slides: slideDefs,
      slideSequences: [
        {
          id: "ai-telemetry",
          label: "AI Edit Telemetry",
          slides: [{ sceneId: branchId }],
        },
      ],
    },
    null,
    2
  );

  const compositionHtml = `<!doctype html>
<html lang="en" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="${gsapSrc}"></script>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1920px;
        height: 1080px;
        overflow: hidden;
        background: #05070c;
        color: #f8fafc;
        font-family: Inter, system-ui, sans-serif;
      }
      .hf-slide {
        position: absolute;
        inset: 0;
        padding: 110px 130px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }
      .slide-shell { max-width: 1480px; }
      .slide-eyebrow {
        font-size: 26px;
        font-weight: 800;
        letter-spacing: 0.14em;
        margin-bottom: 24px;
      }
      .slide-title {
        font-size: 86px;
        font-weight: 900;
        line-height: 1.08;
        margin-bottom: 32px;
      }
      .slide-body {
        font-size: 44px;
        line-height: 1.45;
        color: #cbd5e1;
        max-width: 1280px;
      }
      .slide-footer {
        margin-top: 64px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 24px;
      }
      .pill {
        border: 1px solid;
        padding: 12px 24px;
        border-radius: 9999px;
        font-size: 24px;
        background: rgba(5, 8, 18, 0.65);
      }
      .hotspot-hint {
        padding: 14px 28px;
        border-radius: 14px;
        background: #4f46e5;
        color: #ffffff;
        font-size: 26px;
        font-weight: 700;
      }
      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 24px;
        margin: 36px 0;
      }
      .metric-box {
        padding: 28px;
        border-radius: 20px;
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid rgba(148, 163, 184, 0.25);
      }
      .m-label { font-size: 20px; color: #94a3b8; margin-bottom: 10px; font-weight: 700; }
      .m-val { font-size: 38px; color: #f8fafc; font-weight: 800; }
    </style>
  </head>
  <body>
    <script type="application/hyperframes-slideshow+json">
${islandJson}
    </script>
${slidesMarkup.join("\n")}
    <script>
      (function () {
        window.__timelines = window.__timelines || {};
        var scenes = ${JSON.stringify(sceneRanges)};
        var tl = gsap.timeline({ paused: true });
        tl.to({}, { duration: ${totalDuration} });
        window.__timelines["root"] = tl;

        function updateVisibility(t) {
          for (var i = 0; i < scenes.length; i++) {
            var s = scenes[i];
            var el = document.getElementById(s.id);
            if (!el) continue;
            var active = t >= s.start && t < s.end;
            el.style.opacity = active ? "1" : "0";
            el.style.visibility = active ? "visible" : "hidden";
            el.style.pointerEvents = active ? "auto" : "none";
            if (active) {
              var f1 = document.getElementById(s.id + "-body");
              var f2 = document.getElementById(s.id + "-footer");
              if (f1) f1.style.opacity = t >= s.frag1 || t === s.start ? "1" : "0.28";
              if (f2) f2.style.opacity = t >= s.frag2 || t === s.start ? "1" : "0.2";
            }
          }
        }

        window.__hfSetTime = updateVisibility;
        updateVisibility(0);
        tl.eventCallback("onUpdate", function () {
          updateVisibility(tl.time());
        });
      })();
    </script>
  </body>
</html>
`;

  const compositionHtmlPath = path.join(compDir, "index.html");
  fs.writeFileSync(compositionHtmlPath, compositionHtml, "utf8");

  const wrapperHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(script.topic)} — Autopremiere Slideshow</title>
    <script src="/api/hyperframes-player/hyperframes-player.global.js"></script>
    <script src="/api/hyperframes-player/slideshow/hyperframes-slideshow.global.js"></script>
    <style>
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: 100%; height: 100%; overflow: hidden; background: #0f172a; }
    </style>
  </head>
  <body>
    <hyperframes-slideshow
      tabindex="0"
      style="display: block; position: relative; width: 100vw; height: 100vh;"
    >
      <hyperframes-player
        interactive
        style="position: absolute; inset: 0;"
        src="composition/index.html"
      ></hyperframes-player>
      <script type="application/hyperframes-slideshow+json">
${islandJson}
      </script>
    </hyperframes-slideshow>
  </body>
</html>
`;

  const wrapperHtmlPath = path.join(slideshowDir, "index.html");
  fs.writeFileSync(wrapperHtmlPath, wrapperHtml, "utf8");

  return { wrapperHtmlPath, compositionHtmlPath };
}
