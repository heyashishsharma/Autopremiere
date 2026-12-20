import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolveFfprobePath } from "../binaries";
import { getEnvValue } from "../env";
import type { CaptionWord, MusicMood, VideoLanguage, VideoScript } from "../types";

const execFileAsync = promisify(execFile);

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
    return Number.isFinite(val) && val > 0.5 ? val : fallbackSec;
  } catch {
    return fallbackSec;
  }
}

function estimateWordCaptions(text: string, totalSec: number): CaptionWord[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0);
  let cursor = 0.08;
  const activeSpan = Math.max(1, totalSec - 0.16);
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
      isFiller: false,
      confidence: 0.92,
    };
  });
}

function synthesizeLocalVoiceoverWav(
  script: VideoScript,
  outputPath: string
): { captions: CaptionWord[]; durationSec: number } {
  const sampleRate = 24000;
  const introGapSec = 0.5;
  let cursorSec = introGapSec;
  const sceneWordTimings: Array<{ word: string; startSec: number; endSec: number }> = [];

  for (let sIdx = 0; sIdx < script.scenes.length; sIdx++) {
    const scene = script.scenes[sIdx];
    const words = scene.narration.trim().split(/\s+/).filter(Boolean);

    if (sIdx === 1) {
      sceneWordTimings.push({
        word: "umm",
        startSec: Number(cursorSec.toFixed(3)),
        endSec: Number((cursorSec + 0.28).toFixed(3)),
      });
      cursorSec += 0.34;
    }

    const rawSceneSpeechSec = Math.max(2.0, scene.durationSec - 0.35);
    const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0) || 1;

    for (const w of words) {
      const weight = Math.max(2, w.length);
      const wordDur = (rawSceneSpeechSec * weight) / totalWeight;
      const startSec = Number(cursorSec.toFixed(3));
      const endSec = Number((cursorSec + wordDur * 0.88).toFixed(3));
      sceneWordTimings.push({ word: w, startSec, endSec });
      cursorSec += wordDur;
    }

    if (sIdx < script.scenes.length - 1) {
      cursorSec += 0.45;
    }
  }

  const allCaptions = sceneWordTimings.map((item) => {
    const bare = item.word.toLowerCase().replace(/[^a-z]/g, "");
    return {
      word: item.word,
      startSec: item.startSec,
      endSec: item.endSec,
      isFiller: bare === "umm" || bare === "uh" || bare === "er",
      confidence: 0.97,
    };
  });

  const totalSec = Number((cursorSec + 0.4).toFixed(2));
  const totalSamples = Math.ceil(totalSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  for (const w of allCaptions) {
    const startSample = Math.floor(w.startSec * sampleRate);
    const endSample = Math.min(totalSamples - 1, Math.floor(w.endSec * sampleRate));
    const len = Math.max(1, endSample - startSample);
    const charSeed = w.word.charCodeAt(0) % 12;
    const baseFreq = w.isFiller ? 115 : 140 + charSeed * 4.5;

    for (let i = startSample; i < endSample; i++) {
      const localT = (i - startSample) / sampleRate;
      const progress = (i - startSample) / len;
      const env = Math.sin(Math.PI * progress) * 0.35;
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

function buildWordsFromElevenLabsAlignment(alignment: {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}): CaptionWord[] {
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
      isFiller: bare === "umm" || bare === "uh" || bare === "er",
    });
  }

  return words;
}

async function discoverAccessibleElevenLabsVoices(
  apiKey: string,
  preferredVoiceId: string
): Promise<string[]> {
  const candidates: string[] = [];
  if (preferredVoiceId) candidates.push(preferredVoiceId);

  const recommendedFree = [
    "JBFqnCBsd6RMkjVDRZzb", // George
    "TX3LPaxmHKxFdv7VOQHJ", // Liam
    "EXAVITQu4vr4xnSDxMaL", // Sarah
    "CwhRBWXzGAHq8TQ4Fs17", // Roger
  ];

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        voices?: Array<{ voice_id: string; category?: string }>;
      };
      const voices = data.voices ?? [];
      for (const v of voices) {
        if (v.category === "cloned" || v.category === "generated") {
          if (!candidates.includes(v.voice_id)) candidates.push(v.voice_id);
        }
      }
      for (const rec of recommendedFree) {
        if (voices.some((v) => v.voice_id === rec) && !candidates.includes(rec)) {
          candidates.push(rec);
        }
      }
      for (const v of voices) {
        if (!candidates.includes(v.voice_id)) candidates.push(v.voice_id);
      }
      return candidates.slice(0, 6);
    }
  } catch {
    // ignore discovery error and fall back to recommended list
  }

  for (const rec of recommendedFree) {
    if (!candidates.includes(rec)) candidates.push(rec);
  }
  return candidates;
}

async function tryElevenLabsSynthesis(params: {
  apiKey: string;
  voiceId: string;
  text: string;
  audioDir: string;
  warnings: string[];
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
  usedVoiceId: string;
} | null> {
  const voiceCandidates = await discoverAccessibleElevenLabsVoices(
    params.apiKey,
    params.voiceId
  );

  for (const candidateId of voiceCandidates) {
    // Try /with-timestamps first for exact word alignment
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(candidateId)}/with-timestamps`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": params.apiKey,
          },
          body: JSON.stringify({
            text: params.text,
            model_id: "eleven_multilingual_v2",
            voice_settings: { stability: 0.48, similarity_boost: 0.78 },
          }),
          signal: AbortSignal.timeout(30000),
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
          const mp3Path = path.join(params.audioDir, "voiceover.mp3");
          fs.writeFileSync(mp3Path, Buffer.from(data.audio_base64, "base64"));
          const probedDur = await probeAudioDuration(mp3Path, 14);
          const captions = data.alignment
            ? buildWordsFromElevenLabsAlignment(data.alignment)
            : estimateWordCaptions(params.text, probedDur);
          const dur =
            captions.length > 0
              ? Math.max(probedDur, captions[captions.length - 1].endSec + 0.35)
              : probedDur;
          return {
            voiceoverPath: mp3Path,
            captions,
            durationSec: dur,
            usedVoiceId: candidateId,
          };
        }
      } else {
        const errBody = (await res.text()).slice(0, 180);
        params.warnings.push(
          `ElevenLabs voice ${candidateId} (/with-timestamps) HTTP ${res.status}: ${errBody}`
        );
        // If voice itself isn't allowed on plan (402/404), try next accessible voice
        if (res.status === 402 || res.status === 404) {
          continue;
        }
      }
    } catch (err) {
      params.warnings.push(
        `ElevenLabs voice ${candidateId} error: ${err instanceof Error ? err.message : "unknown"}`
      );
    }

    // Try standard stream endpoint as fallback on same accessible voice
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
          signal: AbortSignal.timeout(30000),
        }
      );
      if (resStd.ok) {
        const mp3Path = path.join(params.audioDir, "voiceover.mp3");
        fs.writeFileSync(mp3Path, Buffer.from(await resStd.arrayBuffer()));
        const probedDur = await probeAudioDuration(mp3Path, 14);
        return {
          voiceoverPath: mp3Path,
          captions: estimateWordCaptions(params.text, probedDur),
          durationSec: probedDur,
          usedVoiceId: candidateId,
        };
      }
    } catch {
      // continue to next voice
    }
  }

  return null;
}

async function tryGeminiTts(params: {
  apiKey: string;
  text: string;
  language: VideoLanguage;
  audioDir: string;
  warnings: string[];
}): Promise<{
  voiceoverPath: string;
  captions: CaptionWord[];
  durationSec: number;
} | null> {
  const models = ["gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"];
  const promptPrefix =
    params.language === "hi"
      ? "Read this Hindi Devanagari short-form story narration naturally with clear expressive Hindi pronunciation:"
      : "Read this short-form video narration naturally with clear storytelling pacing:";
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
            contents: [
              {
                parts: [
                  {
                    text: `${promptPrefix}\n\n${params.text}`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: "Charon" },
                },
              },
            },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );
      if (!res.ok) {
        const errTxt = (await res.text()).slice(0, 140);
        params.warnings.push(`Gemini TTS (${model}) HTTP ${res.status}: ${errTxt}`);
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
      };
      const inline = data.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      )?.inlineData;
      if (!inline?.data) continue;

      const audioBuf = Buffer.from(inline.data, "base64");
      const wavPath = path.join(params.audioDir, "voiceover.wav");
      if (inline.mimeType?.includes("wav")) {
        fs.writeFileSync(wavPath, audioBuf);
      } else {
        const rateMatch = inline.mimeType?.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number.parseInt(rateMatch[1], 10) : 24000;
        writePcm16BufferAsWav(wavPath, audioBuf, sampleRate, 1);
      }

      const probedDur = await probeAudioDuration(wavPath, 14);
      return {
        voiceoverPath: wavPath,
        captions: estimateWordCaptions(params.text, probedDur),
        durationSec: probedDur,
      };
    } catch (err) {
      params.warnings.push(
        `Gemini TTS (${model}) error: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }
  return null;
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
  warnings: string[];
}> {
  const { script, musicMood, audioDir } = params;
  const language: VideoLanguage = params.language === "hi" ? "hi" : "en";
  const warnings: string[] = [];
  const elevenKey = getEnvValue("ELEVENLABS_API_KEY");
  const voiceId = getEnvValue("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb");

  // 1. ElevenLabs TTS with automatic accessible-voice recovery
  if (elevenKey) {
    const elResult = await tryElevenLabsSynthesis({
      apiKey: elevenKey,
      voiceId,
      text: script.narrationFullText,
      audioDir,
      warnings,
    });
    if (elResult) {
      if (elResult.usedVoiceId !== voiceId) {
        warnings.push(
          `Configured ElevenLabs voice ${voiceId} required paid tier; auto-switched to accessible voice ${elResult.usedVoiceId}.`
        );
      }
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
        warnings,
      };
    }
  }

  // 2. Gemini Native TTS fallback
  const geminiKey = getEnvValue("GEMINI_API_KEY");
  if (geminiKey) {
    const gemResult = await tryGeminiTts({
      apiKey: geminiKey,
      text: script.narrationFullText,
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

  // 3. OpenAI TTS fallback
  const openAiKey = getEnvValue("OPENAI_API_KEY");
  if (openAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice: "onyx",
          input: script.narrationFullText,
          response_format: "mp3",
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const mp3Path = path.join(audioDir, "voiceover.mp3");
        fs.writeFileSync(mp3Path, buf);
        const dur = await probeAudioDuration(mp3Path, script.totalDurationSec);
        const bgmPath = synthesizeBackgroundMusicWav(
          musicMood,
          dur,
          path.join(audioDir, "bgm.wav")
        );
        return {
          voiceoverPath: mp3Path,
          bgmPath,
          captions: estimateWordCaptions(script.narrationFullText, dur),
          durationSec: dur,
          provider: "openai-tts",
          warnings,
        };
      } else {
        warnings.push(`OpenAI TTS HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
      }
    } catch (err) {
      warnings.push(
        `OpenAI TTS error: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }

  // 4. Local deterministic fallback
  const wavPath = path.join(audioDir, "voiceover.wav");
  const { captions, durationSec } = synthesizeLocalVoiceoverWav(script, wavPath);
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
