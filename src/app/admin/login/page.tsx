import { redirect } from "next/navigation";
import { checkPassword, setAdminCookie } from "@/lib/auth";

export const metadata = { title: "Admin login", robots: { index: false } };

async function login(form: FormData) {
  "use server";
  if (!checkPassword(String(form.get("password") ?? ""))) redirect("/admin/login?err=1");
  await setAdminCookie();
  redirect("/admin");
}

export default async function Login({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const { err } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form action={login} className="rise w-full max-w-sm space-y-4 rounded-3xl border border-line bg-card p-8">
        <div>
          <div className="flex items-baseline gap-1.5"><span className="font-serif text-2xl font-bold">Khabar</span><span className="h-2 w-2 rounded-full bg-accent" /></div>
          <p className="mt-1 text-sm text-muted">Operator dashboard</p>
        </div>
        <input name="password" type="password" placeholder="Admin password" autoFocus required
          className="h-11 w-full rounded-xl border border-line bg-bg px-3 outline-none focus:border-accent" />
        {err && <p className="text-sm text-red-500">Wrong password.</p>}
        <button className="h-11 w-full rounded-xl bg-fg font-medium text-bg">Sign in</button>
      </form>
    </main>
  );
}
