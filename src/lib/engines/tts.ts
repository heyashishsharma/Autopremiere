import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveFfmpegPath, resolveFfprobePath } from "../binaries";
import { getEnvValue } from "../env";
import type {
  CaptionWord,
  DialogueLine,
  MusicMood,
  StoryCharacterDef,
  VideoLanguage,
  VideoScript,
} from "../types";

const execFileAsync = promisify(execFile);

interface TurnSpec {
  sceneIdx: number;
  turnIdx: number;
  speakerId: string;
  speakerName: string;
  speakerColor: string;
  voiceGender: "female" | "male" | "neutral";
  text: string;
}

interface TurnAudioClip {
  turn: TurnSpec;
  filePath: string;
  durationSec: number;
  captions: CaptionWord[];
}

function writePcm16BufferAsWav(
  filePath: string,
  pcmBytes: Buffer,
  sampleRate = 24000,
  numChannels = 1
): void {
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  fs.writeFileSync(filePath, Buffer.concat([header, pcmBytes]));
}

function writePcmWav(filePath: string, samples: Float32Array, sampleRate = 24000): void {
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm.writeInt16LE(Math.round(clamped * 32767), i * 2);
  }
  writePcm16BufferAsWav(filePath, pcm, sampleRate, 1);
}

async function probeAudioDuration(audioPath: string, fallbackSec: number): Promise<number> {
  try {
    const ffprobeBin = resolveFfprobePath();
    const { stdout } = await execFileAsync(
      ffprobeBin,
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        audioPath,
      ],
      { timeout: 8000 }
    );
    const val = Number.parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0.35 ? val : fallbackSec;
  } catch {
    return fallbackSec;
  }
}

function estimateWordCaptions(
  text: string,
  totalSec: number,
  turn?: Pick<TurnSpec, "speakerId" | "speakerName" | "speakerColor">
): CaptionWord[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0);
  let cursor = 0.04;
  const activeSpan = Math.max(0.4, totalSec - 0.1);
  return words.map((w) => {
    const weight = Math.max(2, w.length);
    const dur = (activeSpan * weight) / totalWeight;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number((cursor + dur * 0.92).toFixed(3));
    cursor += dur;
    return {
      word: w,
      startSec,
      endSec,
      speakerId: turn?.speakerId,
      speakerName: turn?.speakerName,
      speakerColor: turn?.speakerColor,
      isFiller: false,
      confidence: 0.92,
    };
  });
}

function buildWordsFromElevenLabsAlignment(
  alignment: {
    characters: string[];
    character_start_times_seconds: number[];
    character_end_times_seconds: number[];
  },
  turn?: Pick<TurnSpec, "speakerId" | "speakerName" | "speakerColor">
): CaptionWord[] {
  const words: CaptionWord[] = [];
  let buf = "";
  let wordStart = -1;
  let wordEnd = 0;

  for (let i = 0; i < alignment.characters.length; i++) {
    const ch = alignment.characters[i];
    const st = alignment.character_start_times_seconds[i] ?? wordEnd;
    const en = alignment.character_end_times_seconds[i] ?? st + 0.08;

    if (/\s/.test(ch)) {
      if (buf.length > 0) {
        const bare = buf.toLowerCase().replace(/[^a-z]/g, "");
        words.push({
          word: buf,
          startSec: Number(wordStart.toFixed(3)),
          endSec: Number(wordEnd.toFixed(3)),
          speakerId: turn?.speakerId,
          speakerName: turn?.speakerName,
          speakerColor: turn?.speakerColor,
          isFiller: bare === "umm" || bare === "uh" || bare === "er",
        });
        buf = "";
        wordStart = -1;
      }
    } else {
      if (wordStart < 0) wordStart = st;
      buf += ch;
      wordEnd = en;
    }
  }

  if (buf.length > 0) {
    const bare = buf.toLowerCase().replace(/[^a-z]/g, "");
    words.push({
      word: buf,
      startSec: Number(wordStart.toFixed(3)),
      endSec: Number(wordEnd.toFixed(3)),
      speakerId: turn?.speakerId,
      speakerName: turn?.speakerName,
      speakerColor: turn?.speakerColor,
      isFiller: bare === "umm" || bare === "uh" || bare === "er",
    });
  }

  return words;
}

function extractTurnsFromScript(script: VideoScript): TurnSpec[] {
  const charMap = new Map<string, StoryCharacterDef>();
  for (const c of script.characters ?? []) {
    charMap.set(c.id, c);
  }

  const turns: TurnSpec[] = [];
  for (const scene of script.scenes) {
    const rawDialogue: DialogueLine[] =
      scene.dialogue && scene.dialogue.length > 0
        ? scene.dialogue
        : [
            {
              speakerId: scene.speakerId || "char_1",
              speakerName: scene.speakerName || charMap.get("char_1")?.name || "Maya",
              text: scene.narration,
              emotion: scene.visuals?.characterExpression ?? "curious",
              action: scene.visuals?.characterAction ?? "talking" in [] ? "holding_prop" : scene.visuals?.characterAction ?? "holding_prop",
              durationSec: scene.durationSec,
            },
          ];

    rawDialogue.forEach((line, turnIdx) => {
      const text = (line.text || "").trim();
      if (!text) return;
      const charDef = charMap.get(line.speakerId);
      const fallbackGender =
        line.speakerId === "char_2" ? "male" : "female";
      turns.push({
        sceneIdx: scene.index,
        turnIdx,
        speakerId: line.speakerId || (turnIdx % 2 === 0 ? "char_1" : "char_2"),
        speakerName: charDef?.name || line.speakerName || (turnIdx % 2 === 0 ? "Maya" : "Leo"),
        speakerColor:
          charDef?.jacketColor || (line.speakerId === "char_2" ? "#f59e0b" : "#38bdf8"),
        voiceGender: charDef?.voiceGender || fallbackGender,
        text,
      });
    });
  }
  return turns;
}

/** Merge multi-turn clip tracks with a crisp conversational beat gap and update script timings cleanly. */
async function assembleTurnTracksAndSyncScript(params: {
  script: VideoScript;
  clips: TurnAudioClip[];
  outputWavPath: string;
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
}> {
  const { script, clips, outputWavPath } = params;
  const ffmpegBin = resolveFfmpegPath();
  const gapSec = 0.08;

  if (clips.length === 1) {
    await execFileAsync(
      ffmpegBin,
      ["-y", "-i", clips[0].filePath, "-ar", "24000", "-ac", "1", outputWavPath],
      { timeout: 25000 }
    );
  } else {
    const inputs: string[] = [];
    const filterParts: string[] = [];
    const concatRefs: string[] = [];
    clips.forEach((c, idx) => {
      inputs.push("-i", c.filePath);
      const pad = idx < clips.length - 1 ? `,apad=pad_dur=${gapSec}` : "";
      filterParts.push(
        `[${idx}:a]aresample=24000,aformat=sample_fmts=s16:channel_layouts=mono${pad}[a${idx}]`
      );
      concatRefs.push(`[a${idx}]`);
    });
    const filterComplex = `${filterParts.join(";")};${concatRefs.join("")}concat=n=${clips.length}:v=0:a=1[outa]`;
    await execFileAsync(
      ffmpegBin,
      [
        "-y",
        ...inputs,
        "-filter_complex",
        filterComplex,
        "-map",
        "[outa]",
        "-ar",
        "24000",
        "-ac",
        "1",
        outputWavPath,
      ],
      { timeout: 45000 }
    );
  }

  let cursorSec = 0;
  const allCaptions: CaptionWord[] = [];

  // Recompute exact scene & dialogue line timings from measured audio clips
  const sceneBounds = new Map<number, { startSec: number; endSec: number }>();

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const startSec = Number(cursorSec.toFixed(3));
    const spokenEnd = startSec + clip.durationSec;

    for (const cw of clip.captions) {
      allCaptions.push({
        ...cw,
        startSec: Number((startSec + cw.startSec).toFixed(3)),
        endSec: Number((startSec + cw.endSec).toFixed(3)),
        speakerId: clip.turn.speakerId,
        speakerName: clip.turn.speakerName,
        speakerColor: clip.turn.speakerColor,
      });
    }

    const scene = script.scenes.find((s) => s.index === clip.turn.sceneIdx);
    const line = scene?.dialogue?.[clip.turn.turnIdx];
    const padAfter = i < clips.length - 1 ? gapSec : 0;
    const turnEnd = Number((spokenEnd + padAfter).toFixed(3));

    if (line) {
      line.startSec = startSec;
      line.endSec = turnEnd;
      line.durationSec = Number((turnEnd - startSec).toFixed(2));
    }

    const prev = sceneBounds.get(clip.turn.sceneIdx);
    if (!prev) {
      sceneBounds.set(clip.turn.sceneIdx, { startSec, endSec: turnEnd });
    } else {
      prev.endSec = Math.max(prev.endSec, turnEnd);
    }

    cursorSec = spokenEnd + padAfter;
  }

  // Update each scene's startSec & durationSec cleanly
  for (const scene of script.scenes) {
    const b = sceneBounds.get(scene.index);
    if (b) {
      scene.startSec = Number(b.startSec.toFixed(2));
      scene.durationSec = Number(Math.max(1.2, b.endSec - b.startSec).toFixed(2));
    }
  }

  const probedDur = await probeAudioDuration(outputWavPath, cursorSec);
  script.totalDurationSec = Number(Math.max(probedDur, cursorSec).toFixed(2));

  return {
    voiceoverPath: outputWavPath,
    captions: allCaptions,
    durationSec: script.totalDurationSec,
  };
}

interface ElevenLabsVoiceInfo {
  voice_id: string;
  category?: string;
  labels?: Record<string, string>;
}

async function discoverCharacterVoicesElevenLabs(
  apiKey: string,
  preferredVoiceId: string
): Promise<{
  femalePool: string[];
  malePool: string[];
  allAccessible: string[];
}> {
  const recFemale = ["EXAVITQu4vr4xnSDxMaL", "21m00Tcm4TlvDq8ikWAM"]; // Sarah, Rachel
  const recMale = [
    preferredVoiceId,
    "JBFqnCBsd6RMkjVDRZzb", // George
    "TX3LPaxmHKxFdv7VOQHJ", // Liam
    "CwhRBWXzGAHq8TQ4Fs17", // Roger
  ].filter(Boolean);

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = (await res.json()) as { voices?: ElevenLabsVoiceInfo[] };
      const voices = data.voices ?? [];
      const femalePool: string[] = [];
      const malePool: string[] = [];
      const allAccessible: string[] = [];

      for (const v of voices) {
        allAccessible.push(v.voice_id);
        const gender = (v.labels?.gender || "").toLowerCase();
        if (gender === "female") femalePool.push(v.voice_id);
        else if (gender === "male") malePool.push(v.voice_id);
      }

      if (preferredVoiceId && allAccessible.includes(preferredVoiceId)) {
        if (!malePool.includes(preferredVoiceId)) malePool.unshift(preferredVoiceId);
      }
      if (femalePool.length === 0 && allAccessible.length > 1) {
        femalePool.push(
          allAccessible.find((id) => id !== malePool[0]) || allAccessible[0]
        );
      }
      if (malePool.length === 0 && allAccessible.length > 0) {
        malePool.push(
          allAccessible.find((id) => id !== femalePool[0]) || allAccessible[0]
        );
      }
      return { femalePool, malePool, allAccessible };
    }
  } catch {
    // fall back below
  }

  return {
    femalePool: recFemale,
    malePool: recMale,
    allAccessible: Array.from(new Set([...recMale, ...recFemale])),
  };
}

async function synthesizeTurnElevenLabs(params: {
  apiKey: string;
  voiceCandidates: string[];
  text: string;
  outPath: string;
  turn: TurnSpec;
  warnings: string[];
}): Promise<{ durationSec: number; captions: CaptionWord[]; usedVoiceId: string } | null> {
  for (const candidateId of params.voiceCandidates) {
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
          candidateId
        )}/with-timestamps`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": params.apiKey,
          },
          body: JSON.stringify({
            text: params.text,
            model_id: "eleven_multilingual_v2",
            voice_settings: { stability: 0.45, similarity_boost: 0.8 },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          audio_base64?: string;
          alignment?: {
            characters: string[];
            character_start_times_seconds: number[];
            character_end_times_seconds: number[];
          };
        };
        if (data.audio_base64) {
          fs.writeFileSync(params.outPath, Buffer.from(data.audio_base64, "base64"));
          const probedDur = await probeAudioDuration(params.outPath, 2.5);
          const captions = data.alignment
            ? buildWordsFromElevenLabsAlignment(data.alignment, params.turn)
            : estimateWordCaptions(params.text, probedDur, params.turn);
          const lastWordEnd =
            captions.length > 0 ? captions[captions.length - 1].endSec + 0.06 : probedDur;
          return {
            durationSec: Number(Math.max(probedDur, lastWordEnd).toFixed(3)),
            captions,
            usedVoiceId: candidateId,
          };
        }
      } else {
        const errBody = (await res.text()).slice(0, 140);
        params.warnings.push(
          `ElevenLabs turn (${params.turn.speakerName}) ${candidateId} HTTP ${res.status}: ${errBody}`
        );
        if (res.status === 402 || res.status === 404) continue;
      }
    } catch (err) {
      params.warnings.push(
        `ElevenLabs turn (${params.turn.speakerName}) error: ${
          err instanceof Error ? err.message : "unknown"
        }`
      );
    }

    // Standard flash endpoint fallback
    try {
      const resStd = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(candidateId)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": params.apiKey,
          },
          body: JSON.stringify({
            text: params.text,
            model_id: "eleven_flash_v2_5",
          }),
          signal: AbortSignal.timeout(25000),
        }
      );
      if (resStd.ok) {
        fs.writeFileSync(params.outPath, Buffer.from(await resStd.arrayBuffer()));
        const probedDur = await probeAudioDuration(params.outPath, 2.5);
        return {
          durationSec: probedDur,
          captions: estimateWordCaptions(params.text, probedDur, params.turn),
          usedVoiceId: candidateId,
        };
      }
    } catch {
      // continue
    }
  }
  return null;
}

async function tryElevenLabsMultiVoice(params: {
  apiKey: string;
  preferredVoiceId: string;
  script: VideoScript;
  turns: TurnSpec[];
  audioDir: string;
  warnings: string[];
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
  voiceSummary: string;
} | null> {
  const { femalePool, malePool, allAccessible } =
    await discoverCharacterVoicesElevenLabs(params.apiKey, params.preferredVoiceId);

  const clips: TurnAudioClip[] = [];
  const usedVoicesBySpeaker = new Map<string, string>();

  for (let i = 0; i < params.turns.length; i++) {
    const turn = params.turns[i];
    const cachedVoice = usedVoicesBySpeaker.get(turn.speakerId);
    const otherSpeakerVoice = Array.from(usedVoicesBySpeaker.entries()).find(
      ([sid]) => sid !== turn.speakerId
    )?.[1];

    let candidates: string[];
    if (cachedVoice) {
      candidates = [cachedVoice];
    } else if (turn.voiceGender === "female") {
      candidates = [
        ...femalePool.filter((id) => id !== otherSpeakerVoice),
        ...allAccessible.filter((id) => id !== otherSpeakerVoice),
        ...allAccessible,
      ];
    } else {
      candidates = [
        ...malePool.filter((id) => id !== otherSpeakerVoice),
        ...allAccessible.filter((id) => id !== otherSpeakerVoice),
        ...allAccessible,
      ];
    }

    const uniqueCandidates = Array.from(new Set(candidates)).slice(0, 4);
    const turnMp3 = path.join(params.audioDir, `turn-${i + 1}.mp3`);
    const res = await synthesizeTurnElevenLabs({
      apiKey: params.apiKey,
      voiceCandidates: uniqueCandidates,
      text: turn.text,
      outPath: turnMp3,
      turn,
      warnings: params.warnings,
    });
    if (!res) return null;

    usedVoicesBySpeaker.set(turn.speakerId, res.usedVoiceId);
    clips.push({
      turn,
      filePath: turnMp3,
      durationSec: res.durationSec,
      captions: res.captions,
    });
  }

  const outWav = path.join(params.audioDir, "voiceover.wav");
  const assembled = await assembleTurnTracksAndSyncScript({
    script: params.script,
    clips,
    outputWavPath: outWav,
  });

  const voiceSummary = Array.from(usedVoicesBySpeaker.entries())
    .map(([sid, vid]) => `${sid}=${vid.slice(0, 6)}`)
    .join(", ");

  return { ...assembled, voiceSummary };
}

async function tryGeminiMultiVoiceTts(params: {
  apiKey: string;
  script: VideoScript;
  turns: TurnSpec[];
  language: VideoLanguage;
  audioDir: string;
  warnings: string[];
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
} | null> {
  const models = ["gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"];
  const clips: TurnAudioClip[] = [];

  for (let i = 0; i < params.turns.length; i++) {
    const turn = params.turns[i];
    const voiceName = turn.voiceGender === "female" ? "Aoede" : "Charon";
    const promptPrefix =
      params.language === "hi"
        ? `Speak this single dialogue line as character ${turn.speakerName} in expressive Hindi (Devanagari):`
        : `Speak this single dialogue line naturally as ${turn.speakerName} in an animated conversation:`;

    let savedTurn: string | null = null;
    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            params.apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${promptPrefix}\n"${turn.text}"` }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            }),
            signal: AbortSignal.timeout(25000),
          }
        );
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
            };
          }>;
        };
        const inline = data.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        )?.inlineData;
        if (!inline?.data) continue;

        const audioBuf = Buffer.from(inline.data, "base64");
        const wavPath = path.join(params.audioDir, `turn-${i + 1}.wav`);
        if (inline.mimeType?.includes("wav")) {
          fs.writeFileSync(wavPath, audioBuf);
        } else {
          const rateMatch = inline.mimeType?.match(/rate=(\d+)/);
          const sr = rateMatch ? Number.parseInt(rateMatch[1], 10) : 24000;
          writePcm16BufferAsWav(wavPath, audioBuf, sr, 1);
        }
        savedTurn = wavPath;
        break;
      } catch {
        // try next model
      }
    }

    if (!savedTurn) {
      params.warnings.push(`Gemini TTS failed on turn ${i + 1} (${turn.speakerName})`);
      return null;
    }

    const dur = await probeAudioDuration(savedTurn, 2.5);
    clips.push({
      turn,
      filePath: savedTurn,
      durationSec: dur,
      captions: estimateWordCaptions(turn.text, dur, turn),
    });
  }

  return assembleTurnTracksAndSyncScript({
    script: params.script,
    clips,
    outputWavPath: path.join(params.audioDir, "voiceover.wav"),
  });
}

async function tryOpenAiMultiVoiceTts(params: {
  apiKey: string;
  script: VideoScript;
  turns: TurnSpec[];
  audioDir: string;
  warnings: string[];
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
} | null> {
  const clips: TurnAudioClip[] = [];

  for (let i = 0; i < params.turns.length; i++) {
    const turn = params.turns[i];
    const voice = turn.voiceGender === "female" ? "nova" : "onyx";
    try {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice,
          input: turn.text,
          response_format: "mp3",
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) return null;

      const mp3Path = path.join(params.audioDir, `turn-${i + 1}.mp3`);
      fs.writeFileSync(mp3Path, Buffer.from(await res.arrayBuffer()));
      const dur = await probeAudioDuration(mp3Path, 2.5);
      clips.push({
        turn,
        filePath: mp3Path,
        durationSec: dur,
        captions: estimateWordCaptions(turn.text, dur, turn),
      });
    } catch (err) {
      params.warnings.push(
        `OpenAI TTS error: ${err instanceof Error ? err.message : "unknown"}`
      );
      return null;
    }
  }

  return assembleTurnTracksAndSyncScript({
    script: params.script,
    clips,
    outputWavPath: path.join(params.audioDir, "voiceover.wav"),
  });
}

function synthesizeLocalMultiVoiceWav(
  script: VideoScript,
  turns: TurnSpec[],
  outputPath: string
): { captions: CaptionWord[]; durationSec: number } {
  const sampleRate = 24000;
  let cursorSec = 0.25;
  const allCaptions: CaptionWord[] = [];

  const sceneBounds = new Map<number, { startSec: number; endSec: number }>();

  for (let tIdx = 0; tIdx < turns.length; tIdx++) {
    const turn = turns[tIdx];
    const words = turn.text.trim().split(/\s+/).filter(Boolean);
    const estTurnDur = Math.max(1.4, words.length * 0.34);
    const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0) || 1;
    const turnStart = cursorSec;

    for (const w of words) {
      const weight = Math.max(2, w.length);
      const wordDur = (estTurnDur * weight) / totalWeight;
      const startSec = Number(cursorSec.toFixed(3));
      const endSec = Number((cursorSec + wordDur * 0.88).toFixed(3));
      allCaptions.push({
        word: w,
        startSec,
        endSec,
        speakerId: turn.speakerId,
        speakerName: turn.speakerName,
        speakerColor: turn.speakerColor,
        isFiller: false,
        confidence: 0.96,
      });
      cursorSec += wordDur;
    }

    const turnEnd = Number((cursorSec + 0.14).toFixed(3));
    const scene = script.scenes.find((s) => s.index === turn.sceneIdx);
    const line = scene?.dialogue?.[turn.turnIdx];
    if (line) {
      line.startSec = Number(turnStart.toFixed(2));
      line.endSec = turnEnd;
      line.durationSec = Number((turnEnd - turnStart).toFixed(2));
    }
    const prev = sceneBounds.get(turn.sceneIdx);
    if (!prev) sceneBounds.set(turn.sceneIdx, { startSec: turnStart, endSec: turnEnd });
    else prev.endSec = Math.max(prev.endSec, turnEnd);

    cursorSec = turnEnd;
  }

  for (const scene of script.scenes) {
    const b = sceneBounds.get(scene.index);
    if (b) {
      scene.startSec = Number(b.startSec.toFixed(2));
      scene.durationSec = Number(Math.max(1.4, b.endSec - b.startSec).toFixed(2));
    }
  }

  const totalSec = Number((cursorSec + 0.3).toFixed(2));
  script.totalDurationSec = totalSec;

  const totalSamples = Math.ceil(totalSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  for (const w of allCaptions) {
    const startSample = Math.floor(w.startSec * sampleRate);
    const endSample = Math.min(totalSamples - 1, Math.floor(w.endSec * sampleRate));
    const len = Math.max(1, endSample - startSample);
    const isSecondChar = w.speakerId === "char_2";
    const charSeed = w.word.charCodeAt(0) % 10;
    // Distinct pitch register per character (high bright vs deep warm)
    const baseFreq = (isSecondChar ? 128 : 210) + charSeed * 4.2;

    for (let i = startSample; i < endSample; i++) {
      const localT = (i - startSample) / sampleRate;
      const progress = (i - startSample) / len;
      const env = Math.sin(Math.PI * progress) * 0.34;
      const f0 = baseFreq + Math.sin(localT * 14) * 6;
      const signal =
        0.55 * Math.sin(2 * Math.PI * f0 * localT) +
        0.28 * Math.sin(2 * Math.PI * f0 * 2.02 * localT) +
        0.17 * Math.sin(2 * Math.PI * f0 * 3.1 * localT);
      samples[i] += signal * env;
    }
  }

  writePcmWav(outputPath, samples, sampleRate);
  return { captions: allCaptions, durationSec: totalSec };
}

export function synthesizeBackgroundMusicWav(
  mood: MusicMood,
  durationSec: number,
  outputPath: string
): string | null {
  if (mood === "none") return null;
  const sampleRate = 24000;
  const totalSamples = Math.ceil(Math.max(4, durationSec + 2) * sampleRate);
  const samples = new Float32Array(totalSamples);

  const chordFreqs: Record<Exclude<MusicMood, "none">, number[][]> = {
    energetic: [
      [220, 277.18, 329.63],
      [196, 246.94, 293.66],
      [174.61, 220, 261.63],
      [164.81, 207.65, 246.94],
    ],
    ambient: [
      [130.81, 196.0, 246.94],
      [146.83, 220.0, 261.63],
    ],
    lofi: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
    ],
  };

  const progression = chordFreqs[mood];
  const barSec = mood === "energetic" ? 1.5 : 3.0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / barSec) % progression.length;
    const freqs = progression[chordIdx];
    const barPos = (t % barSec) / barSec;

    let pad = 0;
    for (const f of freqs) {
      pad += Math.sin(2 * Math.PI * f * t) / freqs.length;
    }

    const pulseFreq = mood === "energetic" ? 2.0 : mood === "lofi" ? 1.0 : 0.35;
    const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * pulseFreq * t);
    const barFade = Math.min(1, barPos * 8) * Math.min(1, (1 - barPos) * 8 + 0.3);
    const masterIn = Math.min(1, t / 0.6);
    const masterOut = Math.min(1, Math.max(0, (durationSec + 1.5 - t) / 0.8));

    samples[i] = pad * 0.22 * pulse * barFade * masterIn * masterOut;
  }

  writePcmWav(outputPath, samples, sampleRate);
  return outputPath;
}

export async function synthesizeVoiceoverAndMusic(params: {
  script: VideoScript;
  musicMood: MusicMood;
  language?: VideoLanguage;
  audioDir: string;
}): Promise<{
  voiceoverPath: string;
  bgmPath: string | null;
  captions: CaptionWord[];
  durationSec: number;
  provider: "elevenlabs" | "gemini-tts" | "openai-tts" | "local-formant";
  voiceSummary?: string;
  warnings: string[];
}> {
  const { script, musicMood, audioDir } = params;
  const language: VideoLanguage = params.language === "hi" ? "hi" : "en";
  const warnings: string[] = [];
  fs.mkdirSync(audioDir, { recursive: true });

  const turns = extractTurnsFromScript(script);
  const elevenKey = getEnvValue("ELEVENLABS_API_KEY");
  const voiceId = getEnvValue("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb");

  // 1. Multi-Voice Character-by-Character ElevenLabs Synthesis
  if (elevenKey && turns.length > 0) {
    const elResult = await tryElevenLabsMultiVoice({
      apiKey: elevenKey,
      preferredVoiceId: voiceId,
      script,
      turns,
      audioDir,
      warnings,
    });
    if (elResult) {
      const bgmPath = synthesizeBackgroundMusicWav(
        musicMood,
        elResult.durationSec,
        path.join(audioDir, "bgm.wav")
      );
      return {
        voiceoverPath: elResult.voiceoverPath,
        bgmPath,
        captions: elResult.captions,
        durationSec: elResult.durationSec,
        provider: "elevenlabs",
        voiceSummary: elResult.voiceSummary,
        warnings,
      };
    }
  }

  // 2. Multi-Voice Gemini Native TTS Fallback
  const geminiKey = getEnvValue("GEMINI_API_KEY");
  if (geminiKey && turns.length > 0) {
    const gemResult = await tryGeminiMultiVoiceTts({
      apiKey: geminiKey,
      script,
      turns,
      language,
      audioDir,
      warnings,
    });
    if (gemResult) {
      const bgmPath = synthesizeBackgroundMusicWav(
        musicMood,
        gemResult.durationSec,
        path.join(audioDir, "bgm.wav")
      );
      return {
        voiceoverPath: gemResult.voiceoverPath,
        bgmPath,
        captions: gemResult.captions,
        durationSec: gemResult.durationSec,
        provider: "gemini-tts",
        warnings,
      };
    }
  }

  // 3. Multi-Voice OpenAI TTS Fallback
  const openAiKey = getEnvValue("OPENAI_API_KEY");
  if (openAiKey && turns.length > 0) {
    const oaiResult = await tryOpenAiMultiVoiceTts({
      apiKey: openAiKey,
      script,
      turns,
      audioDir,
      warnings,
    });
    if (oaiResult) {
      const bgmPath = synthesizeBackgroundMusicWav(
        musicMood,
        oaiResult.durationSec,
        path.join(audioDir, "bgm.wav")
      );
      return {
        voiceoverPath: oaiResult.voiceoverPath,
        bgmPath,
        captions: oaiResult.captions,
        durationSec: oaiResult.durationSec,
        provider: "openai-tts",
        warnings,
      };
    }
  }

  // 4. Local Deterministic Multi-Voice Formant Fallback
  const wavPath = path.join(audioDir, "voiceover.wav");
  const { captions, durationSec } = synthesizeLocalMultiVoiceWav(
    script,
    turns,
    wavPath
  );
  const bgmPath = synthesizeBackgroundMusicWav(
    musicMood,
    durationSec,
    path.join(audioDir, "bgm.wav")
  );

  return {
    voiceoverPath: wavPath,
    bgmPath,
    captions,
    durationSec,
    provider: "local-formant",
    warnings,
  };
}
