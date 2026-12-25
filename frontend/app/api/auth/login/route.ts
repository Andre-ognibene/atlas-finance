import { NextResponse } from "next/server";

import { apiFetch } from "@/services/api";
import type { TokenResponse } from "@/types/auth";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== process.env.APP_ORIGIN) {
    return NextResponse.json({ detail: "Invalid origin" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);

  if (
    !body ||
    typeof body.email !== "string" ||
    typeof body.password !== "string"
  ) {
    return NextResponse.json({ detail: "Invalid request" }, { status: 400 });
  }

  try {
    const response = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: body.email,
        password: body.password,
      }),
    });

    if (!response.ok) {
      if (response.status === 429)
        return new Response(null, {
          status: 429,
          headers: { "Retry-After": "60" },
        });
      if (response.status === 401) {
        return NextResponse.json(
          { detail: "Invalid email or password" },
          { status: 401 },
        );
      }

      if (response.status === 422) {
        return NextResponse.json(
          { detail: "Please check your credentials" },
          { status: 422 },
        );
      }

      return NextResponse.json(
        { detail: "Authentication service unavailable" },
        { status: 502 },
      );
    }

    const data: TokenResponse = await response.json();

    const result = NextResponse.json({
      success: true,
    });

    result.headers.set("Cache-Control", "no-store");

    result.cookies.set("atlas_access_token", data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: data.expires_in,
      path: "/",
    });

    return result;
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to the server" },
      { status: 503 },
    );
  }
}
