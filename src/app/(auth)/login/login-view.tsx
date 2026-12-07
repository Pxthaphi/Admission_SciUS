"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Swal from "sweetalert2";
import { ArrowRight, Eye, EyeOff, IdCard, Loader2, Lock, UserRound } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/validators";
import { useWelcomeStore } from "@/lib/welcome-store";
import { HeroVideoBackground, type HeroVideo } from "@/components/shared/hero-video-background";

// Flower on water, slowed to half speed with interpolated frames; seamless 19s loop, square crop.
const loginVideo: HeroVideo = {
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

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shows only the last three digits, in the usual X-XXXX-XXXXX-XX-X grouping. */
const maskNationalId = (id: string) => `x-xxxx-xxxxx-${id.slice(10, 12)}-${id.slice(12)}`;

/**
 * Sign-in screen. Students (default) sign in with their national ID only.
 * Staff use /login?staff, which nothing on the student screen links to.
 */
export function LoginView({ staff }: { staff: boolean }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const triggerWelcome = useWelcomeStore((s) => s.trigger);
  const welcomeActive = useWelcomeStore((s) => s.show);

  const { register, handleSubmit, control, setValue } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const identifier = useWatch({ control, name: "identifier" }) ?? "";
  const password = useWatch({ control, name: "password" }) ?? "";
  const canSubmit = staff ? identifier.trim() !== "" && password !== "" : /^\d{13}$/.test(identifier);

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true);
    try {
      const result = await signIn("credentials", {
        identifier: data.identifier,
        password: staff ? data.password || "" : "",
        redirect: false,
      });
      if (result?.error) {
        setIsLoading(false);
        await Swal.fire({
          icon: "error",
          title: staff ? "เข้าสู่ระบบไม่สำเร็จ" : "ไม่พบข้อมูลผู้สมัคร",
          html:
            `<span class="swal-emph">${staff ? escapeHtml(data.identifier) : maskNationalId(data.identifier)}</span>` +
            (staff
              ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
              : "ยังไม่มีเลขประจำตัวประชาชนนี้ในระบบ<br>กรุณาตรวจสอบแล้วลองอีกครั้ง") +
            `<span class="swal-note">หากยังเข้าสู่ระบบไม่ได้ โปรดติดต่อเจ้าหน้าที่โครงการ</span>`,
          showCloseButton: true,
          confirmButtonText: "ลองอีกครั้ง",
        });
        return;
      }

      const session = await (await fetch("/api/auth/session")).json();
      const userName = session?.user?.name || "ผู้ใช้งาน";
      const redirectUrl = session?.user?.role === "student" ? "/student/profile" : "/admin/dashboard";
      triggerWelcome(userName);
      router.push(redirectUrl);
    } catch {
      setIsLoading(false);
      await Swal.fire({
        icon: "warning",
        title: "เชื่อมต่อระบบไม่ได้",
        text: "กรุณาตรวจสอบอินเทอร์เน็ต แล้วลองใหม่อีกครั้ง",
        showCloseButton: true,
        confirmButtonText: "ตกลง",
      });
    }
  };

  return (
    <main className="relative min-h-svh lg:flex lg:flex-row-reverse lg:bg-white">
      {/* Video: full-screen background on phones/tablets, framed panel on the right on desktop */}
      <aside className="fixed inset-0 overflow-hidden bg-[#0f3b3d] lg:sticky lg:inset-auto lg:top-3 lg:m-3 lg:h-[calc(100svh-1.5rem)] lg:w-[48%] lg:shrink-0 lg:rounded-[2rem]">
        <HeroVideoBackground video={loginVideo} />
        <div aria-hidden className="absolute inset-0 bg-black/35 lg:bg-gradient-to-t lg:from-black/55 lg:via-black/5 lg:to-black/10" />
        <div className="absolute inset-x-0 bottom-0 hidden p-10 text-white lg:block">
          <p className="glass inline-block rounded-full px-3.5 py-1 text-sm font-medium">รับสมัครนักเรียนชั้น ม.4</p>
          <p className="mt-3 text-4xl font-bold leading-tight [text-shadow:0_1px_12px_rgb(0_0_0/0.35)]">
            โครงการห้องเรียนวิทยาศาสตร์
            <br />
            มหาวิทยาลัยทักษิณ
          </p>
        </div>
      </aside>

      <section className="relative z-10 flex min-h-svh flex-1 flex-col px-5 py-6 sm:px-10 lg:px-16 lg:py-10">
        <header>
          <Link href="/" aria-label="กลับหน้าแรก" className="inline-flex items-center gap-3 rounded-full">
            <span className="glass flex h-11 w-11 items-center justify-center rounded-full lg:bg-transparent lg:bg-none lg:shadow-none lg:backdrop-blur-none">
              <Image src="/SCiUS_Logo.webp" alt="" width={40} height={40} className="h-8 w-8 object-contain lg:h-10 lg:w-10" priority />
            </span>
            <span className="leading-tight text-white lg:text-stone-900">
              <span className="block font-bold">โครงการ วมว.</span>
              <span className="block text-sm text-white/75 lg:text-stone-500">มหาวิทยาลัยทักษิณ</span>
            </span>
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-8">
          <div
            className={`w-full max-w-sm rounded-[2rem] bg-white p-6 shadow-[0_32px_64px_-24px_rgb(0_0_0/0.5)] transition-all duration-500 sm:p-8 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none ${welcomeActive ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}
          >
            <h1 className="text-center text-3xl font-bold text-stone-900 sm:text-4xl">
              {staff ? "เข้าสู่ระบบเจ้าหน้าที่" : "เข้าสู่ระบบ"}
            </h1>
            <p className="mt-2 text-center text-stone-500">
              {staff ? "สำหรับเจ้าหน้าที่และผู้ดูแลระบบของโครงการ" : "ระบบรับสมัครนักเรียน ม.4 โครงการ วมว."}
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
              {staff ? (
                <>
                  <div>
                    <label htmlFor="identifier" className="mb-2 block text-sm font-medium text-stone-600">
                      ชื่อผู้ใช้
                    </label>
                    <div className="field-wrap">
                      <UserRound className="field-icon" aria-hidden />
                      <input
                        id="identifier"
                        {...register("identifier")}
                        autoComplete="username"
                        placeholder="ชื่อผู้ใช้"
                        className="field"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="password" className="mb-2 block text-sm font-medium text-stone-600">
                      รหัสผ่าน
                    </label>
                    <div className="field-wrap">
                      <Lock className="field-icon" aria-hidden />
                      <input
                        id="password"
                        {...register("password")}
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="รหัสผ่าน"
                        className="field pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="identifier" className="mb-2 block text-sm font-medium text-stone-600">
                    เลขประจำตัวประชาชน
                  </label>
                  <div className="field-wrap">
                    <IdCard className="field-icon" aria-hidden />
                    <input
                      id="identifier"
                      {...register("identifier", {
                        onChange: (e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 13);
                          if (digits !== e.target.value) setValue("identifier", digits);
                        },
                      })}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="กรอกเลข 13 หลัก"
                      aria-describedby="identifier-count"
                      className="field pr-16 tabular-nums tracking-wide"
                    />
                    <span
                      id="identifier-count"
                      className={`absolute right-4 top-1/2 -translate-y-1/2 text-sm tabular-nums ${identifier.length === 13 ? "text-green-600" : "text-stone-400"}`}
                    >
                      {identifier.length}/13
                    </span>
                  </div>
                </div>
              )}

              <button type="submit" disabled={!canSubmit || isLoading} className="btn btn-dark btn-lg mt-2 w-full">
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                    กำลังเข้าสู่ระบบ...
                  </>
                ) : (
                  <>
                    เข้าสู่ระบบ
                    <ArrowRight className="h-5 w-5" aria-hidden />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm leading-relaxed text-stone-400">
              {staff ? (
                <Link href="/login" className="underline decoration-stone-300 underline-offset-4 hover:text-stone-600">
                  เข้าสู่ระบบสำหรับนักเรียน
                </Link>
              ) : (
                "ใช้เลขประจำตัวประชาชน 13 หลัก ไม่ต้องใช้รหัสผ่าน"
              )}
            </p>
          </div>
        </div>

        <footer className="text-center text-xs text-white/60 lg:text-left lg:text-stone-400">
          © 2025 TSU SCiUS Admission System
        </footer>
      </section>
    </main>
  );
}
