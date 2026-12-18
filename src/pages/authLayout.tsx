import { AlertCircle, Eye, EyeOff, GraduationCap, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { useState, type ReactNode } from "react";
import loginScreenImage from "../assets/loginScreenimg.png";

// Shared by the signed-out screens: Sign in, Forgot password and Reset password.

const inputClass =
  "h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-50";

export function AuthLayout({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-full items-center justify-center bg-[#f8fafd] px-4 py-8">
      <section className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl lg:grid-cols-[1.05fr_0.95fr]">
        <div className="hidden min-h-[620px] overflow-hidden bg-white lg:block">
          <img
            src={loginScreenImage}
            alt="Lumina placement intelligence illustration"
            className="h-full min-h-[620px] w-full object-contain"
          />
        </div>

        <div className="flex min-h-[620px] items-center p-6 sm:p-10">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500 text-white">
                  <GraduationCap size={23} />
                </span>
                <span className="text-xl font-bold text-slate-900">Lumina</span>
              </div>
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-600">{eyebrow}</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-500">{description}</p>

            {children}
          </div>
        </div>
      </section>
    </main>
  );
}

export function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-slate-700">Email address</span>
      <span className="relative block">
        <Mail size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="email"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
          className={`${inputClass} pr-3`}
        />
      </span>
    </label>
  );
}

export function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-slate-700">{label}</span>
      <span className="relative block">
        <LockKeyhole size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          className={`${inputClass} pr-11`}
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((shown) => !shown)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600"
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5 text-xs font-medium leading-5 text-rose-700">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}

export function SubmitButton({ busy, busyLabel, disabled = false, children }: { busy: boolean; busyLabel: string; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {busy && <LoaderCircle size={17} className="animate-spin" />}
      {busy ? busyLabel : children}
    </button>
  );
}
