import type { HeroVideo } from "@/components/shared/hero-video-background";

/** Flower on water, slowed to half speed with interpolated frames; seamless 19s loop, square crop. */
export const waterVideo: HeroVideo = {
  poster: "/videos/water-poster.webp",
  desktop: [
    { src: "/videos/water-loop-1080.av1.mp4", type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: "/videos/water-loop-1080.mp4", type: 'video/mp4; codecs="avc1.640028"' },
  ],
  mobile: [
    { src: "/videos/water-loop-720.av1.mp4", type: 'video/mp4; codecs="av01.0.05M.08"' },
    { src: "/videos/water-loop-720.mp4", type: 'video/mp4; codecs="avc1.64001f"' },
  ],
};
