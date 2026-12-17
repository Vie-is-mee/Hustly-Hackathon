import { NextResponse } from "next/server";
import {
  MAX_CHARS_PER_PDF,
  MAX_REQUEST_JSON_BYTES,
  StudentSparringRequestSchema,
  type PageContent,
  type RubricSpec,
  type StudentCriterionGap,
  type StudentSparringResult,
} from "@/lib/schemas";
import { computeContentHash, computeRubricVersionHash } from "@/lib/canonical-hash";
import { runDeterministicPreflight } from "@/lib/verification/preflight-rules";
import { verifyQuoteInPages } from "@/lib/verification/quote-verifier";
import { checkAtomicQuota, extractClientIp } from "@/lib/quota";
import { buildStudentSparringPrompt } from "@/lib/llm/prompts";
import { generateStructuredJson, resolveActiveProvider } from "@/lib/llm/provider";
import {
  buildPresetStudentSparringSeed,
  HACK_HUSTLY_PRESET_RUBRIC,
  matchPresetSampleByHash,
} from "@/lib/presets/hack-hustly-2026";

export const maxDuration = 60;

interface RawLlmSparringResponse {
  criterionGaps?: Array<{
    criterionId?: string;
    quotes?: Array<{ pageNumber?: number; quote?: string }>;
    missingElements?: string[];
    selfCheckPrompt?: string;
  }>;
  mockJudgeQuestions?: Array<{
    criterionId?: string;
    question?: string;
    whyJudgeAsks?: string;
  }>;
}

function verifyStudentGaps(
  rubric: RubricSpec,
  pages: PageContent[],
  rawGaps: RawLlmSparringResponse["criterionGaps"]
): StudentCriterionGap[] {
  const map = new Map<string, NonNullable<RawLlmSparringResponse["criterionGaps"]>[number]>();
  for (const g of rawGaps ?? []) {
    if (g?.criterionId) map.set(g.criterionId, g);
  }

  return rubric.criteria.map((criterion) => {
    const raw = map.get(criterion.id);
    const verifiedQuotes: StudentCriterionGap["verifiedQuotes"] = [];

    for (const rq of raw?.quotes ?? []) {
      if (!rq || typeof rq.quote !== "string") continue;
      const check = verifyQuoteInPages(rq.quote, rq.pageNumber ?? 1, pages);
      if (check.verification === "EXACT" || check.verification === "AMBIGUOUS") {
        verifiedQuotes.push({
          pageNumber: check.pageNumber,
          quote: check.quote,
          verification: check.verification,
          claimType: check.claimType,
        });
      }
    }

    return {
      criterionId: criterion.id,
      verifiedQuotes,
      missingElements: (raw?.missingElements ?? [])
        .filter((m) => typeof m === "string" && m.trim())
        .slice(0, 3),
      selfCheckPrompt:
        raw?.selfCheckPrompt?.trim() ||
        `Đối chiếu lại bản nháp với chuẩn Mức 5 của "${criterion.name}": ${criterion.anchor5}`,
    };
  });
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

  const parsed = StudentSparringRequestSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Dữ liệu đầu vào không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const { rubric, pages, mode } = parsed.data;
  const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
  if (totalChars > MAX_CHARS_PER_PDF) {
    return NextResponse.json(
      {
        error: "CHARS_LIMIT_EXCEEDED",
        message: `Tổng số ký tự (${totalChars.toLocaleString("vi-VN")}) vượt giới hạn ${MAX_CHARS_PER_PDF.toLocaleString("vi-VN")} ký tự.`,
      },
      { status: 400 }
    );
  }

  const [contentHash, rubricVersionHash, presetRubricHash] = await Promise.all([
    computeContentHash(pages),
    computeRubricVersionHash(rubric.criteria, rubric.rules),
    computeRubricVersionHash(
      HACK_HUSTLY_PRESET_RUBRIC.criteria,
      HACK_HUSTLY_PRESET_RUBRIC.rules
    ),
  ]);

  const preflight = runDeterministicPreflight(rubric.rules, pages);
  const hasScannedPages = pages.some(
    (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
  );

  // Invariant #5 & P0 Fix #1: Strict SHA-256 Snapshot Pinning
  const matchedPresetCode = matchPresetSampleByHash(contentHash);
  const canUsePresetSnapshot =
    Boolean(matchedPresetCode) && rubricVersionHash === presetRubricHash;

  if (mode === "snapshot") {
    if (!canUsePresetSnapshot || !matchedPresetCode) {
      return NextResponse.json(
        {
          error: "SNAPSHOT_MISMATCH",
          message:
            "Chế độ Demo Snapshot yêu cầu khớp chính xác toàn bộ mã băm SHA-256 của 5 bài mẫu và Rubric gốc HACK@HUSTLY 2026.",
        },
        { status: 400 }
      );
    }

    const seed = buildPresetStudentSparringSeed(matchedPresetCode);
    if (!seed) {
      return NextResponse.json(
        { error: "SNAPSHOT_NOT_FOUND", message: "Không tìm thấy snapshot mẫu." },
        { status: 404 }
      );
    }

    const result: StudentSparringResult = {
      rubricVersionHash,
      contentHash,
      preflight,
      hasScannedPages,
      criterionGaps: verifyStudentGaps(rubric, pages, seed.criterionGaps),
      mockJudgeQuestions: seed.mockJudgeQuestions,
      usage: {
        provider: "demo-snapshot",
        modelName: "preset-snapshot",
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 12,
      },
    };
    return NextResponse.json(result);
  }

  const hasAnyTextPage = pages.some((p) => p.extractionStatus === "TEXT_OK");
  if (!hasAnyTextPage) {
    const active = resolveActiveProvider();
    const result: StudentSparringResult = {
      rubricVersionHash,
      contentHash,
      preflight,
      hasScannedPages: true,
      criterionGaps: rubric.criteria.map((c) => ({
        criterionId: c.id,
        verifiedQuotes: [],
        missingElements: [
          "Tài liệu là ảnh scan / không đọc được lớp chữ — vui lòng xuất lại text-based PDF từ Google Docs/Word/Canva.",
        ],
        selfCheckPrompt: `Xuất PDF dạng văn bản để hệ thống đối chiếu tiêu chí "${c.name}".`,
      })),
      mockJudgeQuestions: [],
      usage: {
        provider: active?.provider ?? "demo-snapshot",
        modelName: "skipped-scanned-only",
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 1,
      },
    };
    return NextResponse.json(result);
  }

  const clientIp = extractClientIp(req.headers);
  const quota = await checkAtomicQuota(clientIp);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: quota.reason,
        message: quota.message,
        canUsePresetSnapshot,
      },
      { status: quota.status }
    );
  }

  try {
    const { systemInstruction, userPrompt } = buildStudentSparringPrompt(
      rubric,
      pages
    );
    const llmRes = await generateStructuredJson<RawLlmSparringResponse>({
      systemInstruction,
      userPrompt,
      temperature: 0.2,
    });

    const validIds = new Set(rubric.criteria.map((c) => c.id));
    const mockJudgeQuestions = (llmRes.data?.mockJudgeQuestions ?? [])
      .filter((q) => q && typeof q.question === "string" && q.question.trim())
      .slice(0, 3)
      .map((q) => ({
        criterionId:
          q.criterionId && validIds.has(q.criterionId)
            ? q.criterionId
            : rubric.criteria[0].id,
        question: q.question!.trim(),
        whyJudgeAsks:
          q.whyJudgeAsks?.trim() || "Kiểm tra chiều sâu lập luận và bằng chứng thực tế.",
      }));

    const result: StudentSparringResult = {
      rubricVersionHash,
      contentHash,
      preflight,
      hasScannedPages,
      criterionGaps: verifyStudentGaps(rubric, pages, llmRes.data?.criterionGaps),
      mockJudgeQuestions,
      usage: llmRes.usage,
    };
    return NextResponse.json(result);
  } catch (err) {
    const code = err instanceof Error ? err.message : "LLM_ERROR";
    const status = code === "LLM_API_KEY_NOT_CONFIGURED" ? 503 : 502;
    return NextResponse.json(
      {
        error: code,
        message:
          code === "LLM_API_KEY_NOT_CONFIGURED"
            ? "Chưa cấu hình GROQ_API_KEY (hoặc GEMINI_API_KEY). Bạn có thể chuyển sang Demo Snapshot với 5 bài mẫu HACK@HUSTLY."
            : `Lỗi gọi Live AI khi phản biện bản nháp (${code}). Vui lòng thử lại.`,
        canUsePresetSnapshot,
      },
      { status }
    );
  }
}
