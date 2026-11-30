/**
 * The top of a clinic's own page: the clinic's name and its message for the
 * families it gives labels to. The catch-all clinic page follows it.
 */
export function ClinicWelcome({ name, message }: { name: string; message?: string | null }) {
  return (
    <section aria-label={`A message from ${name}`} className="field-sand py-10 md:py-14">
      <div className="container-content">
        <div className="mx-auto max-w-[70ch]">
          <p className="text-eyebrow">From your care team at</p>
          <h2 className="text-headline mt-2 text-balance">{name}</h2>
          {message?.trim() ? <p className="text-lead mt-4 text-ink-soft">{message}</p> : null}
        </div>
      </div>
    </section>
  );
}
