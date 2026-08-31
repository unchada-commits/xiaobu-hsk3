import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const text = request.nextUrl.searchParams.get("text")?.trim();

  if (!text || text.length > 180) {
    return NextResponse.json({ error: "Invalid speech text" }, { status: 400 });
  }

  const endpoint = new URL("https://translate.google.com/translate_tts");
  endpoint.searchParams.set("ie", "UTF-8");
  endpoint.searchParams.set("client", "tw-ob");
  endpoint.searchParams.set("tl", "zh-CN");
  endpoint.searchParams.set("q", text);

  try {
    const response = await fetch(endpoint, {
      headers: { "User-Agent": "Mozilla/5.0" },
      next: { revalidate: 60 * 60 * 24 * 30 },
    });

    if (!response.ok || !response.body) {
      return NextResponse.json({ error: "Speech service unavailable" }, { status: 502 });
    }

    return new NextResponse(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") || "audio/mpeg",
        "Cache-Control": "public, max-age=2592000, s-maxage=2592000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Speech service unavailable" }, { status: 502 });
  }
}
