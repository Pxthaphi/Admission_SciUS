"use client";

import { withBasePath } from "@/lib/base-path";
import { useEffect, useState } from "react";
import { DashboardReady } from "@/components/shared/dashboard-ready";
import { Round2Section } from "@/components/student/round2-section";
import { ApplicantTicket } from "@/components/student/profile/applicant-ticket";
import { CurrentStepCard, ProfileProgressLink } from "@/components/student/step-progress";
import { LoadError } from "@/components/student/ui";
import { isWaived, resolveSteps, type StatusData } from "@/lib/student-steps";
import { profileGaps } from "@/lib/student-profile";

type Profile = Record<string, unknown> & {
  nationalId: string;
  examId: string | null;
  prefix: string | null;
  firstName: string;
  lastName: string;
  school: string | null;
};

/** Home: who the applicant is, where they are in the process, and the round-two task. */
export default function StudentHome() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<StatusData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () =>
    Promise.all([
      fetch(withBasePath("/api/student/profile")).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
      fetch(withBasePath("/api/student/status")).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([p, s]) => {
        setProfile(p);
        setStatus(s);
        setFailed(false);
      })
      .catch(() => setFailed(true));

  useEffect(() => {
    load();
  }, []);

  if (!profile) {
    return (
      <>
        <DashboardReady />
        {failed ? (
          <LoadError what="ข้อมูลผู้สมัคร" onRetry={load} />
        ) : (
          <div aria-busy="true" aria-label="กำลังโหลด" className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)] xl:gap-10">
            <div className="h-80 animate-pulse rounded-[1.75rem] bg-ci-blue-900/15" />
            <div className="space-y-6">
              <div className="h-40 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
              <div className="h-72 animate-pulse rounded-[1.75rem] bg-stone-200/70" />
            </div>
          </div>
        )}
      </>
    );
  }

  const name = `${profile.prefix ?? ""}${profile.firstName} ${profile.lastName}`;
  const gaps = profileGaps(profile);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[22rem_minmax(0,1fr)] xl:gap-10">
      <DashboardReady />
      <aside className="space-y-4 lg:sticky lg:top-24">
        <ApplicantTicket name={name} examId={profile.examId} nationalId={profile.nationalId} school={profile.school} examRoom={status?.examRoom} />
        <ProfileProgressLink filled={gaps.filled} required={gaps.required} className="hidden lg:flex" />
      </aside>

      <div className="min-w-0 space-y-6">
        {status && <CurrentStepCard steps={resolveSteps(status)} total={isWaived(status) ? 2 : 5} hideActionOn="/student#" />}
        <Round2Section />
        <ProfileProgressLink filled={gaps.filled} required={gaps.required} className="lg:hidden" />
      </div>
    </div>
  );
}
