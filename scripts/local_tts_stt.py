#!/usr/bin/env python3
"""
Local neural TTS (Piper ONNX + Chatterbox TTS) and STT (Faster-Whisper CTranslate2)
worker invoked safely via stdin JSON by VoxelCast Studio's Express server.
"""
import json
import os
import shutil
import subprocess
import sys
import wave
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT_DIR / ".models"
PIPER_MODEL = MODELS_DIR / "piper" / "en_US-lessac-medium.onnx"
WHISPER_CACHE = MODELS_DIR / "faster-whisper"

EMOTION_PROSODY = {
    "excited": {"pitch_bias": 1.6, "speed_bias": 1.07, "noise": 0.78, "bass": 1.0, "treble": 3.5},
    "epic": {"pitch_bias": -2.0, "speed_bias": 0.94, "noise": 0.72, "bass": 4.2, "treble": 1.5},
    "happy": {"pitch_bias": 1.2, "speed_bias": 1.04, "noise": 0.70, "bass": 0.5, "treble": 2.5},
    "dramatic": {"pitch_bias": -1.3, "speed_bias": 0.91, "noise": 0.80, "bass": 3.2, "treble": 2.0},
    "shocked": {"pitch_bias": 2.4, "speed_bias": 1.12, "noise": 0.85, "bass": -1.0, "treble": 4.0},
    "calm": {"pitch_bias": -0.5, "speed_bias": 0.93, "noise": 0.45, "bass": 1.5, "treble": -1.5},
}


def shape_emotion_prosody(
    raw_wav: Path,
    out_wav: Path,
    sample_rate: int,
    emotion: str,
    pitch_shift: float,
    exaggeration: float,
) -> bool:
    """Applies safe, deterministic pitch/EQ/presence emotion shaping with ffmpeg."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        return False

    prof = EMOTION_PROSODY.get(emotion, EMOTION_PROSODY["excited"])
    # Combine user semitone shift + emotion bias scaled gently by exaggeration
    scale = 0.65 + 0.55 * max(0.0, min(1.0, exaggeration))
    total_semitones = max(-6.0, min(6.0, float(pitch_shift) + prof["pitch_bias"] * scale))
    pitch_ratio = 2.0 ** (total_semitones / 12.0)
    # Compensate tempo so pitch shift preserves crisp timing while remaining within ffmpeg atempo [0.5, 2.0]
    tempo_comp = max(0.6, min(1.8, 1.0 / pitch_ratio))
    target_rate = max(8000, min(96000, int(round(sample_rate * pitch_ratio))))

    bass_gain = round(prof["bass"] * scale, 2)
    treble_gain = round(prof["treble"] * scale, 2)

    filter_chain = (
        f"asetrate={target_rate},"
        f"aresample={sample_rate},"
        f"atempo={tempo_comp:.4f},"
        f"bass=g={bass_gain}:f=140,"
        f"treble=g={treble_gain}:f=3200,"
        f"acompressor=threshold=-16dB:ratio=2.8:attack=12:release=110,"
        f"alimiter=limit=0.95"
    )

    try:
        proc = subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-v",
                "error",
                "-i",
                str(raw_wav),
                "-af",
                filter_chain,
                "-ar",
                str(sample_rate),
                "-ac",
                "1",
                str(out_wav),
            ],
            shell=False,
            check=False,
            capture_output=True,
            timeout=20,
        )
        return proc.returncode == 0 and out_wav.exists() and out_wav.stat().st_size > 100
    except Exception:
        return False


def run_tts(payload: dict) -> dict:
    text = str(payload.get("text", "")).strip()
    if not text:
        raise ValueError("Empty text payload")

    engine = str(payload.get("engine", "piper")).lower()
    emotion = str(payload.get("emotion", "excited")).lower()
    if emotion not in EMOTION_PROSODY:
        emotion = "excited"

    speed = max(0.75, min(1.4, float(payload.get("speed", 1.0))))
    exaggeration = max(0.0, min(1.0, float(payload.get("exaggeration", 0.5))))
    cfg_weight = max(0.0, min(1.0, float(payload.get("cfg_weight", 0.5))))
    pitch_shift = max(-6.0, min(6.0, float(payload.get("pitch_shift", 0.0))))
    out_wav = Path(str(payload["out_wav"])).resolve()

    # Enforce output confinement inside .models/tmp
    tmp_root = (MODELS_DIR / "tmp").resolve()
    tmp_root.mkdir(parents=True, exist_ok=True)
    if not str(out_wav).startswith(str(tmp_root) + os.sep):
        raise ValueError("Output path must reside inside .models/tmp")

    if engine == "chatterbox":
        import torch
        import torchaudio
        from chatterbox.tts import ChatterboxTTS

        device = "cuda" if torch.cuda.is_available() else "cpu"
        model = ChatterboxTTS.from_pretrained(device=device)
        wav_tensor = model.generate(
            text,
            exaggeration=exaggeration,
            cfg_weight=cfg_weight,
        )
        torchaudio.save(str(out_wav), wav_tensor, model.sr)
        duration_sec = float(wav_tensor.shape[-1]) / float(model.sr)
        return {
            "engine": f"chatterbox_local_{device}",
            "emotion": emotion,
            "sampleRate": int(model.sr),
            "durationSec": round(duration_sec, 3),
            "wavPath": str(out_wav),
        }

    # Fast local CPU neural TTS via Piper ONNX + emotion prosody shaping
    try:
        from piper_tts import PiperVoice
        from piper_tts.config import SynthesisConfig
    except ImportError:
        from piper import PiperVoice
        from piper.config import SynthesisConfig

    if not PIPER_MODEL.exists():
        raise FileNotFoundError(f"Piper ONNX model not found at {PIPER_MODEL}")

    prof = EMOTION_PROSODY[emotion]
    effective_speed = max(0.75, min(1.45, speed * prof["speed_bias"]))

    voice = PiperVoice.load(str(PIPER_MODEL))
    syn_cfg = SynthesisConfig(
        length_scale=round(1.0 / effective_speed, 3),
        noise_scale=min(1.0, max(0.25, prof["noise"] * (0.7 + exaggeration * 0.45))),
        noise_w_scale=min(1.0, max(0.35, 0.65 + cfg_weight * 0.3)),
    )

    raw_wav = out_wav.with_name(out_wav.stem + "_raw.wav")
    try:
        with wave.open(str(raw_wav), "wb") as wav_file:
            voice.synthesize_wav(text, wav_file, syn_config=syn_cfg)

        with wave.open(str(raw_wav), "rb") as rf:
            rate = rf.getframerate()

        shaped = shape_emotion_prosody(
            raw_wav=raw_wav,
            out_wav=out_wav,
            sample_rate=rate,
            emotion=emotion,
            pitch_shift=pitch_shift,
            exaggeration=exaggeration,
        )
        if not shaped:
            shutil.copyfile(str(raw_wav), str(out_wav))
    finally:
        if raw_wav.exists():
            try:
                raw_wav.unlink()
            except OSError:
                pass

    with wave.open(str(out_wav), "rb") as rf:
        frames = rf.getnframes()
        rate = rf.getframerate()
        duration_sec = frames / float(rate) if rate else 0.0

    return {
        "engine": f"local_piper_neural_{emotion}",
        "emotion": emotion,
        "sampleRate": int(rate),
        "durationSec": round(duration_sec, 3),
        "wavPath": str(out_wav),
    }


def run_stt(payload: dict) -> dict:
    wav_path = Path(str(payload["wav_path"])).resolve()
    fps = 60 if int(payload.get("fps", 30)) == 60 else 30

    tmp_root = (MODELS_DIR / "tmp").resolve()
    if not str(wav_path).startswith(str(tmp_root) + os.sep):
        raise ValueError("Input WAV path must reside inside .models/tmp")
    if not wav_path.exists():
        raise FileNotFoundError(f"WAV file not found: {wav_path}")

    from faster_whisper import WhisperModel

    model = WhisperModel(
        "tiny.en",
        device="cpu",
        compute_type="int8",
        download_root=str(WHISPER_CACHE),
        local_files_only=True,
    )

    segments, info = model.transcribe(
        str(wav_path),
        beam_size=1,
        word_timestamps=True,
        vad_filter=False,
    )

    emphasis_keywords = {
        "diamond", "netherite", "storm", "lightning", "secret", "roblox",
        "minecraft", "sculta", "remotion", "deterministic", "instant",
        "viral", "epic", "sword", "treasure", "blizzard", "shorts",
        "tiktok", "youtube", "zero", "100%", "build", "ship",
    }

    words = []
    idx = 0
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            token = w.word.strip()
            if not token:
                continue
            start_sec = round(float(w.start), 3)
            end_sec = round(max(float(w.end), start_sec + 0.08), 3)
            start_frame = max(0, int(round(start_sec * fps)))
            end_frame = max(start_frame + 2, int(round(end_sec * fps)))
            clean = "".join(ch for ch in token if ch.isalnum() or ch == "%")
            is_emph = (
                clean.lower() in emphasis_keywords
                or "!" in token
                or (len(clean) >= 3 and clean.isupper() and any(c.isalpha() for c in clean))
            )
            words.append(
                {
                    "id": f"fw-{idx}-{start_frame}",
                    "word": token,
                    "startFrame": start_frame,
                    "endFrame": end_frame,
                    "startSec": start_sec,
                    "endSec": end_sec,
                    "confidence": round(float(getattr(w, "probability", 0.96)), 3),
                    "emphasis": is_emph,
                }
            )
            idx += 1

    return {
        "engine": "faster_whisper_local_tiny_en",
        "language": getattr(info, "language", "en"),
        "durationSec": round(float(getattr(info, "duration", 0.0)), 3),
        "wordTimings": words,
    }


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing command (tts | stt)"}))
        sys.exit(1)

    cmd = sys.argv[1]
    raw_input = sys.stdin.read()
    payload = json.loads(raw_input) if raw_input.strip() else {}

    try:
        if cmd == "tts":
            result = run_tts(payload)
        elif cmd == "stt":
            result = run_stt(payload)
        else:
            raise ValueError(f"Unsupported command: {cmd}")
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
