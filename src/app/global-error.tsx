"use client";

import { ErrorScreen } from "@/components/shared/error-screen";
import "./globals.css";

/** Errors in the root layout (which this replaces), such as the welcome overlay. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="th">
      <body className="antialiased">
        <ErrorScreen error={error} />
      </body>
    </html>
  );
}
