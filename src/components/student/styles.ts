/*
 * Class strings for the student area's surfaces and buttons. Kept out of the "use client" kit
 * (ui.tsx) so server components such as the invoice page get the strings themselves, not a
 * client reference.
 */

export const panel = "rounded-[1.75rem] bg-white ring-1 ring-stone-200/80";
export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ci-blue-500";
export const primaryButton = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ci-green-700 px-6 font-bold text-white transition-colors hover:bg-ci-green-800 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
export const quietButton = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-stone-100 px-6 font-bold text-stone-700 transition-colors hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
export const dangerButton = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ci-orange-600 px-6 font-bold text-white transition-colors hover:bg-ci-orange-700 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
