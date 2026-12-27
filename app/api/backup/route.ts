import { exportAll } from "@/lib/export";
import { todayKTM } from "@/lib/time";

/** Your own data as one JSON file (the database is shared by all users, so there is no per-user database file to download). */
export async function GET() {
  return new Response(JSON.stringify(await exportAll(), null, 1), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="ielts-backup-${todayKTM()}.json"` },
  });
}
