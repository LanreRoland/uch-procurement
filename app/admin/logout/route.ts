import { clearAdminSession } from "@/lib/cms/auth";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  await clearAdminSession();
  return NextResponse.redirect(new URL("/", request.url), 303);
}
