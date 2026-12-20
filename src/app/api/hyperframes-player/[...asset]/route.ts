import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const DIST_ROOT = path.resolve(
  process.cwd(),
  "node_modules",
  "@hyperframes",
  "player",
  "dist"
);

export async function GET(
  _req: Request,
  context: { params: Promise<{ asset: string[] }> }
) {
  const { asset } = await context.params;
  if (!asset || asset.length === 0) {
    return NextResponse.json({ error: "Asset required" }, { status: 400 });
  }

  const joined = asset.join("/");
  if (joined === "gsap.min.js") {
    const gsapPath = path.resolve(
      process.cwd(),
      "node_modules",
      "gsap",
      "dist",
      "gsap.min.js"
    );
    if (fs.existsSync(gsapPath)) {
      return new NextResponse(fs.readFileSync(gsapPath), {
        status: 200,
        headers: { "Content-Type": "application/javascript; charset=utf-8" },
      });
    }
    return NextResponse.json({ error: "GSAP not found" }, { status: 404 });
  }

  const resolved = path.resolve(DIST_ROOT, joined);
  if (!resolved.startsWith(DIST_ROOT) || !fs.existsSync(resolved)) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  return new NextResponse(fs.readFileSync(resolved), {
    status: 200,
    headers: { "Content-Type": "application/javascript; charset=utf-8" },
  });
}
