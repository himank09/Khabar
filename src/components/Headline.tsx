/** Renders a headline with its key word(s) set in italic display serif, in the story's category gradient. */
export function Headline({ text, emphasis, solid = false }: { text: string; emphasis?: string | null; solid?: boolean }) {
  const words = (emphasis || "").split(/[,|]/).map((w) => w.trim()).filter((w) => w.length > 1);
  if (!words.length) return <>{text}</>;
  const esc = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const re = new RegExp(`(${esc.join("|")})`, "i");
  const parts = text.split(re);
  if (parts.length === 1) return <>{text}</>;
  let used = false;
  return (
    <>
      {parts.map((p, i) => {
        if (!used && words.some((w) => w.toLowerCase() === p.toLowerCase())) {
          used = true;
          return <em key={i} className={solid ? "kw-solid" : "kw"}>{p}</em>;
        }
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

/** The catchy headline if the summariser produced one, else the neutral one. */
export function displayHeadline(s: { headline: string; punchy_headline?: string | null }) {
  return s.punchy_headline?.trim() || s.headline;
}
