"use client";

import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { JobStage } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "emerald";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-indigo-600 text-white hover:bg-indigo-700 font-medium shadow-xs",
    emerald:
      "bg-emerald-600 text-white hover:bg-emerald-700 font-medium shadow-xs",
    secondary:
      "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90 shadow-2xs font-medium",
    ghost:
      "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium",
    danger:
      "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-medium",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2 text-sm rounded-xl",
    lg: "px-5 py-2.5 text-sm rounded-xl",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-all disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function StageBadge({ stage }: { stage: JobStage }) {
  const styles: Record<JobStage, string> = {
    QUEUED: "bg-slate-100 text-slate-700 border-slate-200",
    GENERATING: "bg-sky-50 text-sky-700 border-sky-200",
    EDITING: "bg-indigo-50 text-indigo-700 border-indigo-200",
    RENDERING: "bg-violet-50 text-violet-700 border-violet-200",
    AWAITING_APPROVAL: "bg-amber-50 text-amber-800 border-amber-200",
    EXPORTED: "bg-cyan-50 text-cyan-700 border-cyan-200",
    PUBLISHING: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
    PUBLISHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        styles[stage]
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          stage === "PUBLISHED"
            ? "bg-emerald-500"
            : stage === "FAILED"
            ? "bg-rose-500"
            : stage === "AWAITING_APPROVAL"
            ? "bg-amber-500"
            : stage === "QUEUED"
            ? "bg-slate-400"
            : "bg-indigo-500 animate-pulse"
        )}
      />
      {stage.replace(/_/g, " ")}
    </span>
  );
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}
