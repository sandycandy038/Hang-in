import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Mic, AlertCircle } from 'lucide-react';

const formatTime = (value) => {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export default function VoiceMessagePlayer({ src, outgoing = false, compact = false }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const [failureReason, setFailureReason] = useState('');
  const progress = duration ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    setPlaying(false);
    setDuration(0);
    setCurrentTime(0);
    setFailed(false);
    setFailureReason('');
  }, [src]);

  const reportPlaybackError = (audio) => {
    setPlaying(false);
    setFailed(true);
    const code = audio?.error?.code;
    const messages = {
      1: 'Playback was interrupted.',
      2: 'Could not download the audio. Check the Telegram media function.',
      3: 'The audio file is damaged or could not be decoded.',
      4: 'This browser does not support this audio format.',
    };
    setFailureReason(messages[code] || 'Could not load the audio file.');
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        if (failed) audio.load();
        setFailed(false);
        setFailureReason('');
        await audio.play();
      } catch (error) {
        console.warn('Voice message playback failed:', error);
        reportPlaybackError(audio);
      }
    } else {
      audio.pause();
    }
  };

  const seek = (event) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    audio.currentTime = ratio * audio.duration;
    setCurrentTime(audio.currentTime);
  };

  return (
    <div className={`flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-2.5 shadow-lg ${compact ? 'w-[min(300px,70vw)]' : 'w-[min(360px,75vw)]'} ${outgoing ? 'border-indigo-200/15 bg-indigo-300/[0.11]' : 'border-white/[0.09] bg-[#11131c]/90'}`}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        playsInline
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime || 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrentTime(0); if (audioRef.current) audioRef.current.currentTime = 0; }}
        onError={(event) => reportPlaybackError(event.currentTarget)}
        className="sr-only"
      />
      <button type="button" onClick={togglePlayback} aria-label={failed ? 'Retry voice message' : playing ? 'Pause voice message' : 'Play voice message'} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-300 to-violet-500 text-[#11131c] shadow-md shadow-indigo-950/40 transition hover:scale-105">
        {failed ? <AlertCircle className="h-4 w-4" /> : playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-300"><Mic className="h-3 w-3 shrink-0 text-indigo-200" />Voice message</span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">{formatTime(currentTime)} <span className="text-slate-600">/</span> {formatTime(duration)}</span>
        </div>
        <button type="button" onClick={seek} disabled={!duration || failed} aria-label="Seek voice message" className="group flex h-4 w-full items-center disabled:cursor-default">
          <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10 transition group-hover:h-2">
            <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-indigo-300 to-violet-400" style={{ width: `${progress}%` }} />
          </span>
        </button>
        {failed && <span role="status" className="mt-0.5 block text-[9px] font-semibold leading-4 text-rose-200">{failureReason}</span>}
      </div>
    </div>
  );
}
