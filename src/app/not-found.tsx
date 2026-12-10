import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-[60vh] place-items-center px-4 text-center">
      <div><h1 className="font-serif text-3xl font-semibold">This story has moved on</h1><p className="mt-2 text-muted">Stories older than a week are archived.</p><Link href="/" className="mt-4 inline-block text-accent hover:underline">Back to today&apos;s news →</Link></div>
    </main>
  );
}
