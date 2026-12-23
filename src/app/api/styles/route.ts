import { NextResponse } from "next/server";
import { deleteStyleProfile, listStyleProfiles } from "@/lib/db";
import { ALL_BUILTIN_STYLE_PROFILES } from "@/lib/engines/style-presets";

export async function GET() {
  return NextResponse.json({
    presets: ALL_BUILTIN_STYLE_PROFILES,
    customProfiles: listStyleProfiles(),
  });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing style profile id" }, { status: 400 });
  }
  const ok = deleteStyleProfile(id);
  return NextResponse.json({ ok });
}
