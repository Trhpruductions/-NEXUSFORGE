/**
 * A gentle hint under the new-password box: longer and more mixed is stronger. It is advice only; the form's own rule
 * (at least 8 characters) is what decides whether it can be sent. The words carry the meaning, not just the colours.
 */
function rate(password: string) {
  if (password.length < 8) return { score: 1, label: "Too short" };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((kind) => kind.test(password)).length;
  const score = 1 + Number(kinds >= 2) + Number(kinds >= 3) + Number(password.length >= 12);
  return { score, label: ["Weak", "Fair", "Good", "Strong"][score - 1] };
}

const tones = ["bg-rose-400", "bg-yellow-300", "bg-sky-400", "bg-emerald-400"];

export function PasswordStrength({ password }: { password: string }) {
  const rating = password ? rate(password) : null;

  return (
    <div aria-live="polite" className={rating ? undefined : "!mt-0"}>
      {rating ? (
        <div className="space-y-1.5">
          <div aria-hidden="true" className="flex gap-1">
            {tones.map((_, index) => (
              <span key={index} className={`nf-auth-meter h-1 flex-1 rounded-full ${index < rating.score ? tones[rating.score - 1] : "bg-white/10"}`} data-on={index < rating.score} />
            ))}
          </div>
          <p className="text-[11px] text-slate-400">
            Password strength: <span className="font-semibold text-slate-200">{rating.label}</span>
            {rating.score < 4 ? ". Longer, with a mix of letters, numbers and symbols, is stronger." : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
