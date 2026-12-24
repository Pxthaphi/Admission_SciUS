"use client";

import { useEffect } from "react";

const RELOADED_KEY = "error-reloaded-at";

/** A script file did not load: weak signal, or the page is from before a new version went up. */
const isChunkError = (error: Error) =>
  error.name === "ChunkLoadError" || /failed to load chunk|loading chunk|dynamically imported module/i.test(error.message);

/** True at most once a minute, so a page that keeps failing does not reload forever. */
function mayReload() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/**
 * Shown instead of the browser's "Application error" text. Missing script files are fixed by
 * a reload, so that is done for the visitor once. Styled inline: it must not depend on
 * anything else having loaded.
 */
export function ErrorScreen({ error }: { error: Error }) {
  useEffect(() => {
    console.error(error);
    // A moment later, so a signal that just dropped has a chance to come back
    if (isChunkError(error) && mayReload()) setTimeout(() => window.location.reload(), 1500);
  }, [error]);

  return (
    <main
      data-error-page
      style={{
        minHeight: "100svh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: 8, padding: 24, textAlign: "center", background: "#f5f5f4", color: "#1c1917",
      }}
    >
      <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>หน้านี้แสดงผลไม่สำเร็จ</h1>
      <p style={{ margin: 0, color: "#57534e" }}>กรุณาโหลดหน้าใหม่ ข้อมูลที่บันทึกแล้วยังอยู่ครบ</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          marginTop: 16, padding: "12px 24px", border: 0, borderRadius: 999, background: "#1c1917", color: "#fff",
          font: "inherit", fontWeight: 700, cursor: "pointer",
        }}
      >
        โหลดหน้าใหม่
      </button>
    </main>
  );
}
