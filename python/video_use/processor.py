#!/usr/bin/env python3
"""
Autopremiere video-use AI Editing Engine.
Performs:
1. FFmpeg silencedetect + filler-word detection & EDL construction
2. Sample-accurate audio trimming with 30ms crossfades (no clicks/pops)
3. Timestamp remapping for dynamic 2-word highlight captions
4. Audio ducking (sidechaincompress) + EBU R128 loudness normalization
5. Stylized ASS/SRT subtitle file generation for FFmpeg burn-in
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

FILLER_RE = re.compile(r"^(umm+|uh+|er+|ah+|hmm+)$", re.IGNORECASE)


def probe_duration(ffprobe_bin: str, media_path: str) -> float:
    cmd = [
        ffprobe_bin,
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        media_path,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    try:
        return max(0.5, float(res.stdout.strip()))
    except ValueError:
        return 12.0


def detect_silences(ffmpeg_bin: str, audio_path: str, noise_db: str = "-38dB", min_dur: float = 0.35) -> list[tuple[float, float]]:
    cmd = [
        ffmpeg_bin,
        "-i",
        audio_path,
        "-af",
        f"silencedetect=noise={noise_db}:d={min_dur}",
        "-f",
        "null",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    stderr = res.stderr or ""
    starts: list[float] = []
    silences: list[tuple[float, float]] = []

    for line in stderr.splitlines():
        m_start = re.search(r"silence_start:\s*([0-9.]+)", line)
        if m_start:
            starts.append(float(m_start.group(1)))
            continue
        m_end = re.search(r"silence_end:\s*([0-9.]+)", line)
        if m_end and starts:
            s = starts.pop(0)
            e = float(m_end.group(1))
            if e - s >= min_dur:
                silences.append((round(s, 3), round(e, 3)))
    return silences


def merge_intervals(intervals: list[tuple[float, float, str, str]]) -> list[tuple[float, float, str, str]]:
    if not intervals:
        return []
    sorted_iv = sorted(intervals, key=lambda x: x[0])
    merged = [sorted_iv[0]]
    for s, e, reason, txt in sorted_iv[1:]:
        ps, pe, preason, ptxt = merged[-1]
        if s <= pe + 0.04:
            merged[-1] = (ps, max(pe, e), preason if preason == "filler_removed" else reason, (ptxt + " " + txt).strip())
        else:
            merged.append((s, e, reason, txt))
    return merged


def build_edl_segments(
    duration_sec: float,
    silences: list[tuple[float, float]],
    captions: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    removals: list[tuple[float, float, str, str]] = []
    filler_words_found: list[str] = []

    # Trim dead-space silence > 0.35s, keeping 80ms natural breathing margin inside words
    for s, e in silences:
        # Leave 0.08s padding inside interior silences; strip leading silence completely
        trim_s = s if s < 0.1 else s + 0.08
        trim_e = e - 0.08
        if trim_e - trim_s >= 0.22:
            removals.append((round(trim_s, 3), round(trim_e, 3), "silence_removed", ""))

    # Mark filler words
    for cap in captions:
        raw_word = str(cap.get("word", ""))
        bare = re.sub(r"[^a-zA-Z]", "", raw_word)
        if cap.get("isFiller") or FILLER_RE.match(bare):
            s = max(0.0, float(cap["startSec"]) - 0.02)
            e = min(duration_sec, float(cap["endSec"]) + 0.02)
            if e > s:
                filler_words_found.append(raw_word)
                removals.append((round(s, 3), round(e, 3), "filler_removed", raw_word))

    merged_removals = merge_intervals(removals)

    # Guard: never strip everything
    keep_segments: list[dict[str, Any]] = []
    removed_segments: list[dict[str, Any]] = []
    cursor = 0.0

    for rs, re_end, reason, txt in merged_removals:
        rs = max(cursor, min(duration_sec, rs))
        re_end = max(rs, min(duration_sec, re_end))
        if rs - cursor >= 0.25:
            keep_segments.append(
                {"startSec": round(cursor, 3), "endSec": round(rs, 3), "reason": "speech"}
            )
        if re_end - rs > 0.05:
            removed_segments.append(
                {
                    "startSec": round(rs, 3),
                    "endSec": round(re_end, 3),
                    "reason": reason,
                    "removedText": txt or None,
                }
            )
        cursor = max(cursor, re_end)

    if duration_sec - cursor >= 0.2:
        keep_segments.append(
            {"startSec": round(cursor, 3), "endSec": round(duration_sec, 3), "reason": "speech"}
        )

    if not keep_segments:
        keep_segments = [{"startSec": 0.0, "endSec": round(duration_sec, 3), "reason": "speech"}]
        removed_segments = []

    return keep_segments, removed_segments, filler_words_found


def remap_captions(
    captions: list[dict[str, Any]],
    keep_segments: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    remapped: list[dict[str, Any]] = []
    new_offset = 0.0
    segment_offsets: list[tuple[float, float, float]] = []

    for seg in keep_segments:
        s = float(seg["startSec"])
        e = float(seg["endSec"])
        segment_offsets.append((s, e, new_offset))
        new_offset += e - s

    for cap in captions:
        raw_word = str(cap.get("word", ""))
        bare = re.sub(r"[^a-zA-Z]", "", raw_word)
        if cap.get("isFiller") or FILLER_RE.match(bare):
            continue
        ws = float(cap["startSec"])
        we = float(cap["endSec"])
        mid = (ws + we) / 2.0

        for seg_s, seg_e, target_base in segment_offsets:
            if seg_s - 0.05 <= mid <= seg_e + 0.05:
                clamped_s = max(seg_s, ws)
                clamped_e = min(seg_e, max(clamped_s + 0.06, we))
                mapped_s = target_base + (clamped_s - seg_s)
                mapped_e = target_base + (clamped_e - seg_s)
                entry: dict[str, Any] = {
                    "word": raw_word,
                    "startSec": round(mapped_s, 3),
                    "endSec": round(mapped_e, 3),
                    "isFiller": False,
                    "confidence": cap.get("confidence", 0.96),
                }
                if cap.get("speakerId"):
                    entry["speakerId"] = cap["speakerId"]
                if cap.get("speakerName"):
                    entry["speakerName"] = cap["speakerName"]
                if cap.get("speakerColor"):
                    entry["speakerColor"] = cap["speakerColor"]
                remapped.append(entry)
                break

    return remapped


def render_trimmed_voiceover(
    ffmpeg_bin: str,
    voiceover_path: str,
    keep_segments: list[dict[str, Any]],
    out_trimmed_wav: str,
) -> None:
    if len(keep_segments) == 1:
        seg = keep_segments[0]
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            voiceover_path,
            "-ss",
            str(seg["startSec"]),
            "-to",
            str(seg["endSec"]),
            "-ar",
            "44100",
            "-ac",
            "2",
            out_trimmed_wav,
        ]
        subprocess.run(cmd, capture_output=True, text=True, check=True)
        return

    filter_parts: list[str] = []
    concat_inputs: list[str] = []
    fade_sec = 0.025  # 25-30ms cut crossfade to eliminate clicks/pops

    for idx, seg in enumerate(keep_segments):
        s = float(seg["startSec"])
        e = float(seg["endSec"])
        dur = max(0.1, e - s)
        f_out_start = max(0.0, dur - fade_sec)
        label = f"a{idx}"
        filter_parts.append(
            f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d={fade_sec},afade=t=out:st={f_out_start:.3f}:d={fade_sec}[{label}]"
        )
        concat_inputs.append(f"[{label}]")

    filter_complex = ";".join(filter_parts) + f";{''.join(concat_inputs)}concat=n={len(keep_segments)}:v=0:a=1[outa]"
    cmd = [
        ffmpeg_bin,
        "-y",
        "-i",
        voiceover_path,
        "-filter_complex",
        filter_complex,
        "-map",
        "[outa]",
        "-ar",
        "44100",
        "-ac",
        "2",
        out_trimmed_wav,
    ]
    subprocess.run(cmd, capture_output=True, text=True, check=True)


def mix_with_audio_ducking(
    ffmpeg_bin: str,
    trimmed_vo_path: str,
    bgm_path: str | None,
    music_volume: float,
    ducking_ratio: float,
    out_mixed_wav: str,
) -> bool:
    if not bgm_path or not os.path.exists(bgm_path):
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            trimmed_vo_path,
            "-af",
            "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar",
            "44100",
            "-ac",
            "2",
            out_mixed_wav,
        ]
        subprocess.run(cmd, capture_output=True, text=True, check=True)
        return False

    # Sidechain compression ducks BGM cleanly whenever voiceover is active
    ratio = max(2.0, min(12.0, 2.0 + ducking_ratio * 8.0))
    vol = max(0.05, min(0.8, music_volume))
    filter_complex = (
        f"[0:a]asplit=2[vo_sc][vo_mix];"
        f"[1:a]aloop=loop=-1:size=2e+09,volume={vol:.2f}[bgm];"
        f"[bgm][vo_sc]sidechaincompress=threshold=0.02:ratio={ratio:.1f}:attack=40:release=280[bgm_ducked];"
        f"[vo_mix][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2,"
        f"loudnorm=I=-14:TP=-1.5:LRA=11[out]"
    )
    cmd = [
        ffmpeg_bin,
        "-y",
        "-i",
        trimmed_vo_path,
        "-i",
        bgm_path,
        "-filter_complex",
        filter_complex,
        "-map",
        "[out]",
        "-ar",
        "44100",
        "-ac",
        "2",
        out_mixed_wav,
    ]
    subprocess.run(cmd, capture_output=True, text=True, check=True)
    return True


def format_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    hrs = int(sec // 3600)
    mins = int((sec % 3600) // 60)
    secs = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs >= 100:
        secs += 1
        cs = 0
    return f"{hrs}:{mins:02d}:{secs:02d}.{cs:02d}"


def format_srt_time(sec: float) -> str:
    sec = max(0.0, sec)
    hrs = int(sec // 3600)
    mins = int((sec % 3600) // 60)
    secs = int(sec % 60)
    ms = int(round((sec - int(sec)) * 1000))
    if ms >= 1000:
        secs += 1
        ms = 0
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def write_caption_files(
    captions: list[dict[str, Any]],
    ass_path: str,
    srt_path: str,
    width: int,
    height: int,
    caption_style: str,
    language: str = "en",
) -> None:
    # Chunk into energetic 2-word uppercase blocks (video-use default)
    chunks: list[tuple[float, float, str]] = []
    for i in range(0, len(captions), 2):
        group = captions[i : i + 2]
        if not group:
            continue
        text = " ".join(str(w["word"]).upper() for w in group)
        st = float(group[0]["startSec"])
        en = float(group[-1]["endSec"])
        chunks.append((st, max(st + 0.15, en), text))

    font_size = 76 if height >= 1600 else 58
    margin_v = int(height * 0.18) if height >= 1600 else int(height * 0.10)
    font_name = "Nirmala UI" if language == "hi" else "Arial Black"
    primary_color = "&H00FFFF00" if caption_style == "neon_pill" else "&H00FFFFFF"
    outline_color = "&H00000000"

    ass_lines = [
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {width}",
        f"PlayResY: {height}",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Default,{font_name},{font_size},{primary_color},&H0038BDF8,{outline_color},&H80000000,-1,0,0,0,100,100,1,0,1,5,2,2,40,40,{margin_v},1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]

    srt_lines: list[str] = []
    for idx, (st, en, text) in enumerate(chunks, start=1):
        safe_text = text.replace("{", "(").replace("}", ")")
        ass_lines.append(
            f"Dialogue: 0,{format_ass_time(st)},{format_ass_time(en)},Default,,0,0,0,,{safe_text}"
        )
        srt_lines.append(f"{idx}")
        srt_lines.append(f"{format_srt_time(st)} --> {format_srt_time(en)}")
        srt_lines.append(text)
        srt_lines.append("")

    Path(ass_path).write_text("\n".join(ass_lines), encoding="utf-8")
    Path(srt_path).write_text("\n".join(srt_lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Autopremiere video-use editing processor")
    parser.add_argument("--config", required=True, help="Path to processor input JSON")
    args = parser.parse_args()

    cfg = json.loads(Path(args.config).read_text(encoding="utf-8"))
    ffmpeg_bin = cfg["ffmpegPath"]
    ffprobe_bin = cfg["ffprobePath"]
    voiceover_path = cfg["voiceoverPath"]
    bgm_path = cfg.get("bgmPath")
    captions = cfg.get("captions", [])
    edit_dir = cfg["editDir"]
    music_volume = float(cfg.get("musicVolume", 0.25))
    ducking_ratio = float(cfg.get("duckingRatio", 0.75))
    caption_style = cfg.get("captionStyle", "bold_pop")
    language = cfg.get("language", "en")
    max_duration_sec = min(60.0, max(10.0, float(cfg.get("maxDurationSec", 60.0))))
    width = int(cfg.get("width", 1080))
    height = int(cfg.get("height", 1920))

    os.makedirs(edit_dir, exist_ok=True)
    orig_dur = probe_duration(ffprobe_bin, voiceover_path)
    silences = detect_silences(ffmpeg_bin, voiceover_path)

    keep_segments, removed_segments, filler_words = build_edl_segments(
        orig_dur, silences, captions
    )
    remapped_captions = remap_captions(captions, keep_segments)

    trimmed_vo = os.path.join(edit_dir, "trimmed_voiceover.wav")
    render_trimmed_voiceover(ffmpeg_bin, voiceover_path, keep_segments, trimmed_vo)

    mixed_audio = os.path.join(edit_dir, "mixed_audio.wav")
    ducked = mix_with_audio_ducking(
        ffmpeg_bin, trimmed_vo, bgm_path, music_volume, ducking_ratio, mixed_audio
    )

    edited_dur = probe_duration(ffprobe_bin, mixed_audio)
    # Enforce hard duration cap (never exceeding user selected length or 60s)
    if edited_dur > max_duration_sec + 0.15:
        speed = min(1.45, edited_dur / max_duration_sec)
        capped_audio = os.path.join(edit_dir, "mixed_audio_capped.wav")
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            mixed_audio,
            "-af",
            f"atempo={speed:.4f},atrim=0:{max_duration_sec:.3f}",
            "-ar",
            "44100",
            "-ac",
            "2",
            capped_audio,
        ]
        subprocess.run(cmd, capture_output=True, text=True, check=True)
        os.replace(capped_audio, mixed_audio)
        edited_dur = probe_duration(ffprobe_bin, mixed_audio)
        remapped_captions = [
            {
                **c,
                "startSec": round(float(c["startSec"]) / speed, 3),
                "endSec": round(min(max_duration_sec, float(c["endSec"]) / speed), 3),
            }
            for c in remapped_captions
            if float(c["startSec"]) / speed < max_duration_sec
        ]

    removed_silence_sec = round(
        sum(
            float(seg["endSec"]) - float(seg["startSec"])
            for seg in removed_segments
            if seg["reason"] == "silence_removed"
        ),
        3,
    )

    ass_path = os.path.join(edit_dir, "captions.ass")
    srt_path = os.path.join(edit_dir, "captions.srt")
    write_caption_files(
        remapped_captions, ass_path, srt_path, width, height, caption_style, language
    )

    edl = {
        "originalDurationSec": round(orig_dur, 3),
        "editedDurationSec": round(edited_dur, 3),
        "removedSilenceSec": removed_silence_sec,
        "removedFillerCount": len(filler_words),
        "fillerWordsFound": filler_words,
        "audioDuckingApplied": ducked,
        "loudnessLufs": -14.0,
        "keepSegments": keep_segments,
        "removedSegments": removed_segments,
        "captions": remapped_captions,
    }

    edl_path = os.path.join(edit_dir, "edl.json")
    Path(edl_path).write_text(json.dumps(edl, indent=2), encoding="utf-8")
    print(json.dumps({"ok": True, "edlPath": edl_path, "mixedAudioPath": mixed_audio}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
