import { Suspense } from "react";
import { AskChat } from "@/components/AskChat";
import { Tracker } from "@/components/Tracker";

export const metadata = { title: "Ask the news" };

export default function AskPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-6">
      <Tracker />
      <Suspense><AskChat /></Suspense>
    </main>
  );
}
