import { NextResponse } from "next/server";
import { createMock, type MockType } from "@/lib/mock";

export async function POST(req: Request) {
  const type = (new URL(req.url).searchParams.get("type") === "mini" ? "mini" : "full") as MockType;
  const id = createMock(type);
  return NextResponse.redirect(new URL(`/mock/${id}`, req.url), 303);
}
