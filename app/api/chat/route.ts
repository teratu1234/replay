import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { messages, system, maxTokens = 400 } = await req.json();

    const params: Anthropic.MessageCreateParams = {
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      messages,
    };
    if (system) params.system = system;

    const response = await client.messages.create(params);
    const text =
      response.content[0].type === "text" ? response.content[0].text : "";

    return NextResponse.json({ text });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
