
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const origin = process.env.APP_ORIGIN;

  if (!origin || request.headers.get("origin") !== origin) {
    return NextResponse.json(
      { detail: "Invalid origin" },
      { status: 403 }
    );
  }

  const response = NextResponse.redirect(
    new URL("/login", origin),
    303
  );

  response.cookies.set("atlas_access_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
