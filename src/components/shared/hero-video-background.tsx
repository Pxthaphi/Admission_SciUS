"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type Source = { src: string; type: string };

export type HeroVideo = {
  /** Shown until the video plays, and instead of it for reduced motion / data saver. */
  poster: string;
  /** Listed in order of preference (e.g. AV1 first, H.264 fallback). */
  desktop: Source[];
  mobile: Source[];
};

const MOBILE_QUERY = "(max-width: 767px)";

type Env = "pending" | "still" | "mobile" | "desktop";

/** Read once per page load: poster only for reduced motion or data saver. */
function readEnv(): Env {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (reduce || saveData) return "still";
  return window.matchMedia(MOBILE_QUERY).matches ? "mobile" : "desktop";
}
const noopSubscribe = () => () => {};

/** Full-bleed, muted, looping video background with a poster underneath. */
export function HeroVideoBackground({ video, className = "" }: { video: HeroVideo; className?: string }) {
  const env = useSyncExternalStore(noopSubscribe, readEnv, () => "pending" as Env);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  const showVideo = !failed && (env === "mobile" || env === "desktop");

  useEffect(() => {
    if (showVideo) ref.current?.play().catch(() => setFailed(true));
  }, [showVideo]);

  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden ${className}`.trim()}>
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${video.poster})` }} />
      {showVideo && (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          loop
          playsInline
          disablePictureInPicture
          preload="auto"
          poster={video.poster}
        >
          {(env === "mobile" ? video.mobile : video.desktop).map((s) => (
            <source key={s.src} src={s.src} type={s.type} />
          ))}
        </video>
      )}
    </div>
  );
}
