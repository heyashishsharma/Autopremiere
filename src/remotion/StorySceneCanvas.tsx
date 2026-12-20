import React from "react";
import { Img, Video, interpolate } from "remotion";
import type {
  CharacterAction,
  CharacterExpression,
  LightingMood,
  SceneProp,
  StoryEnvironment,
  StorySceneVisuals,
  WeatherEffect,
} from "../lib/types";

interface SceneCanvasProps {
  visuals: StorySceneVisuals;
  brollMediaUrl?: string;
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

const StoryCharacter: React.FC<{
  action: CharacterAction;
  expression: CharacterExpression;
  prop: SceneProp;
  jacketColor: string;
  hairColor: string;
  skinTone: string;
  accentColor: string;
  timeSec: number;
  x: number;
  y: number;
  scale: number;
}> = ({
  action,
  expression,
  prop,
  jacketColor,
  hairColor,
  skinTone,
  accentColor,
  timeSec,
  x,
  y,
  scale,
}) => {
  const isMoving = action === "walking" || action === "running";
  const speed = action === "running" ? 9 : 4.8;
  const stride = isMoving ? Math.sin(timeSec * speed) : 0;
  const bounce = isMoving
    ? Math.abs(Math.sin(timeSec * speed)) * -8
    : Math.sin(timeSec * 2.2) * -3;

  const leftLegAngle = stride * 26;
  const rightLegAngle = -stride * 26;
  const backArmAngle = isMoving ? -stride * 22 : action === "celebrating" ? -125 : -12;
  const frontArmAngle = isMoving
    ? stride * 22
    : action === "celebrating"
    ? -135
    : prop !== "none"
    ? -48
    : -18;

  const blink = (timeSec % 3.4) > 3.25;
  const headTilt =
    action === "looking_up"
      ? -12
      : action === "thinking"
      ? 7
      : Math.sin(timeSec * 1.6) * 2.5;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Dynamic Ground Shadow */}
      <ellipse cx={0} cy={148} rx={62} ry={14} fill="#020617" opacity={0.55} />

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
            stroke="#1e293b"
            strokeWidth={3}
          />
        )}

        {/* Back Arm */}
        <g transform={`translate(-14, -18) rotate(${backArmAngle})`}>
          <rect x={-9} y={0} width={18} height={68} rx={9} fill={jacketColor} opacity={0.82} />
          <circle cx={0} cy={72} r={9} fill={skinTone} />
        </g>

        {/* Left & Right Articulated Legs */}
        <g transform={`translate(-14, 56) rotate(${leftLegAngle})`}>
          <rect x={-11} y={0} width={22} height={82} rx={10} fill="#1e293b" />
          <ellipse cx={4} cy={84} rx={17} ry={8} fill="#0f172a" />
        </g>
        <g transform={`translate(14, 56) rotate(${rightLegAngle})`}>
          <rect x={-11} y={0} width={22} height={82} rx={10} fill="#334155" />
          <ellipse cx={4} cy={84} rx={17} ry={8} fill="#0f172a" />
        </g>

        {/* Torso / Jacket */}
        <rect
          x={-28}
          y={-32}
          width={56}
          height={94}
          rx={18}
          fill={jacketColor}
        />
        {/* Jacket Collar & Rim Highlight */}
        <path d="M-12 -32 L0 -12 L12 -32" fill="#0f172a" opacity={0.45} />
        <line x1={0} y1={-12} x2={0} y2={60} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={2} />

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
          <rect x={-9} y={24} width={18} height={18} rx={6} fill={skinTone} />
          {/* Head */}
          <circle cx={0} cy={0} r={30} fill={skinTone} />
          {/* Hair */}
          <path
            d="M-31 -4 C-32 -34 32 -34 31 -4 C24 -18 -18 -20 -31 -4 Z"
            fill={hairColor}
          />
          {/* Eyes */}
          <ellipse cx={10} cy={-2} rx={3.5} ry={blink ? 0.7 : 4.5} fill="#0f172a" />
          <ellipse cx={22} cy={-2} rx={3.2} ry={blink ? 0.7 : 4.5} fill="#0f172a" />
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
          {/* Mouth */}
          {expression === "amazed" || expression === "relieved" ? (
            <path
              d="M9 11 Q16 18 23 11"
              stroke="#7c2d12"
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
            />
          ) : (
            <line
              x1={10}
              y1={12}
              x2={21}
              y2={12}
              stroke="#7c2d12"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Front Arm + Topic Prop */}
        <g transform={`translate(14, -18) rotate(${frontArmAngle})`}>
          <rect x={-9} y={0} width={18} height={66} rx={9} fill={jacketColor} />
          <circle cx={0} cy={70} r={9} fill={skinTone} />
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

  return null;
};

export const StorySceneCanvas: React.FC<SceneCanvasProps> = ({
  visuals,
  brollMediaUrl,
  accentColor,
  timeSec,
  sceneTimeSec,
  sceneDurationSec,
  width,
  height,
}) => {
  const isVertical = height > width;
  const progress = Math.min(1, Math.max(0, sceneTimeSec / Math.max(1, sceneDurationSec)));

  // Smooth Cinematic Camera Motion
  let camScale = 1.02;
  let camTx = 0;
  let camTy = 0;
  if (visuals.cameraMotion === "push_in") {
    camScale = interpolate(progress, [0, 1], [1.0, 1.09]);
  } else if (visuals.cameraMotion === "pan_right") {
    camScale = 1.07;
    camTx = interpolate(progress, [0, 1], [-22, 22]);
  } else if (visuals.cameraMotion === "pan_left") {
    camScale = 1.07;
    camTx = interpolate(progress, [0, 1], [22, -22]);
  } else if (visuals.cameraMotion === "crane_up") {
    camScale = 1.06;
    camTy = interpolate(progress, [0, 1], [24, -18]);
  }

  const charX =
    visuals.characterAction === "walking" || visuals.characterAction === "running"
      ? interpolate(progress, [0, 1], [width * 0.34, width * 0.62])
      : width * 0.5;
  const charY = isVertical ? height * 0.62 : height * 0.59;
  const charScale = isVertical ? 2.15 : 1.55;

  const isVideoBroll = Boolean(brollMediaUrl && /\.mp4(\?|$)/i.test(brollMediaUrl));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        transform: `scale(${camScale}) translate(${camTx}px, ${camTy}px)`,
        transformOrigin: "center center",
      }}
    >
      {brollMediaUrl ? (
        isVideoBroll ? (
          <Video
            src={brollMediaUrl}
            muted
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
          <EnvironmentBackdrop
            env={visuals.environment}
            mood={visuals.lightingMood}
            timeSec={timeSec}
            sceneTimeSec={sceneTimeSec}
            vw={width}
            vh={height}
          />

          <StoryCharacter
            action={visuals.characterAction}
            expression={visuals.characterExpression}
            prop={visuals.prop}
            jacketColor={visuals.jacketColor || "#0284c7"}
            hairColor={visuals.hairColor || "#1e293b"}
            skinTone={visuals.skinTone || "#f1c27d"}
            accentColor={accentColor}
            timeSec={timeSec}
            x={charX}
            y={charY}
            scale={charScale}
          />

          <WeatherOverlay
            effect={visuals.weatherEffect}
            timeSec={timeSec}
            vw={width}
            vh={height}
          />
        </svg>
      )}

      {/* Subtle Cinematic Vignette & Contrast Guard for Subtitles */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(3,7,18,0.58) 0%, rgba(3,7,18,0.06) 28%, rgba(3,7,18,0.08) 64%, rgba(3,7,18,0.78) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};
