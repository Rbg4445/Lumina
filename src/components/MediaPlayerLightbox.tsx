import { useState, useEffect, useRef, MouseEvent as ReactMouseEvent } from 'react';
import { Icons } from "./Icons";
export interface LightboxMedia {
  url: string;
  name: string;
  type: 'image' | 'video';
}

interface MediaPlayerLightboxProps {
  mediaList: LightboxMedia[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export function MediaPlayerLightbox({
  mediaList,
  currentIndex,
  onClose,
  onNavigate,
}: MediaPlayerLightboxProps) {
  const currentMedia = mediaList[currentIndex];

  // Image zoom / pan / rotate states
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  // Video states
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  // Timeline scrub states
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Volume slider states
  const volumeSliderRef = useRef<HTMLDivElement | null>(null);
  const [isAdjustingVolume, setIsAdjustingVolume] = useState(false);

  // Reset zoom, pan, rotate when switching media
  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackSpeed(1);
    setShowSpeedMenu(false);
  }, [currentIndex]);

  // Handle global shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === ' ' && currentMedia?.type === 'video') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, currentMedia]);

  if (!currentMedia) return null;

  const handlePrev = () => {
    if (currentIndex > 0) {
      onNavigate(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < mediaList.length - 1) {
      onNavigate(currentIndex + 1);
    }
  };

  // Image actions
  const handleWheel = (e: React.WheelEvent) => {
    if (currentMedia.type !== 'image') return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 0.8;
    setZoom((z) => Math.min(Math.max(z * factor, 0.5), 10));
  };

  const startDrag = (e: ReactMouseEvent<HTMLImageElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const onDrag = (e: ReactMouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    });
  };

  const endDrag = () => {
    setIsDragging(false);
  };

  // Video Actions
  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const updateTime = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
  };

  const handleVideoLoaded = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
    videoRef.current.volume = isMuted ? 0 : volume;
    videoRef.current.playbackRate = playbackSpeed;
  };

  // Timeline scrub functions
  const scrub = (clientX: number) => {
    if (!videoRef.current || !timelineRef.current || duration === 0) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const percent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    videoRef.current.currentTime = percent * duration;
    setCurrentTime(percent * duration);
  };

  const handleTimelineMouseDown = (e: ReactMouseEvent) => {
    setIsScrubbing(true);
    scrub(e.clientX);
  };

  // Volume slider functions
  const adjustVolume = (clientX: number) => {
    if (!videoRef.current || !volumeSliderRef.current) return;
    const rect = volumeSliderRef.current.getBoundingClientRect();
    const percent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    videoRef.current.volume = percent;
    setVolume(percent);
    setIsMuted(percent === 0);
  };

  const handleVolumeMouseDown = (e: ReactMouseEvent) => {
    setIsAdjustingVolume(true);
    adjustVolume(e.clientX);
  };

  // Document mousemove/mouseup handlers for dragging scrub and volume sliders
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
    if (!videoRef.current) return;
    const nextMute = !isMuted;
    videoRef.current.muted = nextMute;
    setIsMuted(nextMute);
  };

  const selectSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedMenu(false);
  };

  const togglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await videoRef.current.requestPictureInPicture();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleFullscreen = () => {
    if (!videoRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      videoRef.current.requestFullscreen().catch(() => {});
    }
  };

  const formatVideoTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="media-lightbox-backdrop" onClick={onClose}>
      {/* Navigation Arrows */}
      {currentIndex > 0 && (
        <button
          className="media-lightbox-arrow prev"
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          title="Önceki Medya"
        >
          <Icons.ChevronLeft size={24} />
        </button>
      )}
      {currentIndex < mediaList.length - 1 && (
        <button
          className="media-lightbox-arrow next"
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          title="Sonraki Medya"
        >
          <Icons.ChevronRight size={24} />
        </button>
      )}

      {/* Top Header Controls */}
      <div className="media-lightbox-header" onClick={(e) => e.stopPropagation()}>
        <div className="media-lightbox-title">{currentMedia.name}</div>
        <button className="media-lightbox-close" onClick={onClose} title="Kapat (ESC)">
          <Icons.X size={24} />
        </button>
      </div>

      {/* Lightbox Container */}
      <div className="media-lightbox-container" onClick={onClose}>
        <div className="media-lightbox-content-wrapper" onClick={(e) => e.stopPropagation()}>
          {currentMedia.type === 'image' ? (
            <>
              <img
                src={currentMedia.url}
                alt={currentMedia.name}
                className="media-lightbox-image"
                onWheel={handleWheel}
                onMouseDown={startDrag}
                onMouseMove={onDrag}
                onMouseUp={endDrag}
                onMouseLeave={endDrag}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
                }}
                draggable={false}
              />

              {/* Bottom Image Toolbar */}
              <div className="media-lightbox-img-tools">
                <button
                  className="media-lightbox-btn"
                  onClick={() => setZoom((z) => Math.max(z - 0.25, 0.5))}
                  title="Uzaklaş"
                >
                  <Icons.Minus size={16} />
                </button>
                <span className="media-lightbox-zoom-indicator">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  className="media-lightbox-btn"
                  onClick={() => setZoom((z) => Math.min(z + 0.25, 10))}
                  title="Yakınlaş"
                >
                  <Icons.Plus size={16} />
                </button>
                <button
                  className="media-lightbox-btn"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="90° Döndür"
                >
                  <Icons.Rocket size={16} />
                </button>
                <a
                  className="media-lightbox-btn"
                  href={currentMedia.url}
                  download={currentMedia.name}
                  title="İndir"
                  style={{ textDecoration: 'none' }}
                >
                  <Icons.Download size={16} />
                </a>
              </div>
            </>
          ) : (
            <div className="media-lightbox-video-container">
              <video
                ref={videoRef}
                src={currentMedia.url}
                className="media-lightbox-video"
                onTimeUpdate={updateTime}
                onLoadedMetadata={handleVideoLoaded}
                onClick={togglePlay}
                onEnded={() => setIsPlaying(false)}
                preload="auto"
              />

              {/* Custom Video Controls Bar */}
              <div className="media-lightbox-controls">
                <button className="media-lightbox-btn" onClick={togglePlay}>
                  {isPlaying ? <Icons.Pause size={16} /> : <Icons.Play size={16} />}
                </button>

                {/* Video Scrub Timeline */}
                <div
                  ref={timelineRef}
                  className="media-lightbox-timeline-container"
                  onMouseDown={handleTimelineMouseDown}
                >
                  <div className="media-lightbox-timeline">
                    <div
                      className="media-lightbox-timeline-fill"
                      style={{ width: `${progressPercent}%` }}
                    />
                    <div
                      className="media-lightbox-timeline-thumb"
                      style={{ left: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Video Time Indicator */}
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
                </span>

                {/* Volume Wrapper */}
                <div className="media-lightbox-volume-wrapper">
                  <button className="media-lightbox-btn" onClick={toggleMute}>
                    {isMuted ? <Icons.VolumeX size={16} /> : volume > 0.5 ? <Icons.Volume2 size={16} /> : <Icons.Volume1 size={16} />}
                  </button>
                  <div
                    ref={volumeSliderRef}
                    className="media-lightbox-volume-slider"
                    onMouseDown={handleVolumeMouseDown}
                  >
                    <div
                      className="media-lightbox-volume-fill"
                      style={{ width: `${isMuted ? 0 : volume * 100}%` }}
                    />
                  </div>
                </div>

                {/* Playback Speed Control */}
                <div className="media-lightbox-speed-menu">
                  <button
                    className="media-lightbox-btn"
                    onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  >
                    {playbackSpeed}x
                  </button>
                  {showSpeedMenu && (
                    <div className="media-lightbox-speed-options">
                      {[0.5, 1.0, 1.25, 1.5, 2.0].map((s) => (
                        <div
                          key={s}
                          className={`media-lightbox-speed-opt ${
                            playbackSpeed === s ? 'active' : ''
                          }`}
                          onClick={() => selectSpeed(s)}
                        >
                          {s}x
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Picture in Picture */}
                <button className="media-lightbox-btn" onClick={togglePiP} title="Mini Oynatıcı">
                  <Icons.Monitor size={16} />
                </button>

                {/* Fullscreen */}
                <button
                  className="media-lightbox-btn"
                  onClick={toggleFullscreen}
                  title="Tam Ekran"
                >
                  <Icons.Maximize size={16} />
                </button>

                {/* Video Download */}
                <a
                  className="media-lightbox-btn"
                  href={currentMedia.url}
                  download={currentMedia.name}
                  title="İndir"
                  style={{ textDecoration: 'none' }}
                >
                  <Icons.Download size={16} />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
