import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=in&q=${encodeURIComponent(q)}`,
      {
        headers: {
          "User-Agent": "SaguntaraHomestay/1.0 (https://saguntara-homestay.vercel.app)",
          "Accept-Language": "en",
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

    const data = await res.json();
    return NextResponse.json({ results: Array.isArray(data) ? data : [] });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
