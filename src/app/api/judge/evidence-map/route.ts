import { NextResponse } from "next/server";
import {
  EvidenceMapRequestSchema,
  MAX_CHARS_PER_PDF,
  MAX_REQUEST_JSON_BYTES,
  type EvidenceItem,
  type EvidenceMapResult,
  type NeutralCriterionEvidence,
  type PageContent,
  type RubricSpec,
  type TokenUsageMetrics,
} from "@/lib/schemas";
import { computeContentHash, computeRubricVersionHash } from "@/lib/canonical-hash";
import { runDeterministicPreflight } from "@/lib/verification/preflight-rules";
import { scanAdvisoryFlags } from "@/lib/verification/advisory-scanner";
import { verifyQuoteInPages } from "@/lib/verification/quote-verifier";
import { checkAtomicQuota, extractClientIp } from "@/lib/quota";
import { buildNeutralEvidencePrompt } from "@/lib/llm/prompts";
import { generateStructuredJson, resolveActiveProvider } from "@/lib/llm/provider";
import {
  getPresetEvidenceSeed,
  HACK_HUSTLY_PRESET_RUBRIC,
  matchPresetSampleByHash,
} from "@/lib/presets/hack-hustly-2026";

export const maxDuration = 60;

interface RawLlmEvidenceResponse {
  items?: Array<{
    criterionId?: string;
    quotes?: Array<{ pageNumber?: number; quote?: string }>;
  }>;
}

function buildVerifiedCriteriaMap(
  rubric: RubricSpec,
  pages: PageContent[],
  rawItems: Array<{
    criterionId?: string;
    quotes?: Array<{ pageNumber?: number; quote?: string }>;
  }>
): NeutralCriterionEvidence[] {
  const hasScannedPages = pages.some(
    (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
  );
  const byCriterion = new Map<
    string,
    Array<{ pageNumber?: number; quote?: string }>
  >();

  const validIds = new Set(rubric.criteria.map((c) => c.id));
  for (const item of rawItems) {
    if (!item?.criterionId || !validIds.has(item.criterionId)) continue;
    byCriterion.set(item.criterionId, Array.isArray(item.quotes) ? item.quotes : []);
  }

  return rubric.criteria.map((criterion) => {
    const rawQuotes = byCriterion.get(criterion.id) ?? [];
    const seen = new Set<string>();
    const verified: EvidenceItem[] = [];

    for (let i = 0; i < rawQuotes.length && verified.length < 3; i++) {
      const rq = rawQuotes[i];
      if (!rq || typeof rq.quote !== "string") continue;
      const claimedPage =
        typeof rq.pageNumber === "number" && Number.isInteger(rq.pageNumber)
          ? rq.pageNumber
          : 1;

      const check = verifyQuoteInPages(rq.quote, claimedPage, pages);
      if (check.verification === "UNVERIFIED" || !check.quote) {
        continue;
      }

      const dedupeKey = `${check.pageNumber}:${check.quote.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      verified.push({
        id: `${criterion.id}-ev-${verified.length + 1}`,
        criterionId: criterion.id,
        pageNumber: check.pageNumber,
        quote: check.quote,
        verification: check.verification,
        claimType: check.claimType,
        pageCorrected: check.pageCorrected || undefined,
        duplicatePages: check.duplicatePages || undefined,
        matchedPages: check.matchedPages.length > 1 ? check.matchedPages : undefined,
        judgeDecision: "PENDING",
        judgeConfirmedRelevant: false, // Always defaults false; ONLY human judge confirms
      });
    }

    const status =
      verified.length > 0
        ? "EVIDENCE_FOUND"
        : hasScannedPages
          ? "MANUAL_REVIEW_REQUIRED"
          : "NOT_FOUND";

    return {
      criterionId: criterion.id,
      status,
      evidences: verified,
    };
  });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  // Invariant #3: Exact serialized UTF-8 byte accounting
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

  const parsed = EvidenceMapRequestSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Dữ liệu đầu vào không hợp lệ.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const { submissionCode, rubric, pages, mode } = parsed.data;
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

  // Invariant #1: Server ALWAYS recomputes canonical SHA-256 hashes
  const [contentHash, rubricVersionHash, presetRubricHash] = await Promise.all([
    computeContentHash(pages),
    computeRubricVersionHash(rubric.criteria, rubric.rules),
    computeRubricVersionHash(
      HACK_HUSTLY_PRESET_RUBRIC.criteria,
      HACK_HUSTLY_PRESET_RUBRIC.rules
    ),
  ]);

  const preflight = runDeterministicPreflight(rubric.rules, pages);
  const advisoryFlags = scanAdvisoryFlags(pages);
  const hasScannedPages = pages.some(
    (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
  );

  // Invariant #5 & P0 Fix #1: Snapshot mode requires EXACT full SHA-256 match for both content & rubric!
  const matchedPresetCode = matchPresetSampleByHash(contentHash);
  const canUsePresetSnapshot =
    Boolean(matchedPresetCode) && rubricVersionHash === presetRubricHash;

  if (mode === "snapshot") {
    if (!canUsePresetSnapshot || !matchedPresetCode) {
      return NextResponse.json(
        {
          error: "SNAPSHOT_MISMATCH",
          message:
            "Chế độ Demo Snapshot yêu cầu khớp chính xác toàn bộ mã băm SHA-256 của 5 bài mẫu và Rubric gốc HACK@HUSTLY 2026. Mọi tài liệu mới hoặc đã sửa đổi phải chạy chế độ Live AI.",
        },
        { status: 400 }
      );
    }

    const seed = getPresetEvidenceSeed(matchedPresetCode);
    if (!seed) {
      return NextResponse.json(
        { error: "SNAPSHOT_NOT_FOUND", message: "Không tìm thấy snapshot mẫu tương ứng." },
        { status: 404 }
      );
    }

    const criteriaMap = buildVerifiedCriteriaMap(rubric, pages, seed);
    const result: EvidenceMapResult = {
      submissionCode,
      rubricVersionHash,
      contentHash,
      preflight,
      advisoryFlags,
      hasScannedPages,
      criteriaMap,
      usage: {
        provider: "demo-snapshot",
        modelName: "preset-snapshot",
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 14,
      },
    };
    return NextResponse.json(result);
  }

  // Live AI mode: if ALL pages are scanned (0 text), don't waste an AI call!
  const hasAnyTextPage = pages.some((p) => p.extractionStatus === "TEXT_OK");
  if (!hasAnyTextPage) {
    const active = resolveActiveProvider();
    const criteriaMap: NeutralCriterionEvidence[] = rubric.criteria.map((c) => ({
      criterionId: c.id,
      status: "MANUAL_REVIEW_REQUIRED",
      evidences: [],
    }));
    const result: EvidenceMapResult = {
      submissionCode,
      rubricVersionHash,
      contentHash,
      preflight,
      advisoryFlags,
      hasScannedPages: true,
      criteriaMap,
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

  // Invariant #2: Atomic shared quota check BEFORE live LLM call (fail-closed)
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
    const { systemInstruction, userPrompt } = buildNeutralEvidencePrompt(
      rubric,
      pages
    );
    const llmRes = await generateStructuredJson<RawLlmEvidenceResponse>({
      systemInstruction,
      userPrompt,
      temperature: 0.1,
    });

    const rawItems = Array.isArray(llmRes.data?.items) ? llmRes.data.items : [];
    const criteriaMap = buildVerifiedCriteriaMap(rubric, pages, rawItems);
    const usage: TokenUsageMetrics = llmRes.usage;

    const result: EvidenceMapResult = {
      submissionCode,
      rubricVersionHash,
      contentHash,
      preflight,
      advisoryFlags,
      hasScannedPages,
      criteriaMap,
      usage,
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
            ? "Chưa cấu hình GROQ_API_KEY (hoặc GEMINI_API_KEY) trong .env.local. Bạn có thể bật Demo Snapshot cho 5 bài mẫu hoặc điền API key."
            : `Lỗi gọi Live AI (${code}). Vui lòng thử lại hoặc dùng Demo Snapshot cho bộ bài mẫu.`,
        canUsePresetSnapshot,
      },
      { status }
    );
  }
}
