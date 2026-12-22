"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import Image from "next/image";
import { GraduationCap, Calendar, Users, FileCheck, ArrowRight } from "lucide-react";
import { HeroVideoBackground, type HeroVideo } from "@/components/shared/hero-video-background";

// Seamless 3.25s loop. AV1 first (smallest), H.264 as fallback; 720p on phones.
const heroVideo: HeroVideo = {
  poster: withBasePath("/videos/sunlight-poster.webp"),
  desktop: [
    { src: withBasePath("/videos/sunlight-loop-1080.av1.mp4"), type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: withBasePath("/videos/sunlight-loop-1080.mp4"), type: 'video/mp4; codecs="avc1.640028"' },
  ],
  mobile: [{ src: withBasePath("/videos/sunlight-loop-720.mp4"), type: 'video/mp4; codecs="avc1.64001f"' }],
};

const steps = [
  { icon: FileCheck, title: "ยืนยันสิทธิ์สอบ", desc: "ยืนยันสิทธิ์สอบและชำระค่าธรรมเนียมสอบรอบสอง", color: "#16A34A" },
  { icon: Calendar, title: "ตรวจสอบสถานะ", desc: "ติดตามสถานะการสมัครได้ตลอดเวลา", color: "#2563EB" },
  { icon: Users, title: "ประกาศผล", desc: "ดูผลสอบคัดเลือกและลำดับสำรอง", color: "#F59E0B" },
  { icon: GraduationCap, title: "รายงานตัว", desc: "ยืนยันสิทธิ์เข้าศึกษาและมอบตัวออนไลน์", color: "#D4A017" },
];

/** Adds .is-visible to .reveal elements as they scroll into view (once). */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal:not(.is-visible)");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/**
 * Hero is square while it fills the screen; its bottom corners round off as the
 * page scrolls (scrubbed to scroll position, so scrolling back squares them again).
 */
function useHeroCornersOnScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hero = ref.current;
    if (!hero) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        hero,
        { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
        {
          borderBottomLeftRadius: () => (window.innerWidth < 768 ? 32 : 40),
          borderBottomRightRadius: () => (window.innerWidth < 768 ? 32 : 40),
          ease: "power1.out",
          scrollTrigger: {
            trigger: hero,
            start: "top top",
            end: "+=240",
            scrub: 0.4,
            invalidateOnRefresh: true,
          },
        },
      );
    }, hero);
    return () => ctx.revert();
  }, [ref]);
}

export default function LandingPage() {
  useScrollReveal();
  const heroRef = useRef<HTMLElement>(null);
  useHeroCornersOnScroll(heroRef);

  return (
    <div className="min-h-screen bg-white">
      {/* Navbar: glass logo + glass pill menu, floating over the hero */}
      <header className="absolute inset-x-0 top-0 z-20 px-4 pt-6 md:pt-8">
        <nav aria-label="เมนูหลัก" className="mx-auto flex max-w-[90rem] items-center justify-center gap-3">
          <Link
            href="/"
            aria-label="หน้าแรก โครงการ วมว. ม.ทักษิณ"
            className="glass flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
          >
            <Image src={withBasePath("/SCiUS_Logo.webp")} alt="" width={34} height={34} className="object-contain" priority />
          </Link>
          <div className="glass flex h-14 items-center gap-0.5 rounded-full px-2 sm:gap-1 sm:px-3">
            <Link href="/" aria-current="page" className="nav-link">
              หน้าแรก
            </Link>
            <a href="#steps" className="nav-link">
              ขั้นตอน
            </a>
            <Link href="/login" className="btn btn-sm ml-1">
              เข้าสู่ระบบ
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section
        ref={heroRef}
        className="relative isolate flex h-svh max-h-[80rem] min-h-[36rem] flex-col justify-between overflow-hidden bg-[#2b2116] p-4 text-white"
      >
        <div className="absolute inset-0 -z-10">
          <HeroVideoBackground video={heroVideo} />
          {/* Darken for white text: a light wash overall, stronger behind the copy */}
          <div aria-hidden className="absolute inset-0 z-10 bg-black/30" />
          <div
            aria-hidden
            className="absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.45),transparent_70%)]"
          />
        </div>

        {/* Spacer that keeps the copy centred between navbar and dock */}
        <div className="h-20 shrink-0" />

        <div className="mx-auto max-w-5xl px-2 text-center [text-shadow:0_1px_16px_rgb(0_0_0/0.45)]">
          <p className="blur-in glass mx-auto mb-6 inline-block max-w-full rounded-full px-4 py-1.5 text-base font-medium">
            รับสมัครนักเรียนชั้น ม.4
          </p>
          <h1
            className="blur-in text-balance text-[2.1rem] font-bold leading-[1.15] sm:text-6xl md:text-7xl"
            style={{ animationDelay: "80ms" }}
          >
            ระบบรับสมัครนักเรียน
            <br />
            โครงการ <span className="whitespace-nowrap">วมว. - ม.ทักษิณ</span>
            <br />
            รอบสอง
          </h1>
          <p
            className="blur-in mx-auto mt-5 max-w-2xl text-balance text-xl leading-relaxed text-white/90"
            style={{ animationDelay: "180ms" }}
          >
            ยืนยันสิทธิ์สอบ ติดตามสถานะ ดูประกาศผล และรายงานตัวออนไลน์ได้ในที่เดียว
          </p>
          <div className="blur-in mt-8 flex justify-center" style={{ animationDelay: "280ms" }}>
            <Link href="/login" className="btn btn-lg">
              เข้าสู่ระบบ
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Dock of the four steps */}
        <div className="flex justify-center pb-2">
          <ul
            aria-label="ขั้นตอนการรับสมัคร"
            className="glass blur-in flex items-end gap-3 rounded-[30px] p-3"
            style={{ animationDelay: "380ms" }}
          >
            {steps.map((s, i) => (
              <li key={s.title} className="dock-item">
                <a href={`#step-${i + 1}`} aria-label={s.title} className="block rounded-[0.95rem]">
                  <span className="dock-item-face" style={{ backgroundColor: s.color }}>
                    <s.icon className="h-7 w-7 text-white" aria-hidden />
                  </span>
                </a>
                <span className="dock-tooltip" aria-hidden>
                  {s.title}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Steps */}
      <section id="steps" className="relative isolate overflow-hidden px-4 pb-24 pt-20 text-stone-900 md:pt-24">
        {/* Faint warm light, echoing the sunlit window in the hero */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-40 -z-10 h-[32rem] bg-[radial-gradient(50%_50%_at_50%_50%,rgb(251_191_36/0.10),transparent_75%)]"
        />

        <div className="mx-auto max-w-6xl">
          <div className="reveal mx-auto max-w-2xl text-center">
            <p className="chip mb-5 text-base">ขั้นตอนการรับสมัคร</p>
            <h2 className="text-balance text-4xl font-bold leading-[1.15] md:text-5xl">
              ทุกขั้นตอน ทำได้ออนไลน์
            </h2>
            <p className="mt-4 text-balance text-lg leading-relaxed text-stone-500">
              ตั้งแต่ยืนยันสิทธิ์สอบจนถึงรายงานตัว เข้าสู่ระบบด้วยเลขประจำตัวประชาชนเพื่อเริ่มต้น
            </p>
          </div>

          <ol className="relative mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {/* Thread linking the steps (desktop) */}
            <div
              aria-hidden
              className="absolute inset-x-10 top-[3.1rem] -z-10 hidden h-px bg-gradient-to-r from-amber-300/0 via-amber-300/70 to-amber-300/0 lg:block"
            />
            {steps.map((item, i) => (
              <li
                key={item.title}
                id={`step-${i + 1}`}
                className="step-card reveal"
                style={{ "--reveal-delay": `${i * 100}ms` } as React.CSSProperties}
              >
                <div className="flex items-center justify-between">
                  <span className="step-num" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className="flex h-11 w-14 items-center justify-center rounded-[0.8rem] shadow-[inset_0_-3px_5px_rgb(0_0_0/0.18)]"
                    style={{ backgroundColor: item.color }}
                  >
                    <item.icon className="h-6 w-6 text-white" aria-hidden />
                  </span>
                </div>
                <h3 className="mt-1 text-xl font-bold sm:mt-3">
                  <span className="sr-only">ขั้นที่ {i + 1}: </span>
                  {item.title}
                </h3>
                <p className="leading-relaxed text-stone-500">{item.desc}</p>
              </li>
            ))}
          </ol>

          <div className="reveal mt-14 flex justify-center" style={{ "--reveal-delay": "150ms" } as React.CSSProperties}>
            <Link href="/login" className="btn btn-dark btn-lg">
              เริ่มต้นใช้งาน
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 text-center">
          <p className="text-sm leading-relaxed text-stone-500">
            ระบบสมัครสอบคัดเลือกนักเรียนเข้าเป็นนักเรียนชั้นมัธยมศึกษาปีที่ 4 โครงการ วมว. - ม.ทักษิณ คู่ศูนย์โรงเรียนป่าพะยอมพิทยาคม
          </p>
          <p className="mt-1 text-xs text-stone-400">
            พัฒนาระบบโดย อาจารย์ณัฐสิทธิ์ อุ่นแก้ว อาจารย์ประจำโครงการ วมว. - ม.ทักษิณ
          </p>
        </div>
      </footer>
    </div>
  );
}
