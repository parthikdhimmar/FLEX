export async function GET(request) {
  const url = new URL(request.url);
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
  const response = await fetch(`${apiBase}/products?${url.searchParams.toString()}`, { cache: "no-store" });
  if (!response.ok) {
    return Response.json({ message: "FLEX backend API is unavailable." }, { status: response.status });
  }
  return Response.json(await response.json());
}
