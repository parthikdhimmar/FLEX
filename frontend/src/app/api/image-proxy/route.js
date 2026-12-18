import { NextResponse } from "next/server";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

export async function GET(request) {
  const targetUrl = request.nextUrl.searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ message: "Image URL is required." }, { status: 400 });
  }

  try {
    const target = new URL(targetUrl);
    const allowedOrigins = [new URL(apiBaseUrl).origin];
    if (supabaseUrl) {
      allowedOrigins.push(new URL(supabaseUrl).origin);
    }

    if (!['http:', 'https:'].includes(target.protocol) || !allowedOrigins.includes(target.origin)) {
      return NextResponse.json({ message: "Image source is not allowed." }, { status: 403 });
    }

    const response = await fetch(target, { cache: "no-store" });
    if (!response.ok) {
      return NextResponse.json({ message: "Image could not be loaded." }, { status: response.status });
    }

    return new Response(await response.arrayBuffer(), {
      headers: {
        "Cache-Control": "private, max-age=300",
        "Content-Type": response.headers.get("content-type") || "image/jpeg",
      },
    });
  } catch {
    return NextResponse.json({ message: "Invalid image URL." }, { status: 400 });
  }
}
