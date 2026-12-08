import { cpSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

if (process.env.VERCEL_GIT_COMMIT_REF === "gigdock-v2" || process.env.GIGDOCK_VISION_BUILD === "1") {
  const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "vision-site", "--webpack"], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  rmSync("public/vision-site", { recursive: true, force: true });
  cpSync("vision-site/out", "public/vision-site", { recursive: true });
}
