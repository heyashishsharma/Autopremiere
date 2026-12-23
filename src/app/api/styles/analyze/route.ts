import { NextResponse } from "next/server";
import { z } from "zod";
import { listStyleProfiles, saveStyleProfile } from "@/lib/db";
import { analyzeReferenceFolder } from "@/lib/engines/style-analyzer";

const AnalyzeRequestSchema = z.object({
  folderPath: z.string().max(400).optional(),
  name: z.string().max(120).optional(),
  useVision: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = AnalyzeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await analyzeReferenceFolder({
      folderPath: parsed.data.folderPath,
      name: parsed.data.name,
      useVision: parsed.data.useVision,
    });

    saveStyleProfile(result.profile);
    for (const derived of result.derivedProfiles) {
      saveStyleProfile(derived);
    }

    return NextResponse.json({
      ok: true,
      folderPath: result.folderPath,
      profile: result.profile,
      derivedProfiles: result.derivedProfiles,
      breakdowns: result.breakdowns,
      usedVision: result.usedVision,
      warnings: result.warnings,
      customProfiles: listStyleProfiles(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to analyze reference folder",
      },
      { status: 400 }
    );
  }
}
