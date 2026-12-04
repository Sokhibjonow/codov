// The Vercel build: migrate the database, then build.
// Preview deployments share the production database until the Preview environment gets its own Neon branch
// (docs/operations.md, "A separate database for previews"). Until then a preview build must not migrate it:
// migrations run only for production, or for a preview whose environment says PREVIEW_DATABASE_SEPARATE=1.
import { spawnSync } from "node:child_process";

const env = process.env.VERCEL_ENV ?? "development";
const migrate = env === "production" || process.env.PREVIEW_DATABASE_SEPARATE === "1";

function run(command) {
  console.log(`> ${command}`);
  const result = spawnSync(command, { stdio: "inherit", shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (migrate) run("npx prisma migrate deploy");
else console.log(`Skipping prisma migrate deploy: VERCEL_ENV=${env} and the preview database is not marked separate.`);
run("npx next build");
