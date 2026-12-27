import { NextResponse } from "next/server";
import { getSettings, saveSettings, hasApiKey } from "@/lib/settings";

export async function GET() {
  return NextResponse.json({ settings: await getSettings(), apiKey: hasApiKey() });
}

export async function POST(req: Request) {
  const body = await req.json();
  return NextResponse.json({ settings: await saveSettings(body) });
}
