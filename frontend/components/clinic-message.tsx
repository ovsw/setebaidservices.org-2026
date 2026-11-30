"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

type ClinicMessageData = { name: string; message: string };

/**
 * A clinic's own message, for the family who just scanned that clinic's
 * label. The label's QR redirect lands on the clinic's page, or on the
 * generic clinic page, tagged with the clinic's code as the Source.
 * Sources that are not a clinic with a message show nothing.
 */
export function ClinicMessage({ source }: { source: string }) {
  const [clinic, setClinic] = useState<ClinicMessageData | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/clinic-message/${encodeURIComponent(source)}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ClinicMessageData | null) => {
        if (data?.name && data.message) setClinic(data);
      })
      .catch(() => {
        // No message is the generic page, which is still the right page.
      });
    return () => controller.abort();
  }, [source]);

  if (!clinic || closed) return null;

  return (
    <aside
      aria-label={`A message from ${clinic.name}`}
      className="fixed inset-x-4 bottom-4 z-70 mx-auto max-w-xl rounded-control bg-pine-night p-5 pr-14 text-birch-bark shadow-lg"
    >
      <p className="font-semibold">From your care team at {clinic.name}</p>
      <p className="mt-1">{clinic.message}</p>
      <button
        type="button"
        onClick={() => setClosed(true)}
        className="absolute top-3 right-3 rounded-control p-2 focus-ring"
        aria-label="Close the message"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </aside>
  );
}
