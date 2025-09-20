import { Source } from "@/types";
import { NextRequest, NextResponse } from "next/server";

const sources: Source[] = [];

export async function GET() {
  return NextResponse.json(sources);
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  // Process file here (extract text, etc.)
  const newSource: Source = {
    id: Date.now().toString(),
    name: file.name,
    type: file.type.includes("pdf") ? "pdf" as const : "text" as const,
    content: await file.text(),
    uploadedAt: new Date(),
    size: file.size,
  };

  sources.push(newSource);
  return NextResponse.json(newSource);
}
