"use client";

import { useEffect, useId, useRef, useState } from "react";
import { HERO_VIDEO } from "./site-photos";
import { VideoSoundToggle } from "./video-sound-toggle";
import { claimVideoPlayback, subscribeOtherVideoPlay } from "./media-coordinator";

export function HeroFightTape() {
  const playerId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [attachSource, setAttachSource] = useState(false);
  const [preferMotion, setPreferMotion] = useState(true);
  const [muted, setMuted] = useState(true);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [pausedByOther, setPausedByOther] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPreferMotion(!media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // Pause hero video & audio as soon as the user scrolls past it or hides the tab.
  useEffect(() => {
    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.2);
        setInView(visible);
        if (!visible) {
          setPausedByOther(false);
        }
      },
      { threshold: [0, 0.2, 0.5] }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      setPageVisible(!document.hidden);
    };
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    return subscribeOtherVideoPlay(playerId, () => {
      setPausedByOther(true);
      videoRef.current?.pause();
    });
  }, [playerId]);

  // Poster paints first; defer attaching the autoplay source so LCP can settle on the poster.
  useEffect(() => {
    if (!preferMotion) return;
    let cancelled = false;
    const start = () => {
      if (!cancelled) setAttachSource(true);
    };
    const outer = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(start);
    });
    const fallback = window.setTimeout(start, 400);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(outer);
      window.clearTimeout(fallback);
    };
  }, [preferMotion]);

  useEffect(() => {
    if (!attachSource) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;

    if (!inView || !pageVisible || pausedByOther) {
      video.pause();
      return;
    }

    if (!muted) {
      claimVideoPlayback(playerId);
    }

    const play = video.play();
    if (play && typeof play.catch === "function") {
      play.catch(() => {
        /* Autoplay may be blocked; poster remains visible. */
      });
    }
  }, [attachSource, muted, inView, pageVisible, pausedByOther, playerId]);

  function handleMutedChange(nextMuted: boolean) {
    setMuted(nextMuted);
    if (!nextMuted) {
      setPausedByOther(false);
      claimVideoPlayback(playerId);
    }
  }

  return (
    <div ref={containerRef} className="relative z-20 w-full">
      <div className="relative border-2 border-black bg-white p-1 shadow-[8px_8px_0_0_#c8102e] sm:p-1.5 sm:shadow-[12px_12px_0_0_#c8102e]">
        {/* Intrinsic 9:16 frame: full video, no crop / letterbox box */}
        <div className="relative overflow-hidden border-2 border-black bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={HERO_VIDEO.poster}
            alt=""
            width={540}
            height={960}
            decoding="async"
            fetchPriority="high"
            className={`block h-auto w-full ${attachSource ? "invisible absolute inset-0" : ""}`}
          />

          {attachSource && (
            <video
              ref={videoRef}
              autoPlay
              muted={muted}
              loop
              playsInline
              preload="metadata"
              width={540}
              height={960}
              poster={HERO_VIDEO.poster}
              className="block h-auto w-full"
              src={HERO_VIDEO.src}
            >
              Up &apos;n Roll fight footage
            </video>
          )}

          {attachSource && (
            <div className="absolute bottom-2 left-2 right-2 z-10 flex justify-start sm:bottom-3 sm:left-3">
              <VideoSoundToggle videoRef={videoRef} muted={muted} onMutedChange={handleMutedChange} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
