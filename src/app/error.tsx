"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-items-center px-4 text-center">
      <div><h1 className="font-serif text-3xl font-semibold">Something went wrong</h1><p className="mt-2 text-muted">We couldn&apos;t load the news just now.</p>
        <button onClick={reset} className="mt-4 rounded-full bg-fg px-4 py-2 text-sm text-bg">Try again</button></div>
    </main>
  );
}
