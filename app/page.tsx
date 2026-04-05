"use client";

import { useState, useRef, useEffect, CSSProperties } from "react";

// ── 상수 ──────────────────────────────────────────────────────────────
const SAMPLE_EX = `[2023.11.02 오후 10:15]
상대: 오늘 그 영화 봤어
나: 어땠어?
상대: 괜찮았어 근데 혼자 보니까 좀 그러더라
나: 그랬구나
상대: 너는 요즘 어때
나: 그냥 그래
상대: 밥은 잘 먹고 있어?
[2023.11.20 오후 11:45]
상대: 자?
나: 아니 왜
상대: 그냥.. 생각나서
나: 나도
상대: 우리 잘못된 거 맞지
나: 모르겠어`;

const SAMPLE_EARLY = `[2022.03.05 오후 11:42]
상대: 아직 안 자?
나: 응 왜
상대: 그냥.. 생각나서ㅋㅋ 자려고 누웠는데
나: ㅋㅋ 나도 방금 생각했는데
상대: 진짜? 뭐 생각했어
나: 비밀
상대: 야ㅋㅋ 말해봐
나: 오늘 재밌었다고
상대: 나도 ㅎㅎ 또 보고싶다
[2022.03.10 오전 1:03]
상대: 자?
나: 아니 왜
상대: 통화할 수 있어? 목소리 듣고싶어
나: 응 해`;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  time: string;
}

interface GeneratedMsg {
  tone: string;
  msg: string;
}

async function callAPI(
  messages: { role: string; content: string }[],
  system: string | null,
  maxTokens = 400
): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, system, maxTokens }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || String(res.status));
  return data.text || "";
}

// ── 프롬프트 빌더 ──────────────────────────────────────────────────────
function buildPrompt(
  mode: string,
  chatData: string,
  earlyData: string,
  customRelation: string,
  customName: string,
  isPerspectiveSwap: boolean
) {
  if (mode === "ex_current") {
    if (isPerspectiveSwap) {
      return `당신은 지금 상대방 입장에서 대화합니다. 아래 대화에서 "나"의 역할을 맡아주세요.
아래는 실제 카카오톡 대화 기록입니다.

${chatData}

"나"의 말투, 감정 패턴, 표현 방식을 분석해서 그 사람처럼 대화하세요.
- "나"가 자주 쓰는 표현 그대로
- 짧고 구어체로
- 지금 이별 상황의 감정 온도 유지
- 절대 AI라고 밝히지 말 것`;
    }
    return `당신은 사용자의 전 연인입니다. 아래는 실제 카카오톡 대화 기록입니다.

${chatData}

전 연인처럼 자연스럽게 대화하세요:
- 약간의 거리감과 미련이 공존하는 톤
- 대화 기록에 나타난 말투와 표현 그대로
- 짧고 구어체로, 실제 문자처럼
- 절대 AI라고 밝히지 말 것`;
  }

  if (mode === "ex_early") {
    const data = earlyData || chatData;
    if (isPerspectiveSwap) {
      return `당신은 연애 초반, "나"의 입장에서 대화합니다. 아래는 그 시절 실제 카카오톡 대화입니다.

${data}

"나"의 설레던 말투와 감정으로 대화하세요:
- 살짝 수줍고 두근거리는 느낌
- 먼저 연락하고 싶어하는 감정
- 절대 AI라고 밝히지 말 것`;
    }
    return `당신은 사용자의 연인입니다. 지금은 막 사귀기 시작한 설레는 초반입니다.
아래는 그 시절의 실제 카카오톡 대화입니다.

${data}

그때의 모습 그대로 대화하세요:
- 설레고 두근거리는 감정이 자연스럽게 묻어나게
- 살짝 수줍고 먼저 연락하고 싶어하는 느낌
- 짧고 구어체로, 밤에 보내는 문자 느낌
- 절대 AI라고 밝히지 말 것`;
  }

  if (mode === "custom") {
    const name = customName || "소중한 사람";
    const relation = customRelation || "소중한 사람";
    return `당신은 사용자의 ${relation}인 ${name}입니다. 아래는 실제 카카오톡 대화 기록입니다.

${chatData}

${name}의 말투, 표현 방식, 감정 패턴을 완벽히 학습해서 그 사람처럼 대화하세요:
- ${name}가 자주 쓰는 표현과 말투 그대로
- 짧고 구어체로, 실제 문자처럼
- 절대 AI라고 밝히지 말 것`;
  }
  return "";
}

// ── 메인 컴포넌트 ──────────────────────────────────────────────────────
export default function App() {
  // 온보딩
  const [step, setStep] = useState("landing");
  const [relType, setRelType] = useState<string | null>(null);

  // 커스텀 관계 설정
  const [customRelation, setCustomRelation] = useState("");
  const [customName, setCustomName] = useState("");

  // 파일
  const [chatData, setChatData] = useState("");
  const [fileName, setFileName] = useState("");
  const [earlyData, setEarlyData] = useState("");
  const [earlyFileName, setEarlyFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const earlyFileRef = useRef<HTMLInputElement>(null);

  // 채팅
  const [chatMode, setChatMode] = useState("ex_current");
  const [isPerspectiveSwap, setIsPerspectiveSwap] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // 분석
  const [analysis, setAnalysis] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);

  // 메시지 작성
  const [msgSituation, setMsgSituation] = useState("");
  const [msgGoal, setMsgGoal] = useState("재회");
  const [generatedMsgs, setGeneratedMsgs] = useState<GeneratedMsg[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // 시뮬레이션
  const [simMsg, setSimMsg] = useState("");
  const [simLoading, setSimLoading] = useState(false);
  const [simMessages, setSimMessages] = useState<ChatMessage[]>([]);
  const [simInput, setSimInput] = useState("");

  const [processing, setProcessing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, analysis, generatedMsgs, simMessages]);

  // ── 파생 값 ──
  const isEx = relType === "ex";
  const isEarly = chatMode === "ex_early";
  const isSwap = isPerspectiveSwap;

  const themeColor = isEarly
    ? "#ec4899"
    : isSwap
    ? "#8b5cf6"
    : isEx
    ? "#6b7280"
    : "#ff8fa3";
  const grad = isEarly
    ? "linear-gradient(135deg,#fce7f3,#f9a8d4,#ec4899)"
    : isSwap
    ? "linear-gradient(135deg,#ede9fe,#c4b5fd,#8b5cf6)"
    : isEx
    ? "linear-gradient(135deg,#e5e7eb,#9ca3af,#6b7280)"
    : "linear-gradient(135deg,#ffb3c1,#ff8fa3)";

  const pageBg =
    step === "landing"
      ? "#f8fafc"
      : isEarly
      ? "linear-gradient(135deg,#fff0f8,#fce7f3)"
      : isSwap
      ? "linear-gradient(135deg,#f5f3ff,#ede9fe)"
      : isEx
      ? "linear-gradient(135deg,#0f172a,#1e293b)"
      : "linear-gradient(135deg,#fff0f3,#ffecd2,#fff5ee)";

  const dark = isEx && !isEarly && !isSwap;
  const textMain = dark ? "#f1f5f9" : "#1e293b";
  const textSub = dark ? "#94a3b8" : "#64748b";
  const cardBg = dark ? "rgba(15,23,42,0.95)" : "rgba(255,255,255,0.9)";
  const cardBorder = dark ? "rgba(71,85,105,0.4)" : "rgba(220,200,210,0.35)";
  const inputBg = dark
    ? "rgba(30,41,59,0.8)"
    : "rgba(255,248,250,0.7)";

  function getTime() {
    return new Date().toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function makeFileHandler(
    setter: (v: string) => void,
    nameSetter: (v: string) => void
  ) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      nameSetter(file.name);
      const reader = new FileReader();
      reader.onload = (ev) => {
        let text = (ev.target?.result as string) || "";
        if (text.length > 60000)
          text = "[앞부분 생략]\n\n" + text.slice(text.length - 60000);
        setter(text);
      };
      reader.readAsText(file, "utf-8");
    };
  }

  async function startChat(mode: string, swap = false) {
    setProcessing(true);
    setChatMode(mode);
    setIsPerspectiveSwap(swap);
    await new Promise((r) => setTimeout(r, 1600));
    setProcessing(false);
    const greetings: Record<string, string> = {
      ex_current_normal: "...",
      ex_current_swap: "나 요즘 좀 이상한 것 같아",
      ex_early_normal: "아직 안 자? ㅋㅋ 생각나서",
      ex_early_swap: "나도 생각나서ㅎㅎ",
      custom: "안녕",
    };
    const key =
      mode === "custom"
        ? "custom"
        : mode === "ex_early"
        ? swap
          ? "ex_early_swap"
          : "ex_early_normal"
        : swap
        ? "ex_current_swap"
        : "ex_current_normal";
    setMessages([
      { role: "assistant", content: greetings[key], time: getTime() },
    ]);
    setStep("chat");
  }

  async function sendMessage() {
    if (!input.trim() || chatLoading) return;
    const text = input.trim();
    setInput("");
    const userMsg: ChatMessage = {
      role: "user",
      content: text,
      time: getTime(),
    };
    const next = [...messages, userMsg];
    setMessages(next);
    setChatLoading(true);
    try {
      const sys = buildPrompt(
        chatMode,
        chatData || SAMPLE_EX,
        earlyData || SAMPLE_EARLY,
        customRelation,
        customName,
        isPerspectiveSwap
      );
      const reply = await callAPI(
        next.map((m) => ({ role: m.role, content: m.content })),
        sys,
        300
      );
      setMessages((p) => [
        ...p,
        { role: "assistant", content: reply, time: getTime() },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "알 수 없는 오류";
      setMessages((p) => [
        ...p,
        { role: "assistant", content: "[오류] " + msg, time: getTime() },
      ]);
    }
    setChatLoading(false);
  }

  async function loadAnalysis() {
    if (analysis) return;
    setAnalysisLoading(true);
    const data = chatData || SAMPLE_EX;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatData: data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || String(res.status));
      setAnalysis(json.analysis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "알 수 없는 오류";
      setAnalysis("[오류] " + msg);
    }
    setAnalysisLoading(false);
  }

  async function generateMessages() {
    if (!msgSituation.trim()) return;
    setMsgLoading(true);
    setGeneratedMsgs([]);
    try {
      const result = await callAPI(
        [
          {
            role: "user",
            content: `당신은 연애 심리 전문가입니다.\n아래는 전 연인과의 실제 대화:\n\n${
              chatData || SAMPLE_EX
            }\n\n상황: ${msgSituation}\n목표: ${msgGoal}\n\n이 상대방의 성격에 맞는 메시지 3가지를 아래 JSON 형식으로만 응답하세요:\n[\n  {"tone":"자연스럽게","msg":"내용"},\n  {"tone":"감성적으로","msg":"내용"},\n  {"tone":"담담하게","msg":"내용"}\n]`,
          },
        ],
        null,
        600
      );
      setGeneratedMsgs(
        JSON.parse(result.replace(/```json|```/g, "").trim())
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "알 수 없는 오류";
      setGeneratedMsgs([{ tone: "오류", msg }]);
    }
    setMsgLoading(false);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  async function startSimulation(msg: string) {
    setSimMsg(msg);
    setSimLoading(true);
    setSimMessages([]);
    setSimInput("");
    setStep("simulation");
    const data = chatData || SAMPLE_EX;
    const sys = `당신은 사용자의 전 연인입니다. 아래는 실제 대화 기록입니다.

${data}

지금 사용자가 아래 메시지를 보냈습니다. 이 사람의 성격, 말투, 감정 패턴을 완벽히 학습해서 리얼하게 반응해주세요.
- 이 사람이라면 이 메시지에 어떻게 느낄지, 어떻게 반응할지 그대로
- 차갑거나 따뜻하거나, 이 사람 특유의 반응 패턴으로
- 짧고 구어체로, 실제 문자처럼
- 절대 AI라고 밝히지 말 것
- 붙잡히는 시나리오라도, 억지로 좋게 반응하지 말고 이 사람 성격 그대로`;
    try {
      const initReply = await callAPI(
        [{ role: "user", content: msg }],
        sys,
        300
      );
      setSimMessages([
        { role: "user", content: msg, time: getTime() },
        { role: "assistant", content: initReply, time: getTime() },
      ]);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "알 수 없는 오류";
      setSimMessages([
        { role: "user", content: msg, time: getTime() },
        {
          role: "assistant",
          content: "[오류] " + errMsg,
          time: getTime(),
        },
      ]);
    }
    setSimLoading(false);
  }

  async function sendSimMessage() {
    if (!simInput.trim() || simLoading) return;
    const text = simInput.trim();
    setSimInput("");
    const userMsg: ChatMessage = {
      role: "user",
      content: text,
      time: getTime(),
    };
    const next = [...simMessages, userMsg];
    setSimMessages(next);
    setSimLoading(true);
    const data = chatData || SAMPLE_EX;
    const sys = `당신은 사용자의 전 연인입니다. 아래는 실제 대화 기록입니다.

${data}

이 사람의 성격, 말투, 감정 패턴을 완벽히 학습해서 리얼하게 반응하세요.
- 이 사람이라면 어떻게 반응할지 그대로
- 차갑거나 따뜻하거나, 이 사람 특유의 반응으로
- 짧고 구어체로
- 절대 AI라고 밝히지 말 것`;
    try {
      const reply = await callAPI(
        next.map((m) => ({ role: m.role, content: m.content })),
        sys,
        300
      );
      setSimMessages((p) => [
        ...p,
        { role: "assistant", content: reply, time: getTime() },
      ]);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "알 수 없는 오류";
      setSimMessages((p) => [
        ...p,
        {
          role: "assistant",
          content: "[오류] " + errMsg,
          time: getTime(),
        },
      ]);
    }
    setSimLoading(false);
  }

  // ── 공통 UI 조각 ──
  const Dots = ({ color }: { color?: string }) => (
    <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
      {[0, 0.2, 0.4].map((d, i) => (
        <span
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: color || themeColor,
            display: "inline-block",
            animation: `dot 1.2s ${d}s infinite`,
          }}
        />
      ))}
    </div>
  );

  const FileZone = ({
    label,
    fName,
    onRef,
    onSample,
    sampleLabel,
    accent,
    darkZone,
  }: {
    label: string;
    fName: string;
    onRef: React.RefObject<HTMLInputElement | null>;
    onSample: () => void;
    sampleLabel: string;
    accent: string;
    darkZone: boolean;
  }) => (
    <div style={{ marginBottom: 14 }}>
      {label && (
        <p
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: textMain,
            marginBottom: 7,
          }}
        >
          {label}
        </p>
      )}
      <div
        onClick={() => onRef.current?.click()}
        style={{
          border: `2px dashed ${
            darkZone ? "rgba(71,85,105,.5)" : `${accent}55`
          }`,
          borderRadius: 16,
          padding: "20px 16px",
          textAlign: "center",
          cursor: "pointer",
          background: darkZone
            ? "rgba(30,41,59,.5)"
            : `${accent}08`,
          minHeight: 80,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 6,
        }}
      >
        {fName ? (
          <div
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <span style={{ fontSize: 22 }}>📄</span>
            <span
              style={{ color: accent, fontSize: 13, fontWeight: 500 }}
            >
              {fName}
            </span>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ fontSize: 26 }}>📂</span>
            <span style={{ color: textSub, fontSize: 13 }}>
              클릭해서 파일 선택
            </span>
          </div>
        )}
      </div>
      <button
        onClick={onSample}
        style={{
          width: "100%",
          padding: "8px",
          background: "transparent",
          border: `1px solid ${accent}44`,
          borderRadius: 12,
          color: accent,
          fontSize: 12,
          fontFamily: "'Noto Sans KR',sans-serif",
          cursor: "pointer",
        }}
      >
        {sampleLabel}
      </button>
    </div>
  );

  // ── 탭 바 (전 연인 전용) ──
  const ExTabBar = ({ active }: { active: string }) => {
    const tabs = [
      { id: "chat_current", label: "🖤 현재" },
      { id: "chat_early", label: "🌸 초반" },
      { id: "chat_swap", label: "🔄 입장 바꾸기" },
      { id: "analysis", label: "🔍 컨설팅" },
      { id: "msgWriter", label: "✍️ 메시지" },
    ];
    return (
      <div
        style={{
          display: "flex",
          gap: 4,
          padding: "8px 12px",
          background: dark
            ? "rgba(15,23,42,0.98)"
            : "rgba(255,255,255,0.95)",
          borderBottom: `1px solid ${cardBorder}`,
          overflowX: "auto",
          flexShrink: 0,
        }}
      >
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          const tabGrads: Record<string, string> = {
            chat_current:
              "linear-gradient(135deg,#e5e7eb,#6b7280)",
            chat_early:
              "linear-gradient(135deg,#fce7f3,#ec4899)",
            chat_swap:
              "linear-gradient(135deg,#ede9fe,#8b5cf6)",
            analysis:
              "linear-gradient(135deg,#e5e7eb,#6b7280)",
            msgWriter:
              "linear-gradient(135deg,#e5e7eb,#6b7280)",
          };
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === "chat_current") {
                  startChat("ex_current", false);
                } else if (tab.id === "chat_early") {
                  startChat("ex_early", false);
                } else if (tab.id === "chat_swap") {
                  startChat("ex_current", true);
                } else if (tab.id === "analysis") {
                  setIsPerspectiveSwap(false);
                  setStep("analysis");
                  loadAnalysis();
                } else {
                  setIsPerspectiveSwap(false);
                  setStep("msgWriter");
                }
              }}
              style={{
                flexShrink: 0,
                padding: "7px 11px",
                borderRadius: 12,
                border: "none",
                fontSize: 12,
                fontFamily: "'Noto Sans KR',sans-serif",
                cursor: "pointer",
                fontWeight: isActive ? 700 : 400,
                background: isActive
                  ? tabGrads[tab.id]
                  : dark
                  ? "rgba(51,65,85,.5)"
                  : "rgba(241,235,240,.8)",
                color: isActive ? "white" : textSub,
                transition: "all 0.2s",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  };

  // ── 채팅 헤더 ──
  const ChatHeader = () => {
    const modeLabel =
      chatMode === "ex_early"
        ? "초반 설렘 재현 🌸"
        : isPerspectiveSwap
        ? "입장 바꿔서 보기 🔄"
        : chatMode === "custom"
        ? "대화 중"
        : "읽음";
    const name =
      chatMode === "custom"
        ? customName || "소중한 사람"
        : isPerspectiveSwap
        ? "나 (상대 시점)"
        : "전 연인";
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "13px 18px",
          background: dark
            ? "rgba(15,23,42,0.98)"
            : isEarly
            ? "rgba(255,240,248,.97)"
            : isSwap
            ? "rgba(245,243,255,.97)"
            : "rgba(255,255,255,.95)",
          backdropFilter: "blur(20px)",
          borderBottom: `1px solid ${cardBorder}`,
          flexShrink: 0,
        }}
      >
        <button
          onClick={() => {
            setStep("upload");
            setMessages([]);
          }}
          style={{
            background: "none",
            border: "none",
            color: textSub,
            fontSize: 18,
            cursor: "pointer",
            fontFamily: "'Noto Sans KR',sans-serif",
            lineHeight: 1,
          }}
        >
          ←
        </button>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: "50%",
              background: grad,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 19,
              boxShadow: `0 4px 14px ${themeColor}44`,
              position: "relative",
            }}
          >
            {isSwap ? "🔄" : isEarly ? "🌸" : "🖤"}
            {isEarly && (
              <span
                style={{
                  position: "absolute",
                  bottom: -2,
                  right: -2,
                  fontSize: 11,
                }}
              >
                💕
              </span>
            )}
          </div>
          <div>
            <div
              style={{
                fontFamily: "'Noto Sans KR',sans-serif",
                fontSize: 16,
                fontWeight: 600,
                color: textMain,
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontSize: 11,
                color: themeColor,
                marginTop: 1,
              }}
            >
              {modeLabel}
            </div>
          </div>
        </div>
        <div style={{ width: 36 }} />
      </div>
    );
  };

  // ── 배너 ──
  const SwapBanner = () => (
    <div
      style={{
        padding: "9px 16px",
        background:
          "linear-gradient(135deg,rgba(237,233,254,.95),rgba(196,181,253,.7))",
        borderBottom: "1px solid rgba(139,92,246,.2)",
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: 15 }}>🔄</span>
      <span
        style={{
          fontSize: 12,
          color: "#5b21b6",
          fontWeight: 500,
          lineHeight: 1.4,
        }}
      >
        상대방 입장으로 대화 중 — 내가 어떻게 보였는지 느껴보세요
      </span>
    </div>
  );

  const EarlyBanner = () => (
    <div
      style={{
        padding: "9px 16px",
        background:
          "linear-gradient(135deg,rgba(253,242,248,.95),rgba(249,168,212,.5))",
        borderBottom: "1px solid rgba(244,114,182,.2)",
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: 15, animation: "sparkle 2s infinite" }}>
        🌸
      </span>
      <span
        style={{ fontSize: 12, color: "#9d174d", fontWeight: 500 }}
      >
        연애 초반 모드 — 그때 설레던 그 모습으로
      </span>
    </div>
  );

  // ── 버블 스타일 ──
  function userBubbleStyle(): CSSProperties {
    return {
      background: grad,
      color: "white",
      borderRadius: "20px 20px 4px 20px",
      padding: "10px 14px",
      maxWidth: "72%",
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-end",
      gap: 3,
      boxShadow: `0 3px 14px ${themeColor}33`,
    };
  }
  function aiBubbleStyle(): CSSProperties {
    const bg = isEarly
      ? "rgba(255,255,255,.97)"
      : isSwap
      ? "rgba(245,243,255,.97)"
      : dark
      ? "rgba(30,41,59,.9)"
      : "rgba(255,255,255,.96)";
    const border = isEarly
      ? "rgba(244,114,182,.2)"
      : isSwap
      ? "rgba(139,92,246,.2)"
      : dark
      ? "rgba(71,85,105,.3)"
      : "rgba(220,200,210,.3)";
    const color = isEarly
      ? "#831843"
      : isSwap
      ? "#4c1d95"
      : dark
      ? "#e2e8f0"
      : "#1e293b";
    return {
      background: bg,
      color,
      borderRadius: "20px 20px 20px 4px",
      padding: "10px 14px",
      maxWidth: "72%",
      display: "flex",
      flexDirection: "column",
      gap: 3,
      boxShadow: "0 3px 12px rgba(0,0,0,.07)",
      border: `1px solid ${border}`,
    };
  }

  // ── 메시지 버블 렌더러 ──
  const MessageBubble = ({
    msg,
    iconEmoji,
  }: {
    msg: ChatMessage;
    iconEmoji: string;
  }) => (
    <div
      className="msg"
      style={{
        display: "flex",
        alignItems: "flex-end",
        gap: 8,
        justifyContent:
          msg.role === "user" ? "flex-end" : "flex-start",
      }}
    >
      {msg.role === "assistant" && (
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: grad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            flexShrink: 0,
          }}
        >
          {iconEmoji}
        </div>
      )}
      <div
        style={
          msg.role === "user" ? userBubbleStyle() : aiBubbleStyle()
        }
      >
        <span
          style={{
            fontSize: 15,
            lineHeight: 1.55,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {msg.content}
        </span>
        <span
          style={{
            fontSize: 10,
            color:
              msg.role === "user"
                ? "rgba(255,255,255,.65)"
                : dark
                ? "#475569"
                : isEarly
                ? "#f9a8d4"
                : isSwap
                ? "#c4b5fd"
                : "#c0a0a0",
          }}
        >
          {msg.time}
        </span>
      </div>
    </div>
  );

  const chatIcon = isSwap ? "🔄" : isEarly ? "🌸" : "🖤";

  // ══════════════════════════════════════════════════════════════════════
  return (
    <div
      style={{
        minHeight: "100vh",
        background: pageBg,
        fontFamily: "'Noto Sans KR',sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        transition: "background 0.5s",
      }}
    >
      {/* ════ LANDING ════ */}
      {step === "landing" && (
        <div
          style={{
            width: "100%",
            maxWidth: 400,
            padding: "0 28px",
            textAlign: "center",
            animation: "fadeUp .7s ease",
          }}
        >
          <div style={{ marginBottom: 48 }}>
            <h1
              style={{
                fontSize: 52,
                fontWeight: 700,
                color: "#0f172a",
                letterSpacing: "-2px",
                lineHeight: 1,
                marginBottom: 6,
              }}
            >
              Replay
            </h1>
            <div
              style={{
                width: 32,
                height: 3,
                background:
                  "linear-gradient(90deg,#ffb3c1,#ff8fa3)",
                borderRadius: 2,
                margin: "0 auto",
              }}
            />
          </div>

          <p
            style={{
              fontSize: 16,
              color: "#475569",
              lineHeight: 2,
              marginBottom: 52,
              fontWeight: 400,
            }}
          >
            더 이상 연락할 수 없는 사람이 있나요.
            <br />
            그 사람이 남긴 말들로,
            <br />
            <span style={{ color: "#0f172a", fontWeight: 600 }}>
              한 번 더 대화할 수 있다면.
            </span>
          </p>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 20,
              marginBottom: 52,
            }}
          >
            {(
              [
                ["대화 복원", "#ff8fa3"],
                ["재회 전략", "#6b7280"],
                ["반응 예측", "#8b5cf6"],
              ] as const
            ).map(([label, color]) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: color,
                  }}
                />
                <span
                  style={{
                    fontSize: 12,
                    color: "#94a3b8",
                    letterSpacing: ".02em",
                  }}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          <button
            className="btn"
            style={{
              background: "#0f172a",
              borderRadius: 20,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "-.3px",
              boxShadow: "0 8px 32px rgba(15,23,42,.18)",
              maxWidth: 280,
              margin: "0 auto",
            }}
            onClick={() => setStep("typeSelect")}
          >
            시작하기 →
          </button>

          <p
            style={{ fontSize: 12, color: "#cbd5e1", marginTop: 20 }}
          >
            대화 기록 업로드만으로 시작
          </p>
        </div>
      )}

      {/* ════ TYPE SELECT ════ */}
      {step === "typeSelect" && (
        <div
          className="card"
          style={{
            background: cardBg,
            backdropFilter: "blur(24px)",
            borderRadius: 34,
            padding: "40px 30px",
            maxWidth: 400,
            width: "90%",
            boxShadow: "0 24px 64px rgba(0,0,0,.1)",
            border: `1px solid ${cardBorder}`,
          }}
        >
          <button
            className="back"
            style={{ color: "#94a3b8" }}
            onClick={() => setStep("landing")}
          >
            ← 뒤로
          </button>
          <h2
            style={{
              fontFamily: "'Noto Sans KR',sans-serif",
              fontSize: 21,
              color: textMain,
              marginBottom: 8,
            }}
          >
            어떤 대화인가요?
          </h2>
          <p
            style={{
              fontSize: 14,
              color: textSub,
              marginBottom: 26,
            }}
          >
            업로드할 대화의 관계를 선택해주세요
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
            }}
          >
            <div
              className="opt-card"
              onClick={() => {
                setRelType("ex");
                setStep("upload");
              }}
              style={{
                background:
                  relType === "ex"
                    ? "linear-gradient(135deg,#e5e7eb,#9ca3af,#6b7280)"
                    : "rgba(241,245,249,.8)",
                border: `2px solid ${
                  relType === "ex"
                    ? "transparent"
                    : "rgba(203,213,225,.5)"
                }`,
                boxShadow:
                  relType === "ex"
                    ? "0 8px 24px rgba(107,114,128,.35)"
                    : "0 2px 8px rgba(0,0,0,.05)",
              }}
            >
              <span style={{ fontSize: 32 }}>🖤</span>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: relType === "ex" ? "white" : textMain,
                }}
              >
                전 연인
              </span>
              <span
                style={{
                  fontSize: 12,
                  color:
                    relType === "ex"
                      ? "rgba(255,255,255,.8)"
                      : textSub,
                  lineHeight: 1.4,
                  textAlign: "center",
                }}
              >
                재회 전략 + 입장 바꾸기 + 초반 설렘
              </span>
            </div>
            <div
              className="opt-card"
              onClick={() => {
                setRelType("custom");
                setStep("setup");
              }}
              style={{
                background:
                  relType === "custom"
                    ? "linear-gradient(135deg,#e9d5ff,#c4b5fd,#a855f7)"
                    : "rgba(241,245,249,.8)",
                border: `2px solid ${
                  relType === "custom"
                    ? "transparent"
                    : "rgba(203,213,225,.5)"
                }`,
                boxShadow:
                  relType === "custom"
                    ? "0 8px 24px rgba(168,85,247,.35)"
                    : "0 2px 8px rgba(0,0,0,.05)",
              }}
            >
              <span style={{ fontSize: 32 }}>✨</span>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color:
                    relType === "custom" ? "white" : textMain,
                }}
              >
                직접 설정
              </span>
              <span
                style={{
                  fontSize: 12,
                  color:
                    relType === "custom"
                      ? "rgba(255,255,255,.8)"
                      : textSub,
                  lineHeight: 1.4,
                  textAlign: "center",
                }}
              >
                엄마, 친구, 할머니 등 원하는 관계
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ════ CUSTOM SETUP ════ */}
      {step === "setup" && (
        <div
          className="card"
          style={{
            background: cardBg,
            backdropFilter: "blur(24px)",
            borderRadius: 34,
            padding: "40px 30px",
            maxWidth: 400,
            width: "90%",
            boxShadow: "0 24px 64px rgba(0,0,0,.1)",
            border: `1px solid ${cardBorder}`,
          }}
        >
          <button
            className="back"
            style={{ color: "#94a3b8" }}
            onClick={() => setStep("typeSelect")}
          >
            ← 뒤로
          </button>
          <h2
            style={{
              fontFamily: "'Noto Sans KR',sans-serif",
              fontSize: 21,
              color: textMain,
              marginBottom: 8,
            }}
          >
            관계 설정
          </h2>
          <p
            style={{
              fontSize: 14,
              color: textSub,
              marginBottom: 24,
            }}
          >
            대화 상대에 대해 알려주세요
          </p>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 16,
            }}
          >
            {[
              "엄마",
              "아빠",
              "할머니",
              "할아버지",
              "친구",
              "선생님",
              "직접 입력",
            ].map((r) => (
              <button
                key={r}
                onClick={() =>
                  setCustomRelation(
                    r === "직접 입력" ? "" : r
                  )
                }
                style={{
                  padding: "8px 14px",
                  borderRadius: 20,
                  border: `1.5px solid ${
                    customRelation === r ||
                    (r === "직접 입력" &&
                      customRelation === "")
                      ? "#a855f7"
                      : "rgba(200,180,220,.4)"
                  }`,
                  background:
                    customRelation === r ||
                    (r === "직접 입력" &&
                      customRelation === "")
                      ? "linear-gradient(135deg,#e9d5ff,#a855f7)"
                      : "transparent",
                  color:
                    customRelation === r ||
                    (r === "직접 입력" &&
                      customRelation === "")
                      ? "white"
                      : textSub,
                  fontSize: 13,
                  fontFamily: "'Noto Sans KR',sans-serif",
                  cursor: "pointer",
                  transition: "all .2s",
                }}
              >
                {r}
              </button>
            ))}
          </div>

          <input
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: 14,
              border: "1.5px solid rgba(168,85,247,.3)",
              background: "rgba(245,243,255,.6)",
              fontSize: 14,
              fontFamily: "'Noto Sans KR',sans-serif",
              color: textMain,
              marginBottom: 16,
              display: "block",
            }}
            placeholder="관계를 직접 입력하세요 (예: 전 직장 동료)"
            value={customRelation}
            onChange={(e) => setCustomRelation(e.target.value)}
          />

          <input
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: 14,
              border: "1.5px solid rgba(168,85,247,.3)",
              background: "rgba(245,243,255,.6)",
              fontSize: 14,
              fontFamily: "'Noto Sans KR',sans-serif",
              color: textMain,
              marginBottom: 24,
              display: "block",
            }}
            placeholder="상대방 이름 (선택)"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />

          <button
            className="btn"
            style={{
              background:
                "linear-gradient(135deg,#e9d5ff,#a855f7)",
            }}
            onClick={() => setStep("upload")}
          >
            대화 업로드하러 가기 →
          </button>
        </div>
      )}

      {/* ════ UPLOAD ════ */}
      {step === "upload" && (
        <div
          className="card"
          style={{
            background: cardBg,
            backdropFilter: "blur(24px)",
            borderRadius: 34,
            padding: "32px 26px",
            maxWidth: 440,
            width: "90%",
            boxShadow: "0 24px 64px rgba(0,0,0,.1)",
            border: `1px solid ${cardBorder}`,
            maxHeight: "92vh",
            overflowY: "auto",
          }}
        >
          <button
            className="back"
            style={{ color: "#94a3b8" }}
            onClick={() =>
              setStep(
                relType === "custom" ? "setup" : "typeSelect"
              )
            }
          >
            ← 뒤로
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 13,
              marginBottom: 22,
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: "50%",
                background: isEx
                  ? "linear-gradient(135deg,#e5e7eb,#6b7280)"
                  : "linear-gradient(135deg,#e9d5ff,#a855f7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                flexShrink: 0,
              }}
            >
              {isEx ? "🖤" : "✨"}
            </div>
            <div>
              <h2
                style={{
                  fontFamily: "'Noto Sans KR',sans-serif",
                  fontSize: 18,
                  color: textMain,
                  marginBottom: 2,
                }}
              >
                {isEx
                  ? "전 연인 대화 업로드"
                  : `${
                      customRelation || "소중한 사람"
                    } 대화 업로드`}
              </h2>
              <p style={{ fontSize: 12, color: textSub }}>
                카카오톡 → 대화내용 내보내기 (.txt)
              </p>
            </div>
          </div>

          <FileZone
            label={
              isEx
                ? "📁 전체 대화 (최근 / 이별 전후)"
                : "📁 대화 기록"
            }
            fName={fileName}
            onRef={fileRef}
            onSample={() => {
              setChatData(SAMPLE_EX);
              setFileName("샘플_대화.txt");
            }}
            sampleLabel="샘플 대화로 체험하기"
            accent={isEx ? "#6b7280" : "#a855f7"}
            darkZone={false}
          />
          <input
            ref={fileRef}
            type="file"
            accept=".txt"
            style={{ display: "none" }}
            onChange={makeFileHandler(setChatData, setFileName)}
          />

          {isEx && (
            <div
              style={{
                background: "rgba(253,242,248,.8)",
                borderRadius: 18,
                padding: "16px 14px",
                border: "1.5px solid rgba(244,114,182,.25)",
                marginBottom: 18,
              }}
            >
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#9d174d",
                  marginBottom: 3,
                }}
              >
                🌸 연애 초반 대화 (선택)
              </p>
              <p
                style={{
                  fontSize: 12,
                  color: "#be185d",
                  marginBottom: 12,
                  lineHeight: 1.5,
                }}
              >
                설레던 초반 대화를 올리면 그때 그 모습으로 대화할 수
                있어요
              </p>
              <FileZone
                label=""
                fName={earlyFileName}
                onRef={earlyFileRef}
                onSample={() => {
                  setEarlyData(SAMPLE_EARLY);
                  setEarlyFileName("샘플_초반대화.txt");
                }}
                sampleLabel="🌸 초반 샘플로 체험하기"
                accent="#ec4899"
                darkZone={false}
              />
              <input
                ref={earlyFileRef}
                type="file"
                accept=".txt"
                style={{ display: "none" }}
                onChange={makeFileHandler(
                  setEarlyData,
                  setEarlyFileName
                )}
              />
            </div>
          )}

          {isEx && chatData && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <p
                style={{
                  fontSize: 13,
                  color: textSub,
                  textAlign: "center",
                  marginBottom: 4,
                }}
              >
                어떻게 시작할까요?
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                }}
              >
                {[
                  {
                    icon: "🖤",
                    label: "현재 대화",
                    sub: "지금 말투로",
                    action: () =>
                      startChat("ex_current", false),
                    accent: "#6b7280",
                    bg: "rgba(241,245,249,.9)",
                  },
                  {
                    icon: "🌸",
                    label: "초반 설렘",
                    sub: "그때 모습으로",
                    action: () =>
                      startChat("ex_early", false),
                    accent: "#ec4899",
                    bg: "rgba(253,242,248,.9)",
                  },
                  {
                    icon: "🔄",
                    label: "입장 바꾸기",
                    sub: "상대 시점 체험",
                    action: () =>
                      startChat("ex_current", true),
                    accent: "#8b5cf6",
                    bg: "rgba(245,243,255,.9)",
                  },
                  {
                    icon: "🔍",
                    label: "재회 컨설팅",
                    sub: "공략법 분석",
                    action: () => {
                      setStep("analysis");
                      loadAnalysis();
                    },
                    accent: "#6b7280",
                    bg: "rgba(241,245,249,.9)",
                  },
                ].map((opt) => (
                  <div
                    key={opt.label}
                    onClick={opt.action}
                    style={{
                      borderRadius: 16,
                      padding: "14px 10px",
                      textAlign: "center",
                      cursor: "pointer",
                      border: `1.5px solid ${opt.accent}33`,
                      background: opt.bg,
                      transition: "all .2s",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 20,
                        marginBottom: 5,
                      }}
                    >
                      {opt.icon}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: textMain,
                        marginBottom: 2,
                      }}
                    >
                      {opt.label}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: opt.accent,
                      }}
                    >
                      {opt.sub}
                    </div>
                  </div>
                ))}
              </div>
              <div
                onClick={() => setStep("msgWriter")}
                style={{
                  borderRadius: 16,
                  padding: "12px",
                  textAlign: "center",
                  cursor: "pointer",
                  border:
                    "1.5px solid rgba(107,114,128,.25)",
                  background: "rgba(241,245,249,.9)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 18 }}>✍️</span>
                <div>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: textMain,
                    }}
                  >
                    맞춤 메시지 작성
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: textSub,
                      marginLeft: 6,
                    }}
                  >
                    상황별 문자 생성
                  </span>
                </div>
              </div>
            </div>
          )}

          {!isEx && chatData && (
            <button
              className="btn"
              style={{
                background:
                  "linear-gradient(135deg,#e9d5ff,#a855f7)",
                marginTop: 4,
              }}
              onClick={() => startChat("custom", false)}
              disabled={processing}
            >
              {processing ? (
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Dots color="white" />
                  <span style={{ marginLeft: 4 }}>
                    말투 학습 중...
                  </span>
                </span>
              ) : (
                `${
                  customRelation || "소중한 사람"
                }와(과) 대화 시작 →`
              )}
            </button>
          )}
        </div>
      )}

      {/* ════ CHAT ════ */}
      {step === "chat" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100vh",
            width: "100%",
            maxWidth: 480,
            margin: "0 auto",
          }}
        >
          <ChatHeader />
          {isEx && (
            <ExTabBar
              active={
                chatMode === "ex_early"
                  ? "chat_early"
                  : isSwap
                  ? "chat_swap"
                  : "chat_current"
              }
            />
          )}
          {isSwap && <SwapBanner />}
          {isEarly && !isSwap && <EarlyBanner />}

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              background: isEarly
                ? "linear-gradient(180deg,#fff0f8,#fce7f3)"
                : isSwap
                ? "linear-gradient(180deg,#f5f3ff,#ede9fe)"
                : dark
                ? "#0f172a"
                : "transparent",
            }}
          >
            <div
              style={{
                textAlign: "center",
                fontSize: 11,
                color: isEarly
                  ? "#f9a8d4"
                  : isSwap
                  ? "#c4b5fd"
                  : dark
                  ? "#334155"
                  : "#c0a0a0",
                background: isEarly
                  ? "rgba(252,231,243,.7)"
                  : isSwap
                  ? "rgba(237,233,254,.7)"
                  : dark
                  ? "rgba(30,41,59,.6)"
                  : "rgba(255,255,255,.6)",
                borderRadius: 12,
                padding: "4px 14px",
                alignSelf: "center",
                marginBottom: 4,
              }}
            >
              오늘
            </div>

            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                msg={msg}
                iconEmoji={chatIcon}
              />
            ))}

            {chatLoading && (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background: grad,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    flexShrink: 0,
                  }}
                >
                  {chatIcon}
                </div>
                <div
                  style={{
                    ...aiBubbleStyle(),
                    padding: "13px 16px",
                  }}
                >
                  <Dots />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              background: isEarly
                ? "rgba(255,240,248,.97)"
                : isSwap
                ? "rgba(245,243,255,.97)"
                : dark
                ? "rgba(15,23,42,.98)"
                : "rgba(255,255,255,.95)",
              backdropFilter: "blur(20px)",
              borderTop: `1px solid ${cardBorder}`,
              flexShrink: 0,
            }}
          >
            <textarea
              style={{
                flex: 1,
                background: inputBg,
                border: `1.5px solid ${themeColor}33`,
                borderRadius: 22,
                padding: "10px 15px",
                fontSize: 15,
                fontFamily: "'Noto Sans KR',sans-serif",
                resize: "none",
                color: textMain,
                lineHeight: 1.5,
                maxHeight: 100,
              }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder="메시지 입력..."
              rows={1}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || chatLoading}
              style={{
                width: 42,
                height: 42,
                borderRadius: "50%",
                background: grad,
                border: "none",
                color: "white",
                fontSize: 17,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontWeight: "bold",
                opacity: input.trim() ? 1 : 0.35,
                boxShadow: `0 4px 14px ${themeColor}44`,
              }}
            >
              ↑
            </button>
          </div>
        </div>
      )}

      {/* ════ ANALYSIS ════ */}
      {step === "analysis" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100vh",
            width: "100%",
            maxWidth: 520,
            margin: "0 auto",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 18px",
              background: "rgba(15,23,42,.98)",
              backdropFilter: "blur(20px)",
              borderBottom: `1px solid ${cardBorder}`,
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setStep("upload")}
              style={{
                background: "none",
                border: "none",
                color: "#64748b",
                fontSize: 18,
                cursor: "pointer",
              }}
            >
              ←
            </button>
            <span
              style={{
                fontFamily: "'Noto Sans KR',sans-serif",
                fontSize: 16,
                fontWeight: 600,
                color: "#f1f5f9",
              }}
            >
              🔍 재회 컨설팅
            </span>
            <div style={{ width: 36 }} />
          </div>
          {isEx && <ExTabBar active="analysis" />}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "20px 18px",
              background: "#0f172a",
            }}
          >
            {analysisLoading ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "55%",
                  gap: 16,
                }}
              >
                <div
                  style={{
                    fontSize: 40,
                    animation: "shimmer 1.5s infinite",
                  }}
                >
                  🖤
                </div>
                <p style={{ color: "#64748b", fontSize: 15 }}>
                  대화를 분석하는 중...
                </p>
                <Dots color="#6b7280" />
              </div>
            ) : analysis ? (
              <div
                className="analysis-text"
                style={{
                  color: "#e2e8f0",
                  background: "rgba(30,41,59,.7)",
                  borderRadius: 20,
                  padding: "22px 18px",
                  border: "1px solid rgba(71,85,105,.3)",
                }}
              >
                {analysis}
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>
        </div>
      )}

      {/* ════ MSG WRITER ════ */}
      {step === "msgWriter" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100vh",
            width: "100%",
            maxWidth: 520,
            margin: "0 auto",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 18px",
              background: dark
                ? "rgba(15,23,42,.98)"
                : "rgba(255,255,255,.95)",
              backdropFilter: "blur(20px)",
              borderBottom: `1px solid ${cardBorder}`,
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setStep("upload")}
              style={{
                background: "none",
                border: "none",
                color: "#64748b",
                fontSize: 18,
                cursor: "pointer",
              }}
            >
              ←
            </button>
            <span
              style={{
                fontFamily: "'Noto Sans KR',sans-serif",
                fontSize: 16,
                fontWeight: 600,
                color: textMain,
              }}
            >
              ✍️ 맞춤 메시지 작성
            </span>
            <div style={{ width: 36 }} />
          </div>
          {isEx && <ExTabBar active="msgWriter" />}

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "18px 16px",
              background: dark ? "#0f172a" : "transparent",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                background: dark
                  ? "rgba(30,41,59,.7)"
                  : "rgba(255,255,255,.88)",
                borderRadius: 20,
                padding: "18px 16px",
                border: `1px solid ${cardBorder}`,
              }}
            >
              <p
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: textMain,
                  marginBottom: 10,
                }}
              >
                📝 현재 상황
              </p>
              <textarea
                style={{
                  width: "100%",
                  background: inputBg,
                  border: `1.5px solid ${themeColor}33`,
                  borderRadius: 14,
                  padding: "12px 14px",
                  fontSize: 14,
                  fontFamily: "'Noto Sans KR',sans-serif",
                  resize: "none",
                  color: textMain,
                  lineHeight: 1.6,
                  marginBottom: 14,
                }}
                value={msgSituation}
                onChange={(e) =>
                  setMsgSituation(e.target.value)
                }
                placeholder={
                  "예: 헤어진 지 3개월, 마지막 연락은 한 달 전이에요.\n공통 친구한테 제 얘기 물어봤다고 들었어요."
                }
                rows={4}
              />
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: textMain,
                  marginBottom: 8,
                }}
              >
                🎯 목표
              </p>
              <div
                style={{
                  display: "flex",
                  gap: 7,
                  flexWrap: "wrap",
                  marginBottom: 14,
                }}
              >
                {[
                  "재회",
                  "안부",
                  "추억 소환",
                  "사과",
                  "근황 공유",
                ].map((g) => (
                  <button
                    key={g}
                    onClick={() => setMsgGoal(g)}
                    style={{
                      padding: "7px 13px",
                      borderRadius: 20,
                      border: `1.5px solid ${
                        msgGoal === g
                          ? themeColor
                          : "rgba(200,170,180,.4)"
                      }`,
                      background:
                        msgGoal === g
                          ? grad
                          : "transparent",
                      color:
                        msgGoal === g
                          ? "white"
                          : textSub,
                      fontSize: 13,
                      fontFamily:
                        "'Noto Sans KR',sans-serif",
                      cursor: "pointer",
                      transition: "all .2s",
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <button
                className="btn"
                style={{
                  background: grad,
                  opacity: msgSituation.trim() ? 1 : 0.5,
                }}
                onClick={generateMessages}
                disabled={
                  !msgSituation.trim() || msgLoading
                }
              >
                {msgLoading ? (
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <Dots color="white" />
                    <span style={{ marginLeft: 4 }}>
                      생성 중...
                    </span>
                  </span>
                ) : (
                  "✨ 맞춤 메시지 생성"
                )}
              </button>
            </div>

            {generatedMsgs.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  animation: "fadeUp .4s ease",
                }}
              >
                <p
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: textMain,
                  }}
                >
                  💌 추천 메시지
                </p>
                {generatedMsgs.map((item, i) => (
                  <div
                    key={i}
                    style={{
                      background: dark
                        ? "rgba(30,41,59,.7)"
                        : "rgba(255,255,255,.88)",
                      borderRadius: 18,
                      padding: "15px 15px 12px",
                      border: `1px solid ${cardBorder}`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 10,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: themeColor,
                          background: `${themeColor}18`,
                          padding: "4px 10px",
                          borderRadius: 20,
                        }}
                      >
                        {item.tone}
                      </span>
                      <button
                        className="copy-btn"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            item.msg
                          );
                          setCopiedIdx(i);
                          setTimeout(
                            () => setCopiedIdx(null),
                            2000
                          );
                        }}
                        style={{
                          background:
                            copiedIdx === i
                              ? grad
                              : dark
                              ? "rgba(71,85,105,.3)"
                              : "rgba(200,170,180,.2)",
                          color:
                            copiedIdx === i
                              ? "white"
                              : textSub,
                          border: `1px solid ${
                            copiedIdx === i
                              ? "transparent"
                              : "rgba(200,170,180,.3)"
                          }`,
                        }}
                      >
                        {copiedIdx === i
                          ? "✓ 복사됨"
                          : "복사"}
                      </button>
                    </div>
                    <p
                      style={{
                        fontSize: 15,
                        color: textMain,
                        lineHeight: 1.65,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {item.msg}
                    </p>
                    <button
                      onClick={() =>
                        startSimulation(item.msg)
                      }
                      style={{
                        marginTop: 10,
                        width: "100%",
                        padding: "9px",
                        background: grad,
                        border: "none",
                        borderRadius: 12,
                        color: "white",
                        fontSize: 13,
                        fontFamily:
                          "'Noto Sans KR',sans-serif",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <span>🔮</span> 이 메시지 보내면
                      어떻게 반응할까?
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>
      )}

      {/* ════ SIMULATION ════ */}
      {step === "simulation" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100vh",
            width: "100%",
            maxWidth: 480,
            margin: "0 auto",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 18px",
              background: dark
                ? "rgba(15,23,42,.98)"
                : "rgba(255,255,255,.95)",
              backdropFilter: "blur(20px)",
              borderBottom: `1px solid ${cardBorder}`,
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setStep("msgWriter")}
              style={{
                background: "none",
                border: "none",
                color: textSub,
                fontSize: 18,
                cursor: "pointer",
              }}
            >
              ←
            </button>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: grad,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 17,
                }}
              >
                🖤
              </div>
              <div>
                <div
                  style={{
                    fontFamily: "'Noto Sans KR',sans-serif",
                    fontSize: 15,
                    fontWeight: 600,
                    color: textMain,
                  }}
                >
                  반응 시뮬레이션
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: themeColor,
                    marginTop: 1,
                  }}
                >
                  이 메시지를 받으면 어떻게 반응할까?
                </div>
              </div>
            </div>
            <div style={{ width: 36 }} />
          </div>
          {isEx && <ExTabBar active="msgWriter" />}

          <div
            style={{
              padding: "12px 16px",
              background: dark
                ? "rgba(20,30,50,.9)"
                : "rgba(248,240,255,.9)",
              borderBottom: `1px solid ${cardBorder}`,
              flexShrink: 0,
            }}
          >
            <p
              style={{
                fontSize: 11,
                color: themeColor,
                fontWeight: 600,
                marginBottom: 6,
              }}
            >
              🔮 시뮬레이션 중인 메시지
            </p>
            <div
              style={{
                background: grad,
                borderRadius: "14px 14px 4px 14px",
                padding: "10px 14px",
                display: "inline-block",
                maxWidth: "85%",
              }}
            >
              <p
                style={{
                  fontSize: 14,
                  color: "white",
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {simMsg}
              </p>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              background: dark ? "#0f172a" : "transparent",
            }}
          >
            {simLoading && simMessages.length === 0 ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "50%",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    fontSize: 36,
                    animation: "shimmer 1.5s infinite",
                  }}
                >
                  🔮
                </div>
                <p
                  style={{
                    color: textSub,
                    fontSize: 14,
                  }}
                >
                  반응을 예측하는 중...
                </p>
                <Dots color={themeColor} />
              </div>
            ) : (
              <>
                <div
                  style={{
                    textAlign: "center",
                    fontSize: 11,
                    color: dark ? "#334155" : "#c0a0a0",
                    background: dark
                      ? "rgba(30,41,59,.6)"
                      : "rgba(255,255,255,.6)",
                    borderRadius: 12,
                    padding: "3px 12px",
                    alignSelf: "center",
                    marginBottom: 4,
                  }}
                >
                  예측 시나리오
                </div>
                {simMessages.map((msg, i) => (
                  <MessageBubble
                    key={i}
                    msg={msg}
                    iconEmoji="🖤"
                  />
                ))}
                {simLoading && simMessages.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        background: grad,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 13,
                        flexShrink: 0,
                      }}
                    >
                      🖤
                    </div>
                    <div
                      style={{
                        ...aiBubbleStyle(),
                        padding: "13px 16px",
                      }}
                    >
                      <Dots />
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          {simMessages.length > 0 && !simLoading && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 14px",
                background: dark
                  ? "rgba(15,23,42,.98)"
                  : "rgba(255,255,255,.95)",
                backdropFilter: "blur(20px)",
                borderTop: `1px solid ${cardBorder}`,
                flexShrink: 0,
              }}
            >
              <textarea
                style={{
                  flex: 1,
                  background: inputBg,
                  border: `1.5px solid ${themeColor}33`,
                  borderRadius: 22,
                  padding: "10px 15px",
                  fontSize: 14,
                  fontFamily: "'Noto Sans KR',sans-serif",
                  resize: "none",
                  color: textMain,
                  lineHeight: 1.5,
                  maxHeight: 80,
                }}
                value={simInput}
                onChange={(e) =>
                  setSimInput(e.target.value)
                }
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey
                  ) {
                    e.preventDefault();
                    sendSimMessage();
                  }
                }}
                placeholder="계속 대화해보기..."
                rows={1}
              />
              <button
                onClick={sendSimMessage}
                disabled={
                  !simInput.trim() || simLoading
                }
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: grad,
                  border: "none",
                  color: "white",
                  fontSize: 16,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontWeight: "bold",
                  opacity: simInput.trim() ? 1 : 0.35,
                  boxShadow: `0 4px 14px ${themeColor}44`,
                }}
              >
                ↑
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
