import { useState, useRef, useEffect, MouseEvent as ReactMouseEvent } from 'react';
import { Icons } from './Icons';

interface CustomAudioPlayerProps {
  src: string;
  fileName: string;
}

export function CustomAudioPlayer({ src, fileName }: CustomAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const volumeSliderRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isAdjustingVolume, setIsAdjustingVolume] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current || isScrubbing) return;
    setCurrentTime(audioRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    setDuration(audioRef.current.duration);
    audioRef.current.volume = isMuted ? 0 : volume;
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const scrub = (clientX: number) => {
    if (!audioRef.current || !timelineRef.current || duration === 0) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const percent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    audioRef.current.currentTime = percent * duration;
    setCurrentTime(percent * duration);
  };

  const handleTimelineMouseDown = (e: ReactMouseEvent) => {
    setIsScrubbing(true);
    scrub(e.clientX);
  };

  const adjustVolume = (clientX: number) => {
    if (!audioRef.current || !volumeSliderRef.current) return;
    const rect = volumeSliderRef.current.getBoundingClientRect();
    const percent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    audioRef.current.volume = percent;
    setVolume(percent);
    setIsMuted(percent === 0);
  };

  const handleVolumeMouseDown = (e: ReactMouseEvent) => {
    setIsAdjustingVolume(true);
    adjustVolume(e.clientX);
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isScrubbing) {
        scrub(e.clientX);
      }
      if (isAdjustingVolume) {
        adjustVolume(e.clientX);
      }
    };

    const handleGlobalMouseUp = () => {
      setIsScrubbing(false);
      setIsAdjustingVolume(false);
    };

    if (isScrubbing || isAdjustingVolume) {
      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleGlobalMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isScrubbing, isAdjustingVolume, duration]);

  const toggleMute = () => {
    if (!audioRef.current) return;
    const nextMute = !isMuted;
    audioRef.current.muted = nextMute;
    setIsMuted(nextMute);
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="custom-audio-player">
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => setIsPlaying(false)}
        preload="metadata"
      />

      <div className="audio-header">
        <button className="audio-play-btn" onClick={togglePlay}>
          {isPlaying ? '⏸' : '▶'}
        </button>
        <div className="audio-info">
          <div className="audio-title">{fileName}</div>
          <div className="audio-meta">
            <span>Müzik Dosyası</span>
            <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Scrub Timeline */}
      <div
        ref={timelineRef}
        className="audio-scrub-bar-container"
        onMouseDown={handleTimelineMouseDown}
      >
        <div className="audio-scrub-bar">
          <div
            className="audio-scrub-fill"
            style={{ width: `${progressPercent}%` }}
          />
          <div
            className="audio-scrub-thumb"
            style={{ left: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Volume Controls & Actions */}
      <div className="audio-controls-row">
        <div className="audio-volume-control">
          <button className="audio-volume-btn" onClick={toggleMute}>
            {isMuted ? <Icons.VolumeX size={14} /> : volume > 0.5 ? <Icons.Volume2 size={14} /> : <Icons.Volume1 size={14} />}
          </button>
          <div
            ref={volumeSliderRef}
            className="audio-vol-slider"
            onMouseDown={handleVolumeMouseDown}
          >
            <div
              className="audio-vol-fill"
              style={{ width: `${isMuted ? 0 : volume * 100}%` }}
            />
          </div>
        </div>

        <a
          href={src}
          download={fileName}
          className="audio-volume-btn"
          title="İndir"
          style={{ fontSize: 13, textDecoration: 'none' }}
        >
          <Icons.Download size={13} />
        </a>
      </div>
    </div>
  );
}
