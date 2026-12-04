import React, { useState, useEffect, useRef } from 'react';
import {
  Headphones,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  ChevronDown,
  Flame,
  CloudRain,
  Coffee,
  Sparkles,
} from 'lucide-react';

interface AmbientSprintWidgetProps {
  currentWordCount: number;
  dailyGoal?: number;
  onSprintComplete?: () => void;
}

type SoundscapeType = 'rain' | 'hearth' | 'cafe';

/**
 * Procedural Web Audio API soundscape generator + Writing Sprint Timer
 * with a live session word-count progress ring. Zero external audio assets required.
 */
export const AmbientSprintWidget: React.FC<AmbientSprintWidgetProps> = ({
  currentWordCount,
  dailyGoal = 500,
  onSprintComplete,
}) => {
  const [open, setOpen] = useState(false);
  const [presetMinutes, setPresetMinutes] = useState<15 | 25 | 45>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [baselineWords] = useState(currentWordCount);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [activeSound, setActiveSound] = useState<SoundscapeType>('rain');
  const [volume, setVolume] = useState(0.35);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const sessionWords = Math.max(0, currentWordCount - baselineWords);
  const goalProgress = Math.min(1, sessionWords / Math.max(1, dailyGoal));

  // Close popover on click outside
  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  // Sprint countdown timer
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          onSprintComplete?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, onSprintComplete]);

  // Procedural Web Audio API ambient noise generator
  useEffect(() => {
    if (!soundEnabled) {
      try {
        sourceNodeRef.current?.stop();
      } catch {
        // Ignore already-stopped source
      }
      sourceNodeRef.current = null;
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Shape noise color per soundscape
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (activeSound === 'hearth') {
        // Warm brownian rumble + occasional gentle crackle
        lastOut = (lastOut + 0.02 * white) / 1.02;
        const crackle = Math.random() > 0.9994 ? (Math.random() * 0.45) : 0;
        data[i] = lastOut * 2.4 + crackle;
      } else if (activeSound === 'cafe') {
        // Mid-warm pink-ish murmur
        lastOut = (lastOut + 0.06 * white) / 1.06;
        data[i] = lastOut * 1.6 + white * 0.06;
      } else {
        // Soft rain (filtered pink noise)
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 1.9 + white * 0.12;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = activeSound === 'hearth' ? 420 : activeSound === 'cafe' ? 750 : 1250;

    const gain = ctx.createGain();
    gain.gain.value = volume * 0.35;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    sourceNodeRef.current = source;
    gainNodeRef.current = gain;

    return () => {
      try {
        source.stop();
      } catch {
        // Ignore
      }
    };
  }, [soundEnabled, activeSound]);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume * 0.35;
    }
  }, [volume]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-all ${
          running || soundEnabled
            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
            : 'hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)]'
        }`}
        title="Writing Sprint Timer & Ambient Soundscapes"
      >
        <Headphones className={`w-3.5 h-3.5 ${soundEnabled ? 'text-amber-500 animate-pulse-soft' : ''}`} />
        <span className="font-mono text-[10px] tabular-nums">
          {running ? `${mins}:${secs}` : `${sessionWords}w`}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-3xl bg-white/95 dark:bg-[#202124]/95 garlea-glass border border-gray-200 dark:border-gray-700 shadow-2xl p-4 space-y-4 z-50 animate-scale-in">
          {/* Session Goal Progress */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#202124] dark:text-[#e8eaed] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Session Sprint</span>
              </div>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                +{sessionWords} / {dailyGoal} words this session
              </p>
            </div>
            <div className="relative w-10 h-10 flex items-center justify-center">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-black/10 dark:text-white/10"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={88}
                  strokeDashoffset={88 - 88 * goalProgress}
                  strokeLinecap="round"
                  className="text-amber-500 transition-all duration-300"
                />
              </svg>
              <span className="absolute text-[9px] font-mono font-bold">
                {Math.round(goalProgress * 100)}%
              </span>
            </div>
          </div>

          {/* Sprint Timer */}
          <div className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-lg font-mono font-bold tabular-nums">
                <Timer className="w-4 h-4 text-amber-500" />
                <span>
                  {mins}:{secs}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {([15, 25, 45] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setPresetMinutes(m);
                      setSecondsLeft(m * 60);
                      setRunning(false);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold transition-colors ${
                      presetMinutes === m
                        ? 'bg-amber-500 text-white'
                        : 'bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors"
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? 'Pause' : 'Start Sprint'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                }}
                className="p-1.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
                title="Reset Timer"
                aria-label="Reset Sprint Timer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Ambient Soundscapes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                Ambient Audio
              </span>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                  soundEnabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-black/5 dark:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                <span>{soundEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'rain', label: 'Rain', icon: CloudRain },
                  { id: 'hearth', label: 'Hearth', icon: Flame },
                  { id: 'cafe', label: 'Café', icon: Coffee },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveSound(id);
                    if (!soundEnabled) setSoundEnabled(true);
                  }}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[11px] font-medium transition-all ${
                    activeSound === id && soundEnabled
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                      : 'border-gray-200/80 dark:border-gray-700/80 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-amber-500 h-1.5 cursor-pointer"
              aria-label="Ambient sound volume"
            />
          </div>
        </div>
      )}
    </div>
  );
};
