import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { chatData } = await req.json();

    const [res1, res2] = await Promise.all([
      client.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 800,
        messages: [
          {
            role: "user",
            content: `당신은 연애 심리 전문가이자 재회 컨설턴트입니다. 아래 대화를 분석해주세요.\n\n${chatData}\n\n💔 이별 원인 분석\n대화에서 읽히는 감정의 흐름과 갈등 패턴을 3~4문장으로\n\n🧠 상대방 성격 유형\n대화 스타일로 파악한 성격과 애착 유형을 3~4문장으로`,
          },
        ],
      }),
      client.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 800,
        messages: [
          {
            role: "user",
            content: `당신은 연애 심리 전문가이자 재회 컨설턴트입니다. 아래 대화를 분석해주세요.\n\n${chatData}\n\n💡 재회 공략법 3가지\n이 사람에게 맞는 구체적인 전략을 번호로, 각 2~3문장씩\n\n⚠️ 절대 하면 안 되는 것\n이 사람한테 역효과 나는 행동 3가지를 번호로`,
          },
        ],
      }),
    ]);

    const text1 =
      res1.content[0].type === "text" ? res1.content[0].text : "";
    const text2 =
      res2.content[0].type === "text" ? res2.content[0].text : "";

    return NextResponse.json({ analysis: text1 + "\n\n" + text2 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
