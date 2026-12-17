import { NextResponse } from "next/server";
import {
  FeedbackRequestSchema,
  MAX_REQUEST_JSON_BYTES,
  type FeedbackCard,
} from "@/lib/schemas";
import {
  computeWeightedTotal,
  sanitizeConfirmedEvidencesForFeedback,
  validateFeedbackGate,
} from "@/lib/verification/feedback-gate";
import { normalizeForMatch } from "@/lib/verification/quote-verifier";
import { checkAtomicQuota, extractClientIp } from "@/lib/quota";
import { buildFeedbackSynthesisPrompt } from "@/lib/llm/prompts";
import { generateStructuredJson } from "@/lib/llm/provider";
import { buildSnapshotFeedbackCard } from "@/lib/presets/hack-hustly-2026";

export const maxDuration = 60;

interface RawLlmFeedbackResponse {
  strengths?: Array<{
    point?: string;
    citationPage?: number;
    citationQuote?: string;
  }>;
  improvementAreas?: Array<{
    criterionName?: string;
    point?: string;
  }>;
  nextStepAdvice?: string;
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const byteSize = new TextEncoder().encode(rawBody).length;
  if (byteSize > MAX_REQUEST_JSON_BYTES) {
    return NextResponse.json(
      {
        error: "PAYLOAD_TOO_LARGE",
        message: `Payload (${byteSize.toLocaleString("vi-VN")} bytes) vượt giới hạn ${MAX_REQUEST_JSON_BYTES.toLocaleString("vi-VN")} bytes.`,
      },
      { status: 413 }
    );
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "Dữ liệu JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = FeedbackRequestSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Dữ liệu đầu vào không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const { rubric, evaluation, pages, mode } = parsed.data;

  // Hard Gate: Judge MUST score every criterion + enter at least 1 note
  const gate = validateFeedbackGate(
    rubric.criteria,
    evaluation.scores,
    evaluation.quickNotes
  );
  if (!gate.ok) {
    return NextResponse.json(
      { error: "FEEDBACK_GATE_BLOCKED", message: gate.error },
      { status: 400 }
    );
  }

  // Server always recomputes weighted total & re-validates confirmed evidences (Invariant #6)
  const recomputedTotal = computeWeightedTotal(rubric.criteria, evaluation.scores);
  const sanitizedEvidences = sanitizeConfirmedEvidencesForFeedback(
    evaluation.confirmedEvidences,
    rubric.criteria,
    pages
  );

  const normalizedEval = {
    ...evaluation,
    weightedTotal: recomputedTotal,
    quickNotes: evaluation.quickNotes.map((n) => n.trim()).filter(Boolean),
    confirmedEvidences: sanitizedEvidences,
  };

  // Invariant #5: Snapshot feedback works completely standalone without Redis or Gemini
  if (mode === "snapshot") {
    const card = buildSnapshotFeedbackCard(rubric, normalizedEval, pages);
    return NextResponse.json(card);
  }

  // Invariant #2: Atomic shared quota check BEFORE live LLM call
  const clientIp = extractClientIp(req.headers);
  const quota = await checkAtomicQuota(clientIp);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: quota.reason, message: quota.message, canUseSnapshotFeedback: true },
      { status: quota.status }
    );
  }

  try {
    const { systemInstruction, userPrompt } = buildFeedbackSynthesisPrompt(
      rubric,
      normalizedEval,
      sanitizedEvidences
    );
    const llmRes = await generateStructuredJson<RawLlmFeedbackResponse>({
      systemInstruction,
      userPrompt,
      temperature: 0.25,
    });

    // Strict server lock: verify citationQuote, FORCE citationPage & evidenceId from verified record!
    const allowedByNormQuote = new Map(
      sanitizedEvidences.map((e) => [normalizeForMatch(e.quote), e])
    );
    const strengths = (llmRes.data?.strengths ?? [])
      .filter((s) => s && typeof s.point === "string" && s.point.trim())
      .slice(0, 4)
      .map((s) => {
        const matched =
          typeof s.citationQuote === "string"
            ? allowedByNormQuote.get(normalizeForMatch(s.citationQuote))
            : undefined;
        return {
          point: s.point!.trim(),
          evidenceId: matched?.id,
          citationPage: matched?.pageNumber,
          citationQuote: matched?.quote,
        };
      });

    const improvementAreas = (llmRes.data?.improvementAreas ?? [])
      .filter((a) => a && typeof a.point === "string" && a.point.trim())
      .slice(0, 4)
      .map((a) => ({
        criterionName: (a.criterionName || "Tổng thể").trim(),
        point: a.point!.trim(),
      }));

    const card: FeedbackCard = {
      submissionCode: normalizedEval.submissionCode,
      competitionTitle: rubric.competitionTitle,
      weightedTotal: recomputedTotal,
      strengths:
        strengths.length > 0
          ? strengths
          : [{ point: "Đã hoàn thành hồ sơ dự thi theo cấu trúc yêu cầu." }],
      improvementAreas:
        improvementAreas.length > 0
          ? improvementAreas
          : [
              {
                criterionName: "Tổng thể",
                point: normalizedEval.quickNotes[0],
              },
            ],
      nextStepAdvice:
        llmRes.data?.nextStepAdvice?.trim() ||
        normalizedEval.quickNotes.join(" "),
      approvedByJudge: false, // Server NEVER pre-approves!
      usage: llmRes.usage,
    };

    return NextResponse.json(card);
  } catch (err) {
    const code = err instanceof Error ? err.message : "LLM_ERROR";
    const status = code === "LLM_API_KEY_NOT_CONFIGURED" ? 503 : 502;
    return NextResponse.json(
      {
        error: code,
        message:
          code === "LLM_API_KEY_NOT_CONFIGURED"
            ? "Chưa cấu hình GROQ_API_KEY (hoặc GEMINI_API_KEY). Bạn có thể tạo Feedback ở chế độ Demo Snapshot."
            : `Lỗi gọi Live AI khi tổng hợp Feedback Card (${code}). Vui lòng thử lại hoặc dùng chế độ Snapshot.`,
        canUseSnapshotFeedback: true,
      },
      { status }
    );
  }
}
