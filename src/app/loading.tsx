export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl px-4 pt-4">
      <div className="flex gap-2">{Array.from({ length: 7 }).map((_, i) => <div key={i} className="skeleton h-8 w-20 rounded-full" />)}</div>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <div className="skeleton h-72 rounded-3xl" />
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
        </div>
        <div className="hidden space-y-3 lg:block"><div className="skeleton h-64 rounded-2xl" /><div className="skeleton h-48 rounded-2xl" /></div>
      </div>
    </main>
  );
}
