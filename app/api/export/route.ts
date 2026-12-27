import { exportAll, tableCsv, EXPORT_TABLES } from "@/lib/export";
import { todayKTM } from "@/lib/time";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const format = u.searchParams.get("format") ?? "json";
  const day = todayKTM();
  if (format === "csv") {
    const table = (u.searchParams.get("table") ?? "attempts") as (typeof EXPORT_TABLES)[number];
    if (!EXPORT_TABLES.includes(table)) return new Response("Unknown table", { status: 400 });
    return new Response("﻿" + await tableCsv(table), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="ielts-${table}-${day}.csv"` },
    });
  }
  return new Response(JSON.stringify(await exportAll(), null, 1), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="ielts-export-${day}.json"` },
  });
}
