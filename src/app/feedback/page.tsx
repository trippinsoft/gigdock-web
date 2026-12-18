import type { Metadata } from "next";
import PublicShell from "@/components/PublicShell";
import AccountShell from "@/components/AccountShell";
import { getSessionUser } from "@/lib/backoffice";
import FeedbackForm from "@/components/app/FeedbackForm";

export const metadata: Metadata = {
  title: "Help & feedback",
  description: "Send the GigDock team feedback, report a bug, or tell us about a gig or source we should add.",
  robots: { index: false, follow: false },
};

// Public feedback form. Signed-in users keep the app shell (so the left rail
// stays put when they open it from the rail); logged-out visitors get the
// public chrome. Same dual-chrome pattern as /delete-account.
export default async function FeedbackPage() {
  const user = await getSessionUser();
  if (user) {
    return (
      <AccountShell userEmail={user.email}>
        <div className="max-w-lg">
          <FeedbackForm />
        </div>
      </AccountShell>
    );
  }
  return (
    <PublicShell>
      <div className="max-w-lg mx-auto">
        <FeedbackForm />
      </div>
    </PublicShell>
  );
}
