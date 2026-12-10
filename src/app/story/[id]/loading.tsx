export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl px-4 pt-6">
      <div className="skeleton h-4 w-24" />
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="skeleton h-4 w-40" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-2/3" />
          <div className="skeleton aspect-[16/9] w-full rounded-3xl" />
          <div className="skeleton h-40 rounded-2xl" />
        </div>
        <div className="hidden space-y-4 lg:block"><div className="skeleton h-36 rounded-2xl" /><div className="skeleton h-40 rounded-2xl" /></div>
      </div>
    </main>
  );
}
