export const assistantDatabase = "https://ztktayggiadnnbxbrigw.supabase.co";

export function assistantPreview(env = process.env) {
  return env.VERCEL_ENV === "preview"
    && ["gigdock-v2", "mvp-13-integration"].includes(env.VERCEL_GIT_COMMIT_REF ?? "")
    && env.NEXT_PUBLIC_SUPABASE_URL === assistantDatabase;
}
