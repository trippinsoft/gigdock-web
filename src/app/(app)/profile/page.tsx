import { getProfileWithWorkRoles, getWorkRolesCatalog } from "@/lib/backoffice";
import ProfileDetails from "./ProfileDetails";
import ProfileRoles from "./ProfileRoles";

export default async function ProfilePage() {
  const [profile, catalog] = await Promise.all([
    getProfileWithWorkRoles(),
    getWorkRolesCatalog().catch(() => []),
  ]);
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>
      <section id="work-roles" className="scroll-mt-20 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-semibold">Work roles</h2>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">Choose all the kinds of work you do. This won’t change the roles on your existing gigs.</p>
        {profile && catalog.length ? (
          <ProfileRoles key={profile.user_id} catalog={catalog} initial={profile.work_roles} detail={profile.work_roles_other ?? ""} />
        ) : <p role="alert">Couldn’t load work roles. <a className="underline" href="/profile#work-roles">Try again</a></p>}
      </section>
      <ProfileDetails initialMarkets={profile?.work_markets ?? []} />
    </div>
  );
}
