import { createMock, type MockType } from "@/lib/mock";

export async function POST(req: Request) {
  const type = (new URL(req.url).searchParams.get("type") === "mini" ? "mini" : "full") as MockType;
  const id = await createMock(type);
  return new Response(null, { status: 303, headers: { Location: `/mock/${id}` } }); // relative: req.url can be 0.0.0.0
}
