"use client";

import { useSyncExternalStore } from "react";
import { officeStatus, type OfficeHours } from "@/lib/office-hours";

/*
 * The current minute as an external store. The server snapshot is null, so
 * the server and the first client render agree and show no open/closed claim;
 * a cached page therefore never carries a stale sign. The sign appears right
 * after hydration, then refreshes every minute and whenever the tab is shown
 * again.
 */
function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  const onVisible = () => {
    if (document.visibilityState === "visible") onChange();
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

const currentMinute = () => Math.floor(Date.now() / 60_000);
const noMinute = () => null;

export function OfficeOpenSign({ hours }: { hours: OfficeHours }) {
  const minute = useSyncExternalStore(subscribe, currentMinute, noMinute);
  if (minute === null) return null;

  const status = officeStatus(hours, new Date(minute * 60_000));
  return (
    <span className="flex items-center gap-2" data-office-open={status.open}>
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${
          status.open ? "bg-campfire-amber" : "bg-birch-bark/35"
        }`}
      />
      {status.label}
    </span>
  );
}
