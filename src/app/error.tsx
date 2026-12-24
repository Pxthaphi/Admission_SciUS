"use client";

import { ErrorScreen } from "@/components/shared/error-screen";

/** Errors inside a page. */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  return <ErrorScreen error={error} />;
}
