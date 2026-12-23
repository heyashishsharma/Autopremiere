import React from "react";
import { Easing, Img, Video, interpolate } from "remotion";
import type {
  AnimationStyleId,
  CharacterAction,
  CharacterExpression,
  DialogueLine,
  LightingMood,
  SceneProp,
  StoryCharacterDef,
  StoryEnvironment,
  StorySceneVisuals,
  StyleProfile,
  WeatherEffect,
} from "../lib/types";

interface SceneCanvasProps {
  visuals: StorySceneVisuals;
  brollMediaUrl?: string;
  sceneTitle?: string;
  keyPointValue?: string;
  sceneIndex?: number;
  styleProfile?: StyleProfile | null;
  characters?: StoryCharacterDef[];
  charactersInScene?: string[];
  dialogue?: DialogueLine[];
  hasActiveWord?: boolean;
  activeSpeakerId?: string;
  accentColor: string;
  timeSec: number;
  sceneTimeSec: number;
  sceneDurationSec: number;
  width: number;
  height: number;
}

function getSkyColors(
  env: StoryEnvironment,
  mood: LightingMood
): { top: string; mid: string; horizon: string; glow: string } {
  if (mood === "golden_hour" || env === "desert_expedition") {
    return {
      top: "#1e1b4b",
      mid: "#9a3412",
      horizon: "#fb923c",
      glow: "#fde047",
    };
  }
  if (mood === "neon_night" || env === "city_night") {
    return {
      top: "#050714",
      mid: "#0f172a",
      horizon: "#1e1b4b",
      glow: "#38bdf8",
    };
  }
  if (mood === "cyber_glow" || env === "tech_lab") {
    return {
      top: "#030712",
      mid: "#0c142c",
      horizon: "#1e293b",
      glow: "#818cf8",
    };
  }
  if (mood === "stormy_blue" || env === "mountain_storm") {
    return {
      top: "#090f1a",
      mid: "#1e293b",
      horizon: "#334155",
      glow: "#60a5fa",
    };
  }
  if (env === "forest_trail") {
    return {
      top: "#052e16",
      mid: "#064e3b",
      horizon: "#10b981",
      glow: "#a7f3d0",
    };
  }
  // warm_indoor / default
  return {
    top: "#17100c",
    mid: "#2d1d12",
    horizon: "#5c3419",
    glow: "#fbbf24",
  };
}

const EnvironmentBackdrop: React.FC<{
  env: StoryEnvironment;
  mood: LightingMood;
  timeSec: number;
  sceneTimeSec: number;
  vw: number;
  vh: number;
}> = ({ env, mood, timeSec, sceneTimeSec, vw, vh }) => {
  const sky = getSkyColors(env, mood);
  const horizonY = vh * 0.68;
  const panSlow = Math.sin(timeSec * 0.4) * 18;

  return (
    <g>
      <defs>
        <linearGradient id={`sky-${env}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky.top} />
          <stop offset="55%" stopColor={sky.mid} />
          <stop offset="100%" stopColor={sky.horizon} />
        </linearGradient>
        <radialGradient id={`sun-${env}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={sky.glow} stopOpacity="0.95" />
          <stop offset="45%" stopColor={sky.glow} stopOpacity="0.32" />
          <stop offset="100%" stopColor={sky.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="floor-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#030712" />
        </linearGradient>
      </defs>

      {/* Sky Canvas */}
      <rect x={0} y={0} width={vw} height={vh} fill={`url(#sky-${env})`} />

      {/* Celestial Orb / Sun / Moon */}
      <circle
        cx={vw * 0.68 + panSlow * 0.3}
        cy={vh * 0.28}
        r={env === "desert_expedition" || env === "ocean_horizon" ? 210 : 145}
        fill={`url(#sun-${env})`}
      />
      <circle
        cx={vw * 0.68 + panSlow * 0.3}
        cy={vh * 0.28}
        r={env === "desert_expedition" ? 68 : 44}
        fill={sky.glow}
        opacity={0.88}
      />

      {/* Drifting Clouds */}
      {[0, 1, 2].map((i) => {
        const cx = ((vw * (0.2 + i * 0.32) + timeSec * (12 + i * 4)) % (vw + 300)) - 150;
        const cy = vh * (0.18 + i * 0.08);
        return (
          <g key={i} opacity={0.18}>
            <ellipse cx={cx} cy={cy} rx={130} ry={34} fill="#ffffff" />
            <ellipse cx={cx + 55} cy={cy - 14} rx={85} ry={28} fill="#ffffff" />
          </g>
        );
      })}

      {/* Environment-specific Multi-Layer World */}
      {env === "airport_terminal" && (
        <g>
          {/* Runway & distant control tower */}
          <rect x={0} y={horizonY - 40} width={vw} height={vh - horizonY + 40} fill="#111827" />
          {/* Climbing Airplane outside glass */}
          <g
            transform={`translate(${interpolate(
              sceneTimeSec,
              [0, 6],
              [vw * 0.15, vw * 0.85]
            )}, ${interpolate(sceneTimeSec, [0, 6], [vh * 0.45, vh * 0.24])}) rotate(-14)`}
          >
            <path d="M-45 0 L35 -8 L55 0 L35 8 Z" fill="#e2e8f0" />
            <path d="M-8 -4 L-26 -28 L-10 -28 L12 -4 Z" fill="#cbd5e1" />
            <path d="M-38 -2 L-48 -18 L-34 -18 L-28 -2 Z" fill="#38bdf8" />
          </g>
          {/* Terminal Glass Mullions */}
          {Array.from({ length: 7 }).map((_, i) => (
            <rect
              key={i}
              x={i * (vw / 6) - 6}
              y={0}
              width={12}
              height={horizonY + 20}
              fill="#090d16"
              opacity={0.72}
            />
          ))}
          <rect x={0} y={vh * 0.42} width={vw} height={8} fill="#090d16" opacity={0.65} />
          {/* Glowing Departure Board */}
          <g transform={`translate(${vw * 0.12}, ${vh * 0.31})`}>
            <rect x={0} y={0} width={220} height={82} rx={10} fill="#0b1220" stroke="#38bdf8" strokeWidth={2} />
            <rect x={16} y={18} width={110} height={10} rx={4} fill="#fbbf24" />
            <rect x={16} y={38} width={160} height={8} rx={4} fill="#38bdf8" opacity={0.8} />
            <rect x={16} y={54} width={135} height={8} rx={4} fill="#94a3b8" opacity={0.7} />
          </g>
          {/* Polished Terminal Floor + Reflections */}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#0f172a" />
          <polygon
            points={`0,${horizonY} ${vw},${horizonY} ${vw},${vh} 0,${vh}`}
            fill="url(#floor-grad)"
            opacity={0.85}
          />
          <line x1={0} y1={horizonY} x2={vw} y2={horizonY} stroke="#38bdf8" strokeOpacity={0.35} strokeWidth={3} />
        </g>
      )}

      {env === "city_night" && (
        <g>
          {/* Distant Skyline */}
          {Array.from({ length: 12 }).map((_, i) => {
            const bw = vw / 10;
            const bh = 220 + ((i * 97) % 340);
            const bx = i * (vw / 11) - 20 + panSlow * 0.25;
            const by = horizonY - bh;
            return (
              <g key={i}>
                <rect x={bx} y={by} width={bw - 8} height={bh + 20} fill="#0b1120" />
                {Array.from({ length: 5 }).map((__, r) => (
                  <rect
                    key={r}
                    x={bx + 14}
                    y={by + 24 + r * 36}
                    width={bw - 36}
                    height={10}
                    rx={2}
                    fill={r % 2 === 0 ? "#38bdf8" : "#f472b6"}
                    opacity={0.28 + ((i + r) % 3) * 0.16}
                  />
                ))}
              </g>
            );
          })}
          {/* Glowing Neon Billboards */}
          <rect
            x={vw * 0.14}
            y={horizonY - 220}
            width={130}
            height={54}
            rx={8}
            fill="#090d1a"
            stroke="#22d3ee"
            strokeWidth={3}
          />
          <rect
            x={vw * 0.72}
            y={horizonY - 270}
            width={140}
            height={58}
            rx={8}
            fill="#090d1a"
            stroke="#f472b6"
            strokeWidth={3}
          />
          {/* Streetlamp & Warm Light Cone */}
          <rect x={vw * 0.2} y={horizonY - 260} width={10} height={260} fill="#334155" />
          <polygon
            points={`${vw * 0.2 + 5},${horizonY - 255} ${vw * 0.05},${vh} ${vw * 0.38},${vh}`}
            fill="#fbbf24"
            opacity={0.11}
          />
          {/* Wet Asphalt Street */}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#060913" />
          {/* Passing Car Headlight Streaks */}
          <rect
            x={((timeSec * 380) % (vw + 300)) - 220}
            y={horizonY + 26}
            width={160}
            height={6}
            rx={3}
            fill="#f43f5e"
            opacity={0.7}
          />
        </g>
      )}

      {env === "mountain_storm" && (
        <g>
          {/* Far & Mid Jagged Mountain Ridges */}
          <path
            d={`M-40 ${horizonY} L${vw * 0.18} ${vh * 0.38} L${vw * 0.38} ${vh * 0.52} L${vw * 0.6} ${vh * 0.31} L${vw * 0.85} ${vh * 0.49} L${vw + 40} ${vh * 0.36} L${vw + 40} ${horizonY + 40} L-40 ${horizonY + 40} Z`}
            fill="#1e293b"
          />
          <path
            d={`M-40 ${horizonY + 20} L${vw * 0.12} ${vh * 0.52} L${vw * 0.33} ${vh * 0.6} L${vw * 0.55} ${vh * 0.46} L${vw * 0.78} ${vh * 0.58} L${vw + 40} ${vh * 0.48} L${vw + 40} ${vh} L-40 ${vh} Z`}
            fill="#0f172a"
          />
          {/* Subtle Periodic Lightning Pulse */}
          {Math.sin(timeSec * 3.1) > 0.94 && (
            <path
              d={`M${vw * 0.36} 0 L${vw * 0.32} ${vh * 0.22} L${vw * 0.39} ${vh * 0.24} L${vw * 0.33} ${vh * 0.45}`}
              stroke="#bae6fd"
              strokeWidth={5}
              fill="none"
            />
          )}
          {/* Pine Silhouettes */}
          {Array.from({ length: 10 }).map((_, i) => {
            const tx = i * (vw / 9) - 20;
            const ty = horizonY - 10;
            return (
              <polygon
                key={i}
                points={`${tx},${ty - 110} ${tx - 38},${ty + 20} ${tx + 38},${ty + 20}`}
                fill="#09111e"
              />
            );
          })}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#070b14" />
        </g>
      )}

      {env === "ocean_horizon" && (
        <g>
          {/* Rocky Cliff & Lighthouse on Left */}
          <path
            d={`M0 ${horizonY + 60} L${vw * 0.26} ${horizonY + 10} L${vw * 0.34} ${vh} L0 ${vh} Z`}
            fill="#09131c"
          />
          <rect x={vw * 0.14} y={horizonY - 165} width={34} height={180} fill="#e2e8f0" />
          <rect x={vw * 0.14} y={horizonY - 105} width={34} height={28} fill="#ef4444" />
          <circle cx={vw * 0.157} cy={horizonY - 175} r={16} fill="#fde047" />
          {/* Sweeping Lighthouse Beam */}
          <polygon
            points={`${vw * 0.157},${horizonY - 175} ${vw},${horizonY - 260 + Math.sin(timeSec * 1.4) * 90} ${vw},${horizonY - 120 + Math.sin(timeSec * 1.4) * 90}`}
            fill="#fde047"
            opacity={0.14}
          />
          {/* Animated Multi-Layer Ocean Waves */}
          {[0, 1, 2].map((layer) => {
            const baseY = horizonY + layer * 44;
            const shift = Math.sin(timeSec * (1.8 + layer * 0.4) + layer) * 26;
            return (
              <path
                key={layer}
                d={`M-60 ${baseY} Q${vw * 0.25 + shift} ${baseY - 18} ${vw * 0.5 + shift} ${baseY} T${vw + 60} ${baseY} L${vw + 60} ${vh} L-60 ${vh} Z`}
                fill={layer === 0 ? "#0f4c5c" : layer === 1 ? "#0b3544" : "#061b26"}
                opacity={0.92}
              />
            );
          })}
        </g>
      )}

      {env === "cozy_workshop" && (
        <g>
          {/* Warm Studio Wall */}
          <rect x={0} y={0} width={vw} height={horizonY} fill="#1f140e" />
          {/* Window looking outside */}
          <rect
            x={vw * 0.14}
            y={vh * 0.22}
            width={vw * 0.36}
            height={vh * 0.28}
            rx={12}
            fill={`url(#sky-${env})`}
            stroke="#451a03"
            strokeWidth={14}
          />
          {/* Diagonal Volumetric Sunbeam from Window */}
          <polygon
            points={`${vw * 0.14},${vh * 0.22} ${vw * 0.5},${vh * 0.5} ${vw * 0.85},${vh} ${vw * 0.25},${vh}`}
            fill="#fbbf24"
            opacity={0.09}
          />
          {/* Bookshelf & Warm Desk Lamp */}
          <rect x={vw * 0.62} y={vh * 0.34} width={vw * 0.26} height={14} rx={4} fill="#5c3419" />
          <rect x={vw * 0.66} y={vh * 0.28} width={28} height={60} rx={3} fill="#38bdf8" opacity={0.65} />
          <rect x={vw * 0.7} y={vh * 0.29} width={22} height={54} rx={3} fill="#f59e0b" opacity={0.75} />
          <rect x={vw * 0.75} y={vh * 0.27} width={26} height={64} rx={3} fill="#34d399" opacity={0.65} />
          {/* Wooden Floor */}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#29170e" />
          <line x1={0} y1={horizonY} x2={vw} y2={horizonY} stroke="#78350f" strokeWidth={4} />
        </g>
      )}

      {env === "tech_lab" && (
        <g>
          {/* Futuristic Orbital Viewport & Rotating Holographic Rings */}
          <circle
            cx={vw * 0.5}
            cy={vh * 0.42}
            r={Math.min(vw, vh) * 0.34}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity={0.28}
            strokeWidth={2}
            strokeDasharray="18 14"
            transform={`rotate(${timeSec * 16} ${vw * 0.5} ${vh * 0.42})`}
          />
          <circle
            cx={vw * 0.5}
            cy={vh * 0.42}
            r={Math.min(vw, vh) * 0.25}
            fill="none"
            stroke="#818cf8"
            strokeOpacity={0.35}
            strokeWidth={3}
            strokeDasharray="28 10"
            transform={`rotate(${-timeSec * 24} ${vw * 0.5} ${vh * 0.42})`}
          />
          {/* Server Consoles */}
          {[0.12, 0.78].map((rx, idx) => (
            <g key={idx} transform={`translate(${vw * rx}, ${horizonY - 310})`}>
              <rect x={0} y={0} width={110} height={310} rx={8} fill="#0b1224" stroke="#1e293b" strokeWidth={3} />
              {Array.from({ length: 7 }).map((__, led) => (
                <circle
                  key={led}
                  cx={28}
                  cy={36 + led * 38}
                  r={5}
                  fill={(Math.floor(timeSec * 3) + led) % 2 === 0 ? "#38bdf8" : "#818cf8"}
                />
              ))}
            </g>
          ))}
          {/* Sleek Perspective Grid Floor */}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#050814" />
          <line x1={0} y1={horizonY} x2={vw} y2={horizonY} stroke="#818cf8" strokeOpacity={0.5} strokeWidth={3} />
        </g>
      )}

      {env === "desert_expedition" && (
        <g>
          {/* Distant Mesa Silhouettes */}
          <path
            d={`M${vw * 0.08} ${horizonY} L${vw * 0.14} ${vh * 0.48} L${vw * 0.34} ${vh * 0.48} L${vw * 0.42} ${horizonY} Z`}
            fill="#431407"
          />
          {/* Layered Sand Dunes */}
          <path
            d={`M-40 ${horizonY + 10} Q${vw * 0.3} ${horizonY - 70} ${vw * 0.62} ${horizonY + 15} T${vw + 40} ${horizonY - 20} L${vw + 40} ${vh} L-40 ${vh} Z`}
            fill="#9a3412"
          />
          <path
            d={`M-40 ${horizonY + 60} Q${vw * 0.45} ${horizonY + 10} ${vw + 40} ${horizonY + 55} L${vw + 40} ${vh} L-40 ${vh} Z`}
            fill="#431407"
          />
        </g>
      )}

      {env === "forest_trail" && (
        <g>
          {/* Volumetric Diagonal Sunbeams */}
          <polygon
            points={`${vw * 0.15},0 ${vw * 0.35},0 ${vw * 0.65},${vh} ${vw * 0.38},${vh}`}
            fill="#a7f3d0"
            opacity={0.09}
          />
          {/* Layered Tree Trunks */}
          {[0.08, 0.22, 0.76, 0.91].map((rx, i) => (
            <rect
              key={i}
              x={vw * rx + panSlow * (i % 2 === 0 ? 0.3 : 0.6)}
              y={0}
              width={i % 2 === 0 ? 52 : 34}
              height={horizonY + 40}
              fill={i % 2 === 0 ? "#022c22" : "#064e3b"}
            />
          ))}
          {/* Forest Floor & Winding Trail */}
          <rect x={0} y={horizonY} width={vw} height={vh - horizonY} fill="#041f17" />
          <path
            d={`M${vw * 0.42} ${horizonY} Q${vw * 0.56} ${horizonY + 140} ${vw * 0.48} ${vh} L${vw * 0.64} ${vh} Q${vw * 0.62} ${horizonY + 140} ${vw * 0.52} ${horizonY} Z`}
            fill="#115e59"
            opacity={0.45}
          />
        </g>
      )}
    </g>
  );
};

const TopicProp: React.FC<{
  prop: SceneProp;
  x: number;
  y: number;
  timeSec: number;
  accent: string;
}> = ({ prop, x, y, timeSec, accent }) => {
  if (prop === "none") return null;

  if (prop === "suitcase") {
    return (
      <g transform={`translate(${x - 10}, ${y + 52})`}>
        <line x1={18} y1={-52} x2={18} y2={0} stroke="#94a3b8" strokeWidth={4} />
        <rect x={0} y={0} width={54} height={68} rx={10} fill="#0f172a" stroke="#38bdf8" strokeWidth={3} />
        <circle cx={12} cy={72} r={6} fill="#334155" />
        <circle cx={42} cy={72} r={6} fill="#334155" />
      </g>
    );
  }

  if (prop === "lantern") {
    const flicker = 0.78 + 0.22 * Math.sin(timeSec * 11);
    return (
      <g transform={`translate(${x}, ${y})`}>
        <circle cx={10} cy={22} r={75 * flicker} fill="#fbbf24" opacity={0.24} />
        <path d="M2 0 Q10 -14 18 0" stroke="#94a3b8" strokeWidth={3} fill="none" />
        <rect x={0} y={0} width={20} height={32} rx={5} fill="#fef08a" stroke="#b45309" strokeWidth={3} />
      </g>
    );
  }

  if (prop === "smart_gadget" || prop === "compass") {
    return (
      <g transform={`translate(${x}, ${y - 6})`}>
        <circle cx={12} cy={8} r={46} fill={accent} opacity={0.18} />
        <rect x={0} y={-8} width={24} height={34} rx={5} fill="#0f172a" stroke={accent} strokeWidth={2.5} />
        <rect x={4} y={-3} width={16} height={22} rx={2} fill={accent} opacity={0.85} />
      </g>
    );
  }

  if (prop === "hologram") {
    const floatY = Math.sin(timeSec * 3.2) * 8;
    return (
      <g transform={`translate(${x + 12}, ${y - 26 + floatY})`}>
        <circle cx={0} cy={0} r={48} fill={accent} opacity={0.22} />
        <polygon
          points="0,-24 22,-8 22,16 0,30 -22,16 -22,-8"
          fill="none"
          stroke="#38bdf8"
          strokeWidth={3}
        />
        <circle cx={0} cy={3} r={8} fill="#818cf8" />
      </g>
    );
  }

  if (prop === "laptop") {
    return (
      <g transform={`translate(${x - 8}, ${y + 2})`}>
        <polygon points="0,0 38,-14 44,12 6,24" fill="#38bdf8" opacity={0.85} />
        <line x1={-6} y1={24} x2={34} y2={24} stroke="#94a3b8" strokeWidth={5} strokeLinecap="round" />
      </g>
    );
  }

  if (prop === "camera") {
    return (
      <g transform={`translate(${x - 4}, ${y - 6})`}>
        <rect x={0} y={0} width={34} height={24} rx={5} fill="#1e293b" stroke="#cbd5e1" strokeWidth={2} />
        <circle cx={19} cy={12} r={7} fill="#38bdf8" />
      </g>
    );
  }

  if (prop === "coffee_mug") {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect x={0} y={0} width={22} height={22} rx={4} fill="#f8fafc" />
        <path
          d={`M8 -6 Q12 -16 8 -26`}
          stroke="#e2e8f0"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
          opacity={0.6 + 0.3 * Math.sin(timeSec * 3)}
        />
      </g>
    );
  }

  return null;
};

const PaperCutoutDiorama: React.FC<{
  mood: LightingMood;
  weather: WeatherEffect;
  expression: CharacterExpression;
  styleProfile: StyleProfile;
  timeSec: number;
  vw: number;
  vh: number;
}> = ({ mood, weather, expression, styleProfile, timeSec, vw, vh }) => {
  const isStormy = mood === "stormy_blue" || weather === "rain" || mood === "neon_night";
  const skyTop = isStormy ? "#181514" : styleProfile.palette.skyTop;
  const skyMid = isStormy ? "#292321" : styleProfile.palette.skyMid;
  const horizon = isStormy ? "#3a322d" : styleProfile.palette.horizon;
  const hillBack = isStormy ? "#2b3821" : "#6c8c3e";
  const hillFront = isStormy ? "#1d2616" : "#4d7029";
  const rimStroke = styleProfile.visualTreatment.rimLightColor || "#fbf7ed";
  const pan = Math.sin(timeSec * 0.4) * 14;
  const horizonY = vh * 0.66;
  const showAlerts = expression === "amazed" || expression === "curious" || expression === "determined";

  return (
    <g>
      <defs>
        <linearGradient id="paper-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="60%" stopColor={skyMid} />
          <stop offset="100%" stopColor={horizon} />
        </linearGradient>
        <filter id="paper-drop" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#140e08" floodOpacity="0.34" />
        </filter>
        <pattern id="paper-fibers" width="60" height="60" patternUnits="userSpaceOnUse">
          <circle cx="12" cy="14" r="1.2" fill="#000000" opacity="0.045" />
          <circle cx="44" cy="36" r="1" fill="#ffffff" opacity="0.06" />
          <path d="M22 48 L30 46" stroke="#78716c" strokeWidth="0.8" opacity="0.08" />
        </pattern>
      </defs>

      {/* Construction-paper sky */}
      <rect x={0} y={0} width={vw} height={vh} fill="url(#paper-sky)" />

      {/* Kraft sun or crescent moon */}
      <circle
        cx={vw * 0.24 + pan * 0.3}
        cy={vh * 0.2}
        r={isStormy ? 46 : 64}
        fill={isStormy ? "#f8fafc" : "#fbbf24"}
        stroke={rimStroke}
        strokeWidth={3}
        filter="url(#paper-drop)"
      />

      {/* Fluffy wool/felt paper clouds */}
      {[0, 1, 2].map((i) => {
        const cx = ((vw * (0.22 + i * 0.32) + timeSec * (11 + i * 3)) % (vw + 260)) - 130;
        const cy = vh * (0.14 + (i % 2) * 0.08);
        return (
          <g key={i} filter="url(#paper-drop)" opacity={isStormy ? 0.25 : 0.94}>
            <path
              d={`M${cx - 85} ${cy + 16} Q${cx - 95} ${cy - 18} ${cx - 48} ${cy - 16} Q${cx - 12} ${cy - 44} ${cx + 28} ${cy - 18} Q${cx + 82} ${cy - 22} ${cx + 86} ${cy + 16} Z`}
              fill={isStormy ? "#44403c" : "#faf6ed"}
              stroke={rimStroke}
              strokeWidth={2.5}
            />
          </g>
        );
      })}

      {/* Triangular paper mountain peaks with crisp white snow caps */}
      <g filter="url(#paper-drop)" transform={`translate(${pan * 0.25}, 0)`}>
        <polygon
          points={`${vw * 0.04},${horizonY} ${vw * 0.28},${vh * 0.32} ${vw * 0.56},${horizonY}`}
          fill={isStormy ? "#27272a" : "#445d78"}
          stroke={rimStroke}
          strokeWidth={3}
        />
        <polygon
          points={`${vw * 0.28},${vh * 0.32} ${vw * 0.195},${vh * 0.435} ${vw * 0.25},${vh * 0.42} ${vw * 0.285},${vh * 0.45} ${vw * 0.33},${vh * 0.42} ${vw * 0.375},${vh * 0.44}`}
          fill="#fbf8f1"
        />
        <polygon
          points={`${vw * 0.45},${horizonY} ${vw * 0.76},${vh * 0.29} ${vw * 1.02},${horizonY}`}
          fill={isStormy ? "#18181b" : "#364b63"}
          stroke={rimStroke}
          strokeWidth={3}
        />
        <polygon
          points={`${vw * 0.76},${vh * 0.29} ${vw * 0.665},${vh * 0.415} ${vw * 0.725},${vh * 0.405} ${vw * 0.765},${vh * 0.43} ${vw * 0.815},${vh * 0.405} ${vw * 0.86},${vh * 0.425}`}
          fill="#fbf8f1"
        />
      </g>

      {/* Bouncing crimson exclamation cutout cue like reference reel */}
      {showAlerts && (
        <g
          transform={`translate(${vw * 0.78}, ${vh * 0.34 + Math.abs(Math.sin(timeSec * 4.5)) * -10}) rotate(8)`}
          filter="url(#paper-drop)"
        >
          <path d="M-8 -44 L8 -44 L5 4 L-5 4 Z" fill="#dc2626" stroke={rimStroke} strokeWidth={2.5} />
          <circle cx={0} cy={18} r={7} fill="#dc2626" stroke={rimStroke} strokeWidth={2.5} />
        </g>
      )}

      {/* Layered rolling kraft meadows & paper trees */}
      <path
        d={`M-40 ${horizonY + 20} Q${vw * 0.28} ${horizonY - 68} ${vw * 0.58} ${horizonY - 10} T${vw + 40} ${horizonY + 10} L${vw + 40} ${vh} L-40 ${vh} Z`}
        fill={hillBack}
        stroke={rimStroke}
        strokeWidth={3}
        filter="url(#paper-drop)"
      />
      {[0.12, 0.26, 0.74, 0.88].map((rx, idx) => (
        <g key={idx} transform={`translate(${vw * rx}, ${horizonY - 18})`} filter="url(#paper-drop)">
          <rect x={-7} y={-28} width={14} height={46} rx={3} fill="#78350f" stroke={rimStroke} strokeWidth={2} />
          <circle cx={0} cy={-48} r={34} fill={isStormy ? "#273b1d" : "#5c8c30"} stroke={rimStroke} strokeWidth={2.5} />
          <path d="M0 -82 A34 34 0 0 1 0 -14 Z" fill={isStormy ? "#1e2e16" : "#4b7524"} opacity={0.45} />
        </g>
      ))}
      <path
        d={`M-40 ${horizonY + 84} Q${vw * 0.35} ${horizonY + 18} ${vw * 0.7} ${horizonY + 62} T${vw + 40} ${horizonY + 46} L${vw + 40} ${vh} L-40 ${vh} Z`}
        fill={hillFront}
        stroke={rimStroke}
        strokeWidth={3}
        filter="url(#paper-drop)"
      />
      {/* Warm foreground kraft ground path */}
      <path
        d={`M-40 ${vh * 0.82} Q${vw * 0.5} ${vh * 0.77} ${vw + 40} ${vh * 0.83} L${vw + 40} ${vh} L-40 ${vh} Z`}
        fill={isStormy ? "#1c1917" : "#d6b888"}
        stroke={rimStroke}
        strokeWidth={3}
        filter="url(#paper-drop)"
      />

      {/* Tactile full-frame paper speckle grain */}
      <rect x={0} y={0} width={vw} height={vh} fill="url(#paper-fibers)" pointerEvents="none" />
    </g>
  );
};

const StoryCharacter: React.FC<{
  charUid: string;
  action: CharacterAction;
  expression: CharacterExpression;
  prop: SceneProp;
  jacketColor: string;
  hairColor: string;
  skinTone: string;
  accentColor: string;
  styleKind: AnimationStyleId;
  inkOutlineWidth: number;
  timeSec: number;
  x: number;
  y: number;
  scale: number;
  facing?: 1 | -1;
  isSpeaking?: boolean;
  isWordVoiced?: boolean;
  reactionToOther?: DialogueLine["reactionToOther"];
  voiceGender?: "female" | "male" | "neutral";
  glasses?: boolean;
}> = ({
  charUid,
  action,
  expression,
  prop,
  jacketColor,
  hairColor,
  skinTone,
  accentColor,
  styleKind,
  inkOutlineWidth,
  timeSec,
  x,
  y,
  scale,
  facing = 1,
  isSpeaking = false,
  isWordVoiced = false,
  reactionToOther,
  voiceGender = "male",
  glasses = false,
}) => {
  const isPaper = styleKind === "paper_cutout";
  const isClay = styleKind === "3d_clay";
  const is90s = styleKind === "cartoon_90s";
  const isInkToon =
    is90s || styleKind === "comic_3d" || styleKind === "rubber_hose";
  const outlineStroke = isPaper ? "#fbf7ed" : isInkToon ? "#14110f" : "none";
  const outlineW = isPaper
    ? 2.8
    : isInkToon
    ? Math.max(2.6, inkOutlineWidth * 0.78)
    : 0;

  const isMoving = action === "walking" || action === "running";
  const speed = action === "running" ? 9 : 4.8;
  const stride = isMoving ? Math.sin(timeSec * speed) : 0;
  const speakBounce = isSpeaking
    ? Math.sin(timeSec * 5.2) * -3.5
    : Math.sin(timeSec * 2.1 + facing) * -2;
  const bounce = isMoving
    ? Math.abs(Math.sin(timeSec * speed)) * -8
    : speakBounce;

  // Cartoon / clay squash-and-stretch elasticity on movement or energetic speech
  const speechElastic = isSpeaking && isWordVoiced ? Math.abs(Math.sin(timeSec * 12)) * 0.025 : 0;
  const stretchY =
    isInkToon || isClay
      ? 1 + (Math.abs(bounce) / 28) * 0.045 + speechElastic
      : 1 + speechElastic * 0.6;
  const squashX = 2 - stretchY;

  const leftLegAngle = stride * 26;
  const rightLegAngle = -stride * 26;
  const backArmAngle = isMoving
    ? -stride * 22
    : action === "celebrating"
    ? -125
    : isSpeaking
    ? -16 - Math.sin(timeSec * 5.4) * 14
    : -10;
  const frontArmAngle = isMoving
    ? stride * 22
    : action === "celebrating"
    ? -135
    : prop !== "none"
    ? -48 + (isSpeaking ? Math.sin(timeSec * 4.5) * 10 : 0)
    : isSpeaking
    ? -38 + Math.sin(timeSec * 6.8) * 18
    : -16;

  const blink = ((timeSec + (facing < 0 ? 1.5 : 0)) % 3.4) > 3.24;
  const headTilt =
    action === "looking_up"
      ? -12
      : action === "thinking"
      ? 7
      : isSpeaking
      ? Math.sin(timeSec * 4.2) * 4.5
      : reactionToOther === "nod"
      ? Math.sin(timeSec * 4.8) * 6
      : Math.sin(timeSec * 1.6) * 2.2;

  // Real audio-envelope mouth opening when this character is speaking a word
  const mouthOpen =
    isSpeaking && isWordVoiced
      ? 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 20) * Math.cos(timeSec * 8))
      : 0;

  const activeScaleMul = isSpeaking ? 1.04 : 0.96;
  const skinFill = isClay ? `url(#clay-skin-${charUid})` : skinTone;
  const coatFill = isClay ? `url(#clay-coat-${charUid})` : jacketColor;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale * facing * squashX * activeScaleMul}, ${scale * stretchY * activeScaleMul})`}
      filter={isPaper ? "url(#paper-stage-drop)" : undefined}
      opacity={isSpeaking ? 1 : 0.94}
    >
      {/* Active Speaker Spotlight Ring + Ground Shadow */}
      {isSpeaking && (
        <ellipse
          cx={0}
          cy={148}
          rx={78}
          ry={18}
          fill={accentColor}
          opacity={isWordVoiced ? 0.34 : 0.18}
        />
      )}
      <ellipse cx={0} cy={148} rx={62} ry={14} fill="#020617" opacity={0.52} />

      {isClay && (
        <defs>
          <radialGradient id={`clay-skin-${charUid}`} cx="36%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="28%" stopColor={skinTone} />
            <stop offset="100%" stopColor="#78350f" />
          </radialGradient>
          <radialGradient id={`clay-coat-${charUid}`} cx="32%" cy="28%" r="76%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="32%" stopColor={jacketColor} />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>
        </defs>
      )}

      <g transform={`translate(0, ${bounce})`}>
        {/* Optional Backpack */}
        {(prop === "backpack" || action === "walking") && (
          <rect
            x={-48}
            y={-20}
            width={28}
            height={74}
            rx={12}
            fill="#334155"
            stroke={outlineW > 0 ? outlineStroke : "#1e293b"}
            strokeWidth={outlineW > 0 ? outlineW : 3}
          />
        )}

        {/* Back Arm */}
        <g transform={`translate(-14, -18) rotate(${backArmAngle})`}>
          <rect
            x={-9}
            y={0}
            width={18}
            height={68}
            rx={9}
            fill={coatFill}
            opacity={0.85}
            stroke={outlineStroke}
            strokeWidth={outlineW}
          />
          <circle cx={0} cy={72} r={9} fill={skinFill} stroke={outlineStroke} strokeWidth={outlineW * 0.7} />
        </g>

        {/* Left & Right Articulated Legs */}
        <g transform={`translate(-14, 56) rotate(${leftLegAngle})`}>
          <rect x={-11} y={0} width={22} height={82} rx={10} fill="#1e293b" stroke={outlineStroke} strokeWidth={outlineW} />
          <ellipse cx={4} cy={84} rx={17} ry={8} fill="#0f172a" stroke={outlineStroke} strokeWidth={outlineW * 0.8} />
        </g>
        <g transform={`translate(14, 56) rotate(${rightLegAngle})`}>
          <rect x={-11} y={0} width={22} height={82} rx={10} fill="#334155" stroke={outlineStroke} strokeWidth={outlineW} />
          <ellipse cx={4} cy={84} rx={17} ry={8} fill="#0f172a" stroke={outlineStroke} strokeWidth={outlineW * 0.8} />
        </g>

        {/* Torso / Jacket */}
        <rect
          x={-28}
          y={-32}
          width={56}
          height={94}
          rx={isClay ? 24 : 18}
          fill={coatFill}
          stroke={outlineStroke}
          strokeWidth={outlineW}
        />
        {/* 90s Cel hard two-tone shadow slice */}
        {is90s && (
          <path
            d="M-28 -14 L-8 -30 L-10 60 L-28 54 Z"
            fill="#020617"
            opacity={0.22}
          />
        )}
        {isClay && (
          <ellipse cx={-10} cy={-6} rx={10} ry={28} fill="#ffffff" opacity={0.18} />
        )}
        <path d="M-12 -32 L0 -12 L12 -32" fill="#0f172a" opacity={0.45} />
        <line x1={0} y1={-12} x2={0} y2={60} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={2} />

        {/* Headphones if prop === "headphones" */}
        {prop === "headphones" && (
          <path
            d="M-32 -68 C-32 -106 32 -106 32 -68"
            stroke={accentColor}
            strokeWidth={6}
            fill="none"
          />
        )}

        {/* Head & Expressive Face */}
        <g transform={`translate(0, -68) rotate(${headTilt})`}>
          {/* Neck */}
          <rect x={-9} y={24} width={18} height={18} rx={6} fill={skinFill} />
          {/* Female hair back locks */}
          {voiceGender === "female" && (
            <path
              d="M-30 -6 C-38 14 -36 32 -22 36 L-12 22 Z"
              fill={hairColor}
              stroke={outlineStroke}
              strokeWidth={outlineW * 0.7}
            />
          )}
          {/* Head */}
          <circle cx={0} cy={0} r={30} fill={skinFill} stroke={outlineStroke} strokeWidth={outlineW} />
          {isClay && (
            <ellipse cx={-11} cy={-12} rx={9} ry={6} fill="#ffffff" opacity={0.24} transform="rotate(-24 -11 -12)" />
          )}
          {/* Hair */}
          <path
            d={
              voiceGender === "female"
                ? "M-32 -2 C-32 -36 32 -36 31 -4 C20 -18 -14 -20 -32 -2 Z"
                : "M-31 -4 C-32 -34 32 -34 31 -4 C24 -18 -18 -20 -31 -4 Z"
            }
            fill={hairColor}
            stroke={outlineStroke}
            strokeWidth={outlineW * 0.7}
          />
          {/* Eyes */}
          {isPaper || isInkToon ? (
            <>
              <circle cx={10} cy={-2} r={5.8} fill="#ffffff" stroke="#18181b" strokeWidth={1.3} />
              <circle cx={22} cy={-2} r={5.4} fill="#ffffff" stroke="#18181b" strokeWidth={1.3} />
              <circle cx={11} cy={-2} r={blink ? 0.8 : 2.7} fill="#0f172a" />
              <circle cx={23} cy={-2} r={blink ? 0.8 : 2.6} fill="#0f172a" />
              {is90s && !blink && (
                <>
                  <circle cx={12.5} cy={-3.5} r={1.1} fill="#ffffff" />
                  <circle cx={24.5} cy={-3.5} r={1.1} fill="#ffffff" />
                </>
              )}
            </>
          ) : (
            <>
              <ellipse cx={10} cy={-2} rx={3.5} ry={blink ? 0.7 : 4.5} fill="#0f172a" />
              <ellipse cx={22} cy={-2} rx={3.2} ry={blink ? 0.7 : 4.5} fill="#0f172a" />
            </>
          )}
          {/* Optional Glasses */}
          {glasses && (
            <g stroke="#1e293b" strokeWidth={2} fill="none">
              <rect x={3} y={-9} width={13} height={11} rx={3} />
              <rect x={17} y={-9} width={12} height={11} rx={3} />
              <line x1={16} y1={-4} x2={17} y2={-4} />
            </g>
          )}
          {/* Eyebrows based on expression */}
          <line
            x1={5}
            y1={expression === "determined" ? -9 : -11}
            x2={14}
            y2={expression === "determined" ? -7 : -11}
            stroke={hairColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <line
            x1={18}
            y1={expression === "curious" ? -13 : -10}
            x2={27}
            y2={-10}
            stroke={hairColor}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          {/* Dynamic Lip-Synced Mouth */}
          {mouthOpen > 0.08 ? (
            <g>
              <ellipse
                cx={16}
                cy={13}
                rx={5 + mouthOpen * 2.2}
                ry={2.2 + mouthOpen * 5.2}
                fill="#7f1d1d"
                stroke="#1c1917"
                strokeWidth={1.2}
              />
              <ellipse
                cx={16}
                cy={13 + mouthOpen * 2.4}
                rx={3.2}
                ry={Math.max(1, mouthOpen * 2)}
                fill="#fb7185"
              />
            </g>
          ) : isPaper && (expression === "amazed" || expression === "curious") ? (
            <ellipse cx={16} cy={13} rx={5.2} ry={5.8} fill="#7f1d1d" stroke="#1c1917" strokeWidth={1.2} />
          ) : expression === "amazed" || expression === "relieved" ? (
            <path
              d="M9 11 Q16 18 23 11"
              stroke="#7c2d12"
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M10 12 Q16 14 21 12"
              stroke="#7c2d12"
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
            />
          )}

          {/* Expressive Cartoon Reaction Cue for Listener */}
          {!isSpeaking &&
            (reactionToOther === "surprised" ||
              reactionToOther === "think" ||
              reactionToOther === "cheer") && (
              <g transform={`translate(-34, -34) scale(${facing < 0 ? -1 : 1}, 1)`}>
                <circle cx={0} cy={0} r={14} fill="#ffffff" stroke="#18181b" strokeWidth={2} />
                <text
                  x={0}
                  y={5}
                  textAnchor="middle"
                  fontSize={16}
                  fontWeight={900}
                  fill={reactionToOther === "surprised" ? "#e11d48" : "#0284c7"}
                >
                  {reactionToOther === "surprised" ? "!" : reactionToOther === "think" ? "?" : "★"}
                </text>
              </g>
            )}
        </g>

        {/* Front Arm + Topic Prop */}
        <g transform={`translate(14, -18) rotate(${frontArmAngle})`}>
          <rect x={-9} y={0} width={18} height={66} rx={9} fill={coatFill} stroke={outlineStroke} strokeWidth={outlineW} />
          <circle cx={0} cy={70} r={9} fill={skinFill} stroke={outlineStroke} strokeWidth={outlineW * 0.7} />
          <TopicProp prop={prop} x={6} y={64} timeSec={timeSec} accent={accentColor} />
        </g>
      </g>
    </g>
  );
};

const WeatherOverlay: React.FC<{
  effect: WeatherEffect;
  timeSec: number;
  vw: number;
  vh: number;
}> = ({ effect, timeSec, vw, vh }) => {
  if (effect === "none") return null;

  if (effect === "rain") {
    return (
      <g opacity={0.42}>
        {Array.from({ length: 34 }).map((_, i) => {
          const rx = ((i * 83 + timeSec * 190) % (vw + 120)) - 60;
          const ry = ((i * 157 + timeSec * 980) % (vh + 160)) - 80;
          return (
            <line
              key={i}
              x1={rx}
              y1={ry}
              x2={rx - 14}
              y2={ry + 44}
              stroke="#bae6fd"
              strokeWidth={2}
              strokeLinecap="round"
            />
          );
        })}
      </g>
    );
  }

  if (effect === "embers" || effect === "dust_motes" || effect === "stars") {
    const color =
      effect === "embers" ? "#fb923c" : effect === "stars" ? "#e0e7ff" : "#fde68a";
    return (
      <g>
        {Array.from({ length: 24 }).map((_, i) => {
          const px = (i * 109 + Math.sin(timeSec + i) * 36) % vw;
          const py =
            effect === "embers"
              ? vh - ((i * 97 + timeSec * 95) % vh)
              : effect === "stars"
              ? ((i * 73) % (vh * 0.52))
              : (i * 89 + Math.cos(timeSec * 0.7 + i) * 28) % vh;
          const alpha =
            effect === "stars"
              ? 0.35 + 0.5 * Math.abs(Math.sin(timeSec * 2 + i))
              : 0.45 + 0.35 * Math.sin(timeSec * 3 + i);
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={effect === "stars" ? 2.5 : 3.5}
              fill={color}
              opacity={alpha}
            />
          );
        })}
      </g>
    );
  }

  if (effect === "snow") {
    return (
      <g opacity={0.65}>
        {Array.from({ length: 28 }).map((_, i) => {
          const sx = (i * 97 + Math.sin(timeSec * 1.4 + i) * 30) % vw;
          const sy = (i * 113 + timeSec * 130) % vh;
          return <circle key={i} cx={sx} cy={sy} r={3.5} fill="#ffffff" />;
        })}
      </g>
    );
  }

  if (effect === "sunbeams") {
    return (
      <g>
        {Array.from({ length: 4 }).map((_, i) => {
          const xBase = vw * (0.14 + i * 0.24) + Math.sin(timeSec * 0.65 + i) * 28;
          const topW = 70 + i * 16;
          const botW = 240 + i * 35;
          const beamAlpha = 0.08 + 0.05 * Math.sin(timeSec * 1.3 + i * 1.2);
          return (
            <polygon
              key={i}
              points={`${xBase},0 ${xBase + topW},0 ${xBase + botW + 140},${vh} ${xBase - 60},${vh}`}
              fill="#fef08a"
              opacity={beamAlpha}
            />
          );
        })}
      </g>
    );
  }

  return null;
};

export const StorySceneCanvas: React.FC<SceneCanvasProps> = ({
  visuals,
  brollMediaUrl,
  sceneTitle,
  keyPointValue,
  sceneIndex = 0,
  styleProfile,
  characters,
  charactersInScene,
  dialogue,
  hasActiveWord = false,
  activeSpeakerId,
  accentColor,
  timeSec,
  sceneTimeSec,
  sceneDurationSec,
  width,
  height,
}) => {
  const isVertical = height > width;
  const styleKind: AnimationStyleId = styleProfile?.styleKind ?? "auto_story";
  const isStepped = Boolean(styleProfile?.motion.steppedMotion);
  const stepFps = Math.max(8, styleProfile?.motion.cadenceFps || 12);
  const animTimeSec = isStepped ? Math.floor(timeSec * stepFps) / stepFps : timeSec;
  const animSceneTimeSec = isStepped
    ? Math.floor(sceneTimeSec * stepFps) / stepFps
    : sceneTimeSec;

  const progress = Math.min(1, Math.max(0, animSceneTimeSec / Math.max(1, sceneDurationSec)));

  // Active dialogue turn for reactive visuals & speaker focus
  const activeTurn =
    dialogue?.find(
      (d) =>
        typeof d.startSec === "number" &&
        typeof d.endSec === "number" &&
        timeSec >= d.startSec - 0.05 &&
        timeSec <= d.endSec + 0.08
    ) ?? dialogue?.[0];
  const resolvedSpeakerId = activeSpeakerId || activeTurn?.speakerId || characters?.[0]?.id;

  const visibleCast: StoryCharacterDef[] = (() => {
    if (!characters || characters.length === 0) return [];
    if (charactersInScene && charactersInScene.length > 0) {
      const filtered = characters.filter((c) => charactersInScene.includes(c.id));
      if (filtered.length > 0) return filtered.slice(0, 2);
    }
    return characters.slice(0, 2);
  })();
  const isDuoStage = visibleCast.length >= 2;
  const speakerPanBias = isDuoStage
    ? resolvedSpeakerId === visibleCast[0].id
      ? 22
      : -22
    : 0;

  // Snappy Instagram-style cut-in zoom, whip entrance & blur/brightness settle on every transition
  const punchStrength = styleProfile?.motion.cameraPunch ?? 0.11;
  const cutPunch = interpolate(
    sceneTimeSec,
    [0, 0.42],
    [sceneIndex > 0 ? punchStrength * 1.15 : punchStrength * 0.6, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    }
  );
  const cutWhipSign = sceneIndex % 2 === 0 ? 1 : -1;
  const cutWhipTx =
    sceneIndex > 0
      ? interpolate(sceneTimeSec, [0, 0.34], [cutWhipSign * 40, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.16, 1, 0.3, 1),
        })
      : 0;
  const cutBlur = interpolate(sceneTimeSec, [0, 0.22], [sceneIndex > 0 ? 4.5 : 1.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cutFlash = interpolate(
    sceneTimeSec,
    [0, 0.26],
    [sceneIndex > 0 ? 0.18 : 0.08, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const isBrollActive = Boolean(brollMediaUrl);
  const isVideoBroll = Boolean(brollMediaUrl && /\.mp4(\?|$)/i.test(brollMediaUrl));

  // Dynamic 2.5D Camera Choreography + reactive speaker pan bias
  let camScale = isBrollActive && !isVideoBroll ? 1.14 : 1.04;
  let camTx = cutWhipTx + speakerPanBias * 0.6;
  let camTy = 0;
  let camRx = 0;
  let camRy = 0;

  if (isBrollActive && !isVideoBroll) {
    const floatX = Math.sin(animTimeSec * 0.95 + sceneIndex) * 7;
    const floatY = Math.cos(animTimeSec * 0.8 + sceneIndex) * 6;
    if (visuals.cameraMotion === "pan_right") {
      camScale = interpolate(progress, [0, 1], [1.13, 1.18]);
      camTx += interpolate(progress, [0, 1], [-48, 48]) + floatX * 0.5;
      camTy += floatY * 0.6;
      camRy = interpolate(progress, [0, 1], [-1.5, 1.5]);
    } else if (visuals.cameraMotion === "pan_left") {
      camScale = interpolate(progress, [0, 1], [1.13, 1.18]);
      camTx += interpolate(progress, [0, 1], [48, -48]) + floatX * 0.5;
      camTy += floatY * 0.6;
      camRy = interpolate(progress, [0, 1], [1.5, -1.5]);
    } else if (visuals.cameraMotion === "crane_up") {
      camScale = interpolate(progress, [0, 1], [1.13, 1.19]);
      camTy += interpolate(progress, [0, 1], [44, -38]) + floatY * 0.5;
      camTx += floatX * 0.7;
      camRx = interpolate(progress, [0, 1], [1.5, -1.2]);
    } else {
      // Dynamic alternating push-in / dolly-pull with 2.5D tilt
      const pushIn = sceneIndex % 2 === 0;
      camScale = pushIn
        ? interpolate(progress, [0, 1], [1.09, 1.22])
        : interpolate(progress, [0, 1], [1.22, 1.10]);
      camTy += interpolate(progress, [0, 1], pushIn ? [14, -18] : [-14, 14]) + floatY;
      camTx += floatX;
      camRx = interpolate(progress, [0, 1], [1.0, -0.8]);
      camRy = Math.sin(animTimeSec * 0.55 + sceneIndex) * 0.9;
    }
    camScale = Math.max(camScale, 1.11) + cutPunch;
  } else if (isVideoBroll) {
    // Animated MP4 clip already contains 2.2x supersampled camera travel; add subtle 2.5D tilt & cut punch
    camScale = 1.04 + cutPunch * 0.75;
    camRx = Math.cos(animTimeSec * 0.72 + sceneIndex) * 0.85;
    camRy = Math.sin(animTimeSec * 0.88 + sceneIndex) * 1.05;
  } else {
    if (visuals.cameraMotion === "push_in") {
      camScale = interpolate(progress, [0, 1], [1.01, 1.11]);
    } else if (visuals.cameraMotion === "pan_right") {
      camScale = 1.08;
      camTx += interpolate(progress, [0, 1], [-26, 26]);
    } else if (visuals.cameraMotion === "pan_left") {
      camScale = 1.08;
      camTx += interpolate(progress, [0, 1], [26, -26]);
    } else if (visuals.cameraMotion === "crane_up") {
      camScale = 1.07;
      camTy += interpolate(progress, [0, 1], [28, -22]);
    }
    camScale += cutPunch;
  }

  const charX =
    visuals.characterAction === "walking" || visuals.characterAction === "running"
      ? interpolate(progress, [0, 1], [width * 0.34, width * 0.62])
      : width * 0.5;
  const charY = isVertical ? height * 0.62 : height * 0.59;
  const charScale = isVertical ? 2.15 : 1.55;

  const depthText = (keyPointValue || sceneTitle || "").toUpperCase();
  const sepiaAmt = styleProfile?.visualTreatment.sepiaTone ?? 0;
  const useHalftone = Boolean(styleProfile?.visualTreatment.halftoneDots);
  const useScanlines = Boolean(styleProfile?.visualTreatment.crtScanlines);

  const combinedFilter = [
    cutBlur > 0.05 ? `blur(${cutBlur.toFixed(2)}px)` : "",
    cutFlash > 0.02 ? `brightness(${(1 + cutFlash).toFixed(2)})` : "",
    sepiaAmt > 0.05 ? `sepia(${sepiaAmt.toFixed(2)})` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const camTransform = isBrollActive
    ? `perspective(1200px) scale(${camScale.toFixed(4)}) translate3d(${camTx.toFixed(1)}px, ${camTy.toFixed(1)}px, 0) rotateX(${camRx.toFixed(2)}deg) rotateY(${camRy.toFixed(2)}deg)`
    : `scale(${camScale.toFixed(4)}) translate(${camTx.toFixed(1)}px, ${camTy.toFixed(1)}px)`;

  const sweepPct = ((animTimeSec * 24 + sceneIndex * 31) % 140) - 20;
  const beatGlow = 0.16 + 0.1 * Math.sin(animTimeSec * 2.6 + sceneIndex);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          transform: camTransform,
          transformOrigin: "center center",
          filter: combinedFilter || undefined,
        }}
      >
        {brollMediaUrl ? (
          isVideoBroll ? (
            <Video
              key={brollMediaUrl}
              src={brollMediaUrl}
              muted
              loop
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          ) : (
            <Img
              src={brollMediaUrl}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          )
        ) : (
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid slice"
          >
            {styleKind === "paper_cutout" && styleProfile ? (
              <PaperCutoutDiorama
                mood={visuals.lightingMood}
                weather={visuals.weatherEffect}
                expression={visuals.characterExpression}
                styleProfile={styleProfile}
                timeSec={animTimeSec}
                vw={width}
                vh={height}
              />
            ) : (
              <EnvironmentBackdrop
                env={visuals.environment}
                mood={visuals.lightingMood}
                timeSec={animTimeSec}
                sceneTimeSec={animSceneTimeSec}
                vw={width}
                vh={height}
              />
            )}

            {/* Subtle depth editorial stamp layered behind foreground characters (AutoClip keyword_pop style) */}
            {depthText && styleKind !== "paper_cutout" ? (
              <text
                x={width * 0.5}
                y={height * (isVertical ? 0.38 : 0.42)}
                textAnchor="middle"
                fill={accentColor}
                opacity={0.1}
                fontSize={isVertical ? 148 : 132}
                fontWeight={900}
                letterSpacing={6}
              >
                {depthText.slice(0, 14)}
              </text>
            ) : null}
          </svg>
        )}
      </div>

      {/* Reactive Styled Character Cast Stage OVER Pollinations / Procedural Background */}
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          transform: `translate3d(${(camTx * 0.42).toFixed(1)}px, ${(camTy * 0.3).toFixed(1)}px, 0)`,
        }}
      >
        <defs>
          <filter id="paper-stage-drop" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="4" dy="10" stdDeviation="6" floodColor="#1c1917" floodOpacity="0.45" />
          </filter>
        </defs>

        {isDuoStage ? (
          visibleCast.map((actor, idx) => {
            const isLeft = idx === 0;
            const isActorSpeaking = resolvedSpeakerId === actor.id;
            const actorX = width * (isLeft ? (isVertical ? 0.3 : 0.34) : isVertical ? 0.7 : 0.66);
            const actorY = isVertical ? height * 0.64 : height * 0.61;
            const actorScale = isVertical ? 1.8 : 1.38;
            return (
              <StoryCharacter
                key={actor.id}
                charUid={`s${sceneIndex}-${actor.id}`}
                action={isActorSpeaking && activeTurn ? activeTurn.action : "holding_prop"}
                expression={
                  isActorSpeaking && activeTurn
                    ? activeTurn.emotion
                    : visuals.characterExpression
                }
                prop={isActorSpeaking ? visuals.prop : "none"}
                jacketColor={actor.jacketColor}
                hairColor={actor.hairColor}
                skinTone={actor.skinTone}
                accentColor={accentColor}
                styleKind={styleKind}
                inkOutlineWidth={styleProfile?.visualTreatment.inkOutlineWidth ?? 0}
                timeSec={animTimeSec}
                x={actorX}
                y={actorY}
                scale={actorScale}
                facing={isLeft ? 1 : -1}
                isSpeaking={isActorSpeaking}
                isWordVoiced={hasActiveWord}
                reactionToOther={!isActorSpeaking ? activeTurn?.reactionToOther : undefined}
                voiceGender={actor.voiceGender}
                glasses={actor.glasses}
              />
            );
          })
        ) : (
          <StoryCharacter
            charUid={`s${sceneIndex}-solo`}
            action={activeTurn?.action ?? visuals.characterAction}
            expression={activeTurn?.emotion ?? visuals.characterExpression}
            prop={visuals.prop}
            jacketColor={visibleCast[0]?.jacketColor || visuals.jacketColor || "#0284c7"}
            hairColor={visibleCast[0]?.hairColor || visuals.hairColor || "#1e293b"}
            skinTone={visibleCast[0]?.skinTone || visuals.skinTone || "#f1c27d"}
            accentColor={accentColor}
            styleKind={styleKind}
            inkOutlineWidth={styleProfile?.visualTreatment.inkOutlineWidth ?? 0}
            timeSec={animTimeSec}
            x={charX}
            y={isVertical ? height * 0.63 : height * 0.6}
            scale={charScale * 0.9}
            facing={1}
            isSpeaking={true}
            isWordVoiced={hasActiveWord}
            voiceGender={visibleCast[0]?.voiceGender}
            glasses={visibleCast[0]?.glasses}
          />
        )}
      </svg>

      {/* Shared animated atmosphere layer OVER both Pollinations AI art and vector dioramas */}
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Comic Book radial starburst accent */}
        {styleKind === "comic_3d" && (
          <g
            opacity={isBrollActive ? 0.08 : 0.16}
            transform={`translate(${width * 0.5}, ${height * 0.45}) rotate(${animTimeSec * 8})`}
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <polygon
                key={idx}
                points="0,0 -55,-950 55,-950"
                fill="#facc15"
                transform={`rotate(${idx * 30})`}
              />
            ))}
          </g>
        )}

        {/* Ben-Day comic halftone dot grid overlay */}
        {useHalftone && (
          <>
            <defs>
              <pattern
                id={`comic-halftone-${sceneIndex}`}
                width="16"
                height="16"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="4" cy="4" r="2.2" fill="#09090b" opacity="0.16" />
                <circle cx="12" cy="12" r="2.2" fill="#09090b" opacity="0.12" />
              </pattern>
            </defs>
            <rect
              x={0}
              y={0}
              width={width}
              height={height}
              fill={`url(#comic-halftone-${sceneIndex})`}
              opacity={isBrollActive ? 0.55 : 1}
              pointerEvents="none"
            />
          </>
        )}

        {/* Floating bokeh light motes for cinematic motion depth */}
        <g opacity={isBrollActive ? 0.24 : styleKind === "3d_clay" ? 0.52 : 0.34}>
          {Array.from({ length: 10 }).map((_, idx) => {
            const bx = ((idx * 173 + animTimeSec * (18 + idx * 5)) % (width + 120)) - 60;
            const by =
              height * (0.2 + ((idx * 0.11) % 0.6)) + Math.sin(animTimeSec * 1.4 + idx) * 26;
            return (
              <circle
                key={idx}
                cx={bx}
                cy={by}
                r={12 + (idx % 4) * 9}
                fill={idx % 2 === 0 ? accentColor : "#ffffff"}
                opacity={0.12 + Math.abs(Math.sin(animTimeSec * 1.2 + idx)) * 0.18}
              />
            );
          })}
        </g>

        <WeatherOverlay
          effect={visuals.weatherEffect}
          timeSec={animTimeSec}
          vw={width}
          vh={height}
        />
      </svg>

      {/* Volumetric Travelling Light Sweep & Atmospheric Aura */}
      {styleKind !== "paper_cutout" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(115deg, transparent ${Math.max(0, sweepPct - 24)}%, ${accentColor}26 ${Math.max(2, sweepPct)}%, transparent ${Math.min(100, sweepPct + 24)}%), radial-gradient(circle at 50% 44%, ${accentColor}1f 0%, transparent 62%)`,
            opacity: beatGlow * 1.45,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Retro 90s CRT / VHS scanline shimmer overlay */}
      {useScanlines && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 2px, transparent 2px, transparent 6px)",
            opacity: 0.45,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Atmospheric Vignette & High-Contrast Scrim for Captions */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            styleKind === "paper_cutout"
              ? "linear-gradient(180deg, rgba(20,14,8,0.22) 0%, rgba(20,14,8,0.02) 30%, rgba(20,14,8,0.08) 65%, rgba(20,14,8,0.45) 100%)"
              : "linear-gradient(180deg, rgba(3,7,18,0.62) 0%, rgba(3,7,18,0.06) 28%, rgba(3,7,18,0.12) 58%, rgba(3,7,18,0.84) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};
