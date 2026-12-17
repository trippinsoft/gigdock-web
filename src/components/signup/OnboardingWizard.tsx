"use client";

// Unified pre-account onboarding wizard.
//
// Choose occupations and tools first. Only ExtraJobs needs markets and GigFit.
import { solutionListings } from "@/lib/solution-listings";

// Wizard state lives entirely on the client. A server-side draft is
// created only when the user submits the final Create Account step; the
// signup passes ONLY the opaque draft_id in Supabase auth user_metadata.
// /signup/complete claims the draft with the authenticated session's
// email hash, persists the real profile data, and then clears the draft.
//
// Nothing sensitive (gender/ethnicity/dob/union/height) ever touches auth
// metadata — the demographic bag lives server-side in onboarding_drafts.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createSupabaseBrowser } from "@/lib/supabase-browser";
import { stateLabel } from "@/components/FilterChips";
import { ETHNICITY_OPTIONS } from "@/lib/gigfit";
import { trackOnboarding } from "@/lib/onboardingEvents";

type Intent = "save" | "applied" | "gigfit" | "manage" | "default";
type Step = "roles" | "tools" | "where" | "gigfit_details" | "account";

const COPY: Record<Intent, { heading: string; sub: string; cta: string }> = {
  save: {
    heading: "Save opportunities and come back anytime",
    sub: "Create your free GigDock account to save opportunities, keep track of what you've applied to, and pick up where you left off.",
    cta: "Create free account",
  },
  applied: {
    heading: "Keep track of where you've applied",
    sub: "Create your free GigDock account to mark opportunities as applied and keep your job search organized in one place.",
    cta: "Create free account",
  },
  gigfit: {
    heading: "Create your free GigFit profile",
    sub: "Takes just a minute. Your details help match you with film & TV casting opportunities.",
    cta: "Get my GigFit matches",
  },
  manage: {
    heading: "Keep your gig work organized",
    sub: "Create your free GigDock account to keep gigs, dates, earnings, payments and records together in one place.",
    cta: "Create free account",
  },
  default: {
    heading: "Create your free GigDock account",
    sub: "Manage gigs, earnings, payments, expenses and mileage. Discover background opportunities and get organized.",
    cta: "Create free account",
  },
};

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const UNIONS = [
  { value: "sag-aftra", label: "SAG-AFTRA" },
  { value: "non-union", label: "Non-union" },
  { value: "either", label: "Either / both" },
];

export interface OnboardingWizardProps {
  roles: { role_key:string; label:string }[];
  markets: { code: string; name: string }[];
  nextPath: string;
  intent: Intent;
}

export default function OnboardingWizard({
  markets, roles,
  nextPath,
  intent,
}: OnboardingWizardProps) {
  const supabase = useMemo(() => createSupabaseBrowser(), []);

  // Step state.
  const [step, setStep] = useState<Step>("roles");
  const [selectedRoles, setRoles] = useState(new Set<string>());
  const [roleOther, setRoleOther] = useState("");
  const [tools, setTools] = useState<string[] | null>(null);
  const selectedTools = tools ?? [];
  const extrajobsBackground = selectedTools.includes("extrajobs");

  // Step 1: Work Markets.
  const [selectedMarkets, setSelectedMarkets] = useState<Set<string>>(() => new Set());
  const [showAllMarkets, setShowAllMarkets] = useState(true);

  // Step 2: GigFit details (all fields optional).
  const [gender, setGender] = useState<string | null>(null);
  const [ethnicity, setEthnicity] = useState<string[]>([]);
  const [dob, setDob] = useState<string | null>(null);
  const [unionStatus, setUnionStatus] = useState<string | null>(null);
  const [heightInches, setHeightInches] = useState<number | null>(null);

  // Step 3: Create account.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  const roleKeys = useMemo(() => Array.from(selectedRoles).sort(), [selectedRoles]);
  const marketCodes = useMemo(() => Array.from(selectedMarkets).sort(), [selectedMarkets]);


  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackOnboarding("onboarding_started", { entry_point: "web_signup" });
  }, []);

  function toggleMarket(code: string) {
    setSelectedMarkets((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }
  function toggleEthnicity(value: string) {
    setEthnicity((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  }
  function setFeet(f: number | null) {
    if (f == null) return setHeightInches(null);
    const i = heightInches != null ? heightInches % 12 : 0;
    setHeightInches(f * 12 + i);
  }
  function setInches(i: number) {
    const f = heightInches != null ? Math.floor(heightInches / 12) : 5;
    setHeightInches(f * 12 + i);
  }

  const totalSteps = extrajobsBackground ? 5 : 3;
  const stepNumber: Record<Step, number> = { roles:1, tools:2, where:3, gigfit_details:4, account:totalSteps };
  const stepIndex = stepNumber[step];

  function advance() {
    setError(null);
    if (step === "roles") {
      if (!roleKeys.length) return setError("Choose at least one type of work.");
      const background = selectedRoles.has("background_actor");
      const recommended = ["calendar","payments","insights","documents","expenses"];
      if (background || ["save","applied","gigfit"].includes(intent)) recommended.push("extrajobs","gigs");
      if (!background || roleKeys.length > 1) recommended.push("time","clients","invoices");
      setTools(previous => previous ?? recommended);
      setStep("tools");
      return;
    }
    if (step === "tools") {
      setStep(extrajobsBackground ? "where" : "account");
      return;
    }
    if (step === "where") {
      if (selectedMarkets.size === 0) {
        setError("Choose at least one market to continue.");
        return;
      }
      // Crew-only → straight to account creation. GigFit Details and
      // Opportunities Preview are only meaningful when the user has a
      // performer role to match against today's inventory.
      setStep("gigfit_details");
      return;
    }
    if (step === "gigfit_details") {
      // All fields optional.
      setStep("account");
      return;
    }
  }

  function back() {
    setError(null);
    if (step === "gigfit_details") setStep("where");
    else if (step === "account") setStep(extrajobsBackground ? "gigfit_details" : "tools");
    else if (step === "where") setStep("tools");
    else if (step === "tools") setStep("roles");
  }

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    // Crew-only users land in Today/GigDock, not Opportunities. Preserve an
    // explicit per-opportunity return path (e.g. Save/Apply started before
    // signup) — that's an intentional user action we shouldn't drop.
    const effectiveNext = extrajobsBackground
      ? nextPath
      : nextPath.startsWith("/opportunities/")
        ? nextPath
        : "/today";

    // 1) Create the server-side draft (opaque draft_id).
    const performerPayload = extrajobsBackground
      ? {
          gender: gender ?? null,
          ethnicity: ethnicity,
          date_of_birth: dob ?? null,
          union_status: unionStatus ?? null,
          height_inches:
            typeof heightInches === "number" && heightInches > 0
              ? heightInches
              : null,
        }
      : null;

    const connectionsPayload = { extrajobs_background: extrajobsBackground === true };

    const { data: draftIdData, error: draftErr } = await supabase.rpc(
      "create_onboarding_draft",
      {
        p_data: {
          work_roles: roleKeys,
          work_roles_other: selectedRoles.has("other") ? roleOther.trim().slice(0, 60) : null,
          work_markets: extrajobsBackground ? marketCodes : [],
          tools: selectedTools,
          performer: performerPayload,
          ...(connectionsPayload ? { connections: connectionsPayload } : {}),
        },
        p_intended_email: email,
      }
    );
    if (draftErr) {
      setBusy(false);
      setError(draftErr.message ?? "Could not save your onboarding draft.");
      return;
    }

    const draftId = draftIdData as string;

    // 2) Sign up with ONLY the opaque draft_id in user_metadata. No
    //    sensitive data touches auth. emailRedirectTo routes through
    //    /auth/callback which then forwards to /signup/complete.
    const emailRedirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            `/signup/complete?next=${encodeURIComponent(effectiveNext)}`
          )}`
        : undefined;

    const { data: signData, error: signErr } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          pending_draft_id: draftId,
          acquisition_channel: "gigdock_web",
        },
      },
    });
    if (signErr) {
      setBusy(false);
      setError(signErr.message);
      return;
    }

    // 3) Auto-confirm project → we have a session; go finish the handoff.
    //    One full-page navigation = exactly one server render of
    //    /signup/complete. router.push() + router.refresh() issued two
    //    concurrent renders, both running the draft persistence.
    if (signData.session) {
      window.location.assign(
        `/signup/complete?next=${encodeURIComponent(effectiveNext)}`
      );
      return;
    }

    // Email-confirm project → user must click the link.
    setCheckEmail(true);
    setBusy(false);
  }

  const copy = COPY[intent];
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;

  if (checkEmail) {
    return (
      <div className="mx-auto max-w-xl pt-10">
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 p-7 text-center">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Check your email
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
            We sent a confirmation link to <span className="font-medium">{email}</span>.
            Confirm it and you&rsquo;ll finish setting up your GigDock account.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6 sm:pt-10">
      {/* Progress indicator */}
      <div className="mb-6">
        <div className="flex items-center gap-2">
          {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
            <span
              key={n}
              className={`h-1.5 flex-1 rounded-full ${
                n <= stepIndex
                  ? "bg-blue-600 dark:bg-blue-500"
                  : "bg-zinc-200 dark:bg-zinc-800"
              }`}
            />
          ))}
        </div>
        <div className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
          Step {stepIndex} of {totalSteps} · {stepLabel(step)}
        </div>
      </div>

      {(step === "roles" || step === "tools") && <section className="space-y-4">
        <h1 className="text-2xl font-bold">{step==="roles" ? "What kind of work do you do?" : "Choose your tools"}</h1>
        <p>{step==="roles" ? "Select all that apply. You can change these later." : "We’ve suggested a starting set. ExtraJobs includes setup for background opportunities."}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {step==="roles" ? roles.map(r=><label key={r.role_key} className="flex items-center gap-2 rounded-lg border p-3">
            <input type="checkbox" checked={selectedRoles.has(r.role_key)} onChange={e=>{
              const next = new Set(selectedRoles);
              if(e.target.checked) next.add(r.role_key); else next.delete(r.role_key);
              setRoles(next);
            }}/>{r.label}
          </label>) : solutionListings.map(t=><label key={t.key} className="flex items-center gap-2 rounded-lg border p-3">
            <input type="checkbox" checked={selectedTools.includes(t.key)} onChange={e=>setTools(e.target.checked ? [...selectedTools,t.key] : selectedTools.filter(k=>k!==t.key))}/>{t.name}
          </label>)}
        </div>
        {step==="roles" && selectedRoles.has("other") && <label>Other work <input maxLength={60} className="rounded border p-2" value={roleOther} onChange={e=>setRoleOther(e.target.value)}/></label>}
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-4">{step==="tools" && <button onClick={back}>Back</button>}
          <button onClick={advance} className="rounded-lg bg-blue-700 px-5 py-3 text-white">Continue</button></div>
      </section>}
      {step === "where" && (
        <StepWhere
          markets={markets}
          selected={selectedMarkets}
          onToggle={toggleMarket}
          showAll={showAllMarkets}
          onToggleShowAll={() => setShowAllMarkets((s) => !s)}
          error={error}
          onBack={back}
          onContinue={advance}
        />
      )}

      {step === "gigfit_details" && (
        <StepGigFitDetails
          gender={gender}
          setGender={setGender}
          ethnicity={ethnicity}
          toggleEthnicity={toggleEthnicity}
          dob={dob}
          setDob={setDob}
          unionStatus={unionStatus}
          setUnionStatus={setUnionStatus}
          heightInches={heightInches}
          setFeet={setFeet}
          setInches={setInches}
          onBack={back}
          onContinue={advance}
        />
      )}


      {step === "account" && (
        <StepAccount
          copy={copy}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          busy={busy}
          error={error}
          onBack={back}
          onSubmit={submitAccount}
          loginHref={loginHref}
        />
      )}
    </div>
  );
}

function stepLabel(step: Step): string {
  switch (step) {
    case "roles": return "Occupations";
    case "tools": return "Tools";
    case "where":          return "Where";
    case "gigfit_details": return "GigFit Profile";
    case "account":        return "Create Account";
  }
}

/* ---------- steps ---------- */

function StepWhere({
  markets, selected, onToggle, showAll, onToggleShowAll, error, onBack, onContinue,
}: {
  markets: { code: string; name: string }[];
  selected: Set<string>;
  onToggle: (c: string) => void;
  showAll: boolean;
  onToggleShowAll: () => void;
  error: string | null;
  onBack: () => void;
  onContinue: () => void;
}) {
  const chosen = markets.filter((m) => selected.has(m.code));
  const visible = showAll || chosen.length === 0 ? markets : chosen;
  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
          Where do you want to work?
        </h1>
        <p className="mt-3 text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Select the markets where you’d consider accepting gigs. GigDock uses these to help GigFit assess how well opportunities match your preferences.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {visible.map((m) => (
          <button
            key={m.code}
            type="button"
            onClick={() => onToggle(m.code)}
            title={stateLabel(m.code)}
            className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${
              selected.has(m.code)
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
            }`}
          >
            {m.code} <span className="opacity-70">·</span> {m.name}
          </button>
        ))}
      </div>
      {chosen.length > 0 && (
        <button
          type="button"
          onClick={onToggleShowAll}
          className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 mt-2"
        >
          {showAll ? "Show only selected" : "+ Add or edit markets"}
        </button>
      )}

      {error && <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="mt-10 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100">
          ← Back
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={selected.size === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          Continue
        </button>
      </div>
    </>
  );
}

function StepGigFitDetails({
  gender, setGender, ethnicity, toggleEthnicity, dob, setDob, unionStatus, setUnionStatus,
  heightInches, setFeet, setInches, onBack, onContinue,
}: {
  gender: string | null;
  setGender: (v: string | null) => void;
  ethnicity: string[];
  toggleEthnicity: (v: string) => void;
  dob: string | null;
  setDob: (v: string | null) => void;
  unionStatus: string | null;
  setUnionStatus: (v: string | null) => void;
  heightInches: number | null;
  setFeet: (f: number | null) => void;
  setInches: (i: number) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
          GigFit Profile
        </h1>
        <p className="mt-3 text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Optional — every field helps GigFit compare your profile with each opportunity&rsquo;s casting requirements. You can update or add these later.
        </p>
      </div>

      <div className="space-y-4">
        <Field title="Gender">
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((g) => (
              <Radio
                key={g.value}
                label={g.label}
                checked={gender === g.value}
                onSelect={() => setGender(g.value)}
              />
            ))}
            {gender && (
              <button type="button" onClick={() => setGender(null)} className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 px-2">
                Clear
              </button>
            )}
          </div>
        </Field>

        <Field title="Ethnicity" hint="Select all that apply.">
          <div className="flex flex-wrap gap-2">
            {ETHNICITY_OPTIONS.map((e) => (
              <button
                key={e.value}
                type="button"
                onClick={() => toggleEthnicity(e.value)}
                className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${
                  ethnicity.includes(e.value)
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                }`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </Field>

        <Field title="Date of birth" hint="Used to match role age ranges. Never shown publicly.">
          <input
            type="date"
            value={dob ?? ""}
            onChange={(e) => setDob(e.target.value || null)}
            className="px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </Field>

        <Field title="Union status">
          <div className="flex flex-wrap gap-2">
            {UNIONS.map((u) => (
              <Radio
                key={u.value}
                label={u.label}
                checked={unionStatus === u.value}
                onSelect={() => setUnionStatus(u.value)}
              />
            ))}
            {unionStatus && (
              <button type="button" onClick={() => setUnionStatus(null)} className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 px-2">
                Clear
              </button>
            )}
          </div>
        </Field>

        <Field title="Height">
          <div className="flex items-center gap-2">
            <select
              value={heightInches != null ? Math.floor(heightInches / 12) : ""}
              onChange={(e) => setFeet(e.target.value === "" ? null : Number(e.target.value))}
              className="px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— ft</option>
              {[4, 5, 6, 7].map((f) => (
                <option key={f} value={f}>{f} ft</option>
              ))}
            </select>
            <select
              value={heightInches != null ? heightInches % 12 : ""}
              onChange={(e) => setInches(Number(e.target.value))}
              disabled={heightInches == null}
              className="px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— in</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>{i} in</option>
              ))}
            </select>
            {heightInches != null && (
              <button type="button" onClick={() => setFeet(null)} className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 px-2">
                Clear
              </button>
            )}
          </div>
        </Field>
      </div>

      <div className="mt-10 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100">
          ← Back
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          Continue
        </button>
      </div>
    </>
  );
}

function StepAccount({
  copy, email, setEmail, password, setPassword, busy, error, onBack, onSubmit, loginHref,
}: {
  copy: { heading: string; sub: string; cta: string };
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
  loginHref: string;
}) {
  return (
    <>
      <div className="mb-8">
        <span className="inline-block text-sm font-bold tracking-[0.14em] uppercase text-blue-600 dark:text-blue-400">
          Your Gig Life. Simplified.
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
          {copy.heading}
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{copy.sub}</p>
      </div>

      <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="At least 6 characters"
            className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            ← Back
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {busy ? "Creating account…" : copy.cta}
          </button>
        </div>

        <p className="pt-2 text-sm text-zinc-500 dark:text-zinc-400 text-center">
          Already have an account?{" "}
          <Link href={loginHref} className="text-blue-600 dark:text-blue-400 font-medium">
            Sign in
          </Link>
        </p>
      </form>
    </>
  );
}

/* ---------- tiny form helpers ---------- */

function Field({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-2">
      <div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
        {hint && <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Radio({
  label, checked, onSelect,
}: {
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-sm px-3 py-1.5 rounded-lg border transition-colors ${
        checked
          ? "bg-blue-600 border-blue-600 text-white"
          : "bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
      }`}
    >
      {label}
    </button>
  );
}
