/* Create an account from the command line (e.g. the owner's, before anyone signs up in the browser).
   The first account ever created also takes over the old single-user data (data/ielts.db, data/uploads/).

   Usage (the password comes from the environment, so it is never saved in a file):
     NEW_ACCOUNT_PASSWORD='…' npm run create-account -- someone@example.com
     NEW_ACCOUNT_PASSWORD='…' npm run create-account -- admin --admin     (admin: manages accounts, never practises)
*/
import path from "node:path";
import fs from "node:fs";

// lib/ modules import "server-only", which refuses to load outside Next.js; this is a trusted CLI, so load its empty variant.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require("node:module") as { _resolveFilename: (req: string, ...rest: unknown[]) => string };
const resolve = Module._resolveFilename;
Module._resolveFilename = function (req: string, ...rest: unknown[]) {
  return resolve.call(this, req === "server-only" ? path.join(process.cwd(), "node_modules/server-only/empty.js") : req, ...rest);
};

const envFile = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const args = process.argv.slice(2);
const asAdmin = args.includes("--admin");
const email = args.find((a) => !a.startsWith("--"));
const password = process.env.NEW_ACCOUNT_PASSWORD;
if (!email || !password) {
  console.error("Usage: NEW_ACCOUNT_PASSWORD='…' npm run create-account -- <email | username --admin>");
  process.exit(1);
}

async function main() {
  const { createUser, createAdmin } = await import("../lib/auth");
  const { getPrisma } = await import("../lib/db");
  try {
    if (asAdmin) {
      const a = await createAdmin(email!, password!);
      console.log(`✓ Admin account ${a.id} created: sign in as "${a.email}"`);
      return;
    }
    const u = await createUser(email!, password!);
    const db = getPrisma();
    const counts = {
      attempts: await db.attempt.count({ where: { userId: u.id } }),
      mistakes: await db.mistake.count({ where: { userId: u.id } }),
      vocab: await db.vocabCard.count({ where: { userId: u.id } }),
      activity: await db.activity.count({ where: { userId: u.id } }),
    };
    console.log(`✓ Account ${u.id} created for ${u.email}`, counts);
  } finally {
    await getPrisma().$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
