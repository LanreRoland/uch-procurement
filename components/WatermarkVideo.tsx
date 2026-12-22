"use client";

import { useEffect, useRef } from "react";

export default function WatermarkVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPlayback = () => {
      if (reducedMotion.matches) {
        video.pause();
        video.currentTime = 0;
      } else {
        void video.play().catch(() => undefined);
      }
    };

    syncPlayback();
    video.addEventListener("canplay", syncPlayback);
    reducedMotion.addEventListener("change", syncPlayback);
    return () => {
      video.removeEventListener("canplay", syncPlayback);
      reducedMotion.removeEventListener("change", syncPlayback);
    };
  }, []);

  return (
    <div className="site-watermark" aria-hidden="true">
      <video
        ref={videoRef}
        className="site-watermark-video"
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        poster="/uch-aerial-watermark.webp"
      >
        <source src="/uch-aerial-watermark-motion.mp4" type="video/mp4" />
      </video>
      <div className="site-watermark-overlay" />
    </div>
  );
}
