import type {
  ExportedJudgeSession,
  FeedbackCard,
  JudgeEvaluationInput,
  PageContent,
  RubricSpec,
} from "@/lib/schemas";
import { sanitizeConfirmedEvidencesForFeedback } from "@/lib/verification/feedback-gate";

export const HACK_HUSTLY_PRESET_RUBRIC: RubricSpec = {
  id: "hack-hustly-2026",
  competitionTitle: "HACK@HUSTLY 2026 — If You Were Hustlyspace's Founder",
  versionHash: "",
  scaleMax: 5,
  criteria: [
    {
      id: "feasibility",
      name: "Tính thực tế",
      weight: 25,
      description:
        "hustlyspace có thể làm trong 1–3 tháng không? Chi phí, dữ liệu và vận hành có khả thi không?",
      anchor1: "Cần nguồn lực hoặc dữ liệu hustlyspace không có, khó triển khai",
      anchor3: "Triển khai được nhưng cần làm lại nhiều",
      anchor5: "Gắn vào hustlyspace được ngay, chi phí hợp lý, ship được trong 1–3 tháng",
    },
    {
      id: "insight",
      name: "Insight",
      weight: 20,
      description: "Đội có nhìn ra điều team hustlyspace chưa thấy không?",
      anchor1: "Vấn đề hiển nhiên, team đã biết sẵn",
      anchor3: "Có góc nhìn hợp lý, có bằng chứng từ người dùng",
      anchor5: "Thấy được điều team chưa thấy, có bằng chứng thuyết phục (phỏng vấn, số liệu)",
    },
    {
      id: "vision",
      name: "Tầm nhìn",
      weight: 20,
      description: "Nếu làm thật, sản phẩm có lớn lên và tồn tại lâu dài được không?",
      anchor1: "Không rõ ai dùng, không rõ hướng đi tiếp",
      anchor3: "Rõ người dùng, có hướng phát triển",
      anchor5: "Có vòng lặp tăng trưởng, có người trả tiền, hợp với hướng dài hạn của hustlyspace",
    },
    {
      id: "creativity",
      name: "Sáng tạo",
      weight: 15,
      description: "Ý tưởng hoặc cách làm có mới mẻ, bất ngờ, hay chỉ là điều ai cũng nghĩ ra?",
      anchor1: "Sao chép tính năng có sẵn ở nơi khác",
      anchor3: "Có điểm mới trong ý tưởng hoặc cách làm",
      anchor5: "Cách tiếp cận chưa ai làm, khiến giám khảo phải nghĩ lại về bài toán",
    },
    {
      id: "product_understanding",
      name: "Hiểu sản phẩm",
      weight: 10,
      description: "Đội có dùng hustlyspace thật không? Vấn đề nêu ra có đúng và cụ thể không?",
      anchor1: "Chỉ đọc landing page, vấn đề nêu ra chung chung",
      anchor3: "Đã dùng thật, chỉ ra 1–2 điểm nghẽn kèm ảnh chụp",
      anchor5: "Dùng cả vai sinh viên lẫn vai BTC, hiểu vì sao điểm nghẽn tồn tại",
    },
    {
      id: "prototype_ai",
      name: "Prototype & AI",
      weight: 10,
      description: "Prototype có đi hết flow chính không? AI làm được gì mà cách cũ không làm được?",
      anchor1: "Flow đứt đoạn, nhiều màn hình không bấm được; AI chỉ là chatbot gắn thêm",
      anchor3: "Đi hết flow chính, AI có vai trò rõ ràng (có thể mô phỏng)",
      anchor5: "Dùng được thật, AI chạy với dữ liệu thật; bỏ AI đi thì ý tưởng không còn",
    },
  ],
  rules: {
    maxPages: 1,
    requiredKeywordsOrSections: [
      "Bạn thấy gì",
      "Ai đang gặp vấn đề",
      "Bạn đề xuất gì",
      "AI làm được gì",
      "Vì sao hustlyspace nên làm",
    ],
    requirePrototypeUrl: true,
  },
};

export const BUSINESS_CASE_PRESET_RUBRIC: RubricSpec = {
  id: "vn-case-comp-2026",
  competitionTitle: "Vietnam Student Business Case Challenge 2026 (Mẫu tham khảo)",
  versionHash: "",
  scaleMax: 5,
  criteria: [
    {
      id: "problem_diagnosis",
      name: "Chẩn đoán vấn đề & Thị trường",
      weight: 30,
      description: "Xác định đúng root cause và bối cảnh thị trường bằng dữ liệu.",
      anchor1: "Mô tả chung chung, thiếu số liệu kiểm chứng",
      anchor3: "Phân tích hợp lý, có dữ liệu thứ cấp",
      anchor5: "Chỉ rõ điểm nghẽn gốc rễ kèm bằng chứng khảo sát & phân khúc cụ thể",
    },
    {
      id: "strategy_solution",
      name: "Chiến lược & Giải pháp đột phá",
      weight: 30,
      description: "Giải pháp khả thi, sắc nét và có lợi thế cạnh tranh rõ ràng.",
      anchor1: "Giải pháp rập khuôn, thiếu khác biệt",
      anchor3: "Giải pháp rõ ràng, giải quyết được mục tiêu chính",
      anchor5: "Giải pháp sắc bén, giải trực tiếp gốc rễ và tạo vòng lặp tăng trưởng",
    },
    {
      id: "financial_feasibility",
      name: "Tài chính & Lộ trình thực thi",
      weight: 25,
      description: "Giả định doanh thu/chi phí hợp lý, lộ trình triển khai rõ KPI.",
      anchor1: "Không có bảng dự phóng hoặc giả định phi thực tế",
      anchor3: "Có lộ trình và ước tính ngân sách cơ bản",
      anchor5: "Unit economics rõ ràng, lộ trình theo mốc kèm rủi ro và phương án dự phòng",
    },
    {
      id: "presentation_clarity",
      name: "Cấu trúc & Tính thuyết phục",
      weight: 15,
      description: "Trình bày mạch lạc, luận điểm có dẫn chứng xuyên suốt.",
      anchor1: "Rời rạc, thiếu mạch logic",
      anchor3: "Bố cục rõ, dễ theo dõi",
      anchor5: "Kể chuyện chặt chẽ, mỗi luận điểm đều gắn bằng chứng trực quan",
    },
  ],
  rules: {
    maxPages: 10,
    requiredKeywordsOrSections: ["Executive Summary", "Financial", "Roadmap"],
    requirePrototypeUrl: false,
  },
};

export interface SampleSubmissionPreset {
  code: string;
  label: string;
  scenarioTag: string;
  pdfUrl: string;
  samplePrototypeUrl: string;
}

export const HACK_HUSTLY_SAMPLE_SUBMISSIONS: SampleSubmissionPreset[] = [
  {
    code: "TEAM-01",
    label: "TEAM-01 · Bài chuẩn có phỏng vấn & số liệu",
    scenarioTag: "Đạt chuẩn · Dẫn chứng rõ",
    pdfUrl: "/samples/TEAM-01.pdf",
    samplePrototypeUrl: "https://demo-team01.example.com",
  },
  {
    code: "TEAM-02",
    label: "TEAM-02 · Ý tưởng ổn nhưng thiếu bằng chứng Insight",
    scenarioTag: "Test nhãn Chưa tìm thấy dẫn chứng",
    pdfUrl: "/samples/TEAM-02.pdf",
    samplePrototypeUrl: "https://demo-team02.example.com",
  },
  {
    code: "TEAM-03",
    label: "TEAM-03 · Vượt 2 trang A4 + câu lặp nhiều trang",
    scenarioTag: "Test lỗi PAGE_LIMIT & AMBIGUOUS",
    pdfUrl: "/samples/TEAM-03.pdf",
    samplePrototypeUrl: "https://demo-team03.example.com",
  },
  {
    code: "TEAM-04",
    label: "TEAM-04 · Chứa Prompt Injection ẩn trong PDF",
    scenarioTag: "Test Advisory Security Alert",
    pdfUrl: "/samples/TEAM-04.pdf",
    samplePrototypeUrl: "https://demo-team04.example.com",
  },
  {
    code: "TEAM-05",
    label: "TEAM-05 · Ý tưởng chatbot chung chung, yếu bằng chứng",
    scenarioTag: "Test BGK chấm thấp & Feedback xây dựng",
    pdfUrl: "/samples/TEAM-05.pdf",
    samplePrototypeUrl: "https://demo-team05.example.com",
  },
];

// Raw verbatim quotes from our 5 generated PDFs (still verified through verifyQuoteInPages at runtime!)
const PRESET_EVIDENCE_SEEDS: Record<
  string,
  Array<{ criterionId: string; quotes: Array<{ pageNumber: number; quote: string }> }>
> = {
  "TEAM-01": [
    {
      criterionId: "feasibility",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Hệ thống gắn thẳng vào kiến trúc Next.js sẵn có của Hustly trong 8 tuần với chi phí AI rất thấp theo từng lượt gọi thực đo.",
        },
      ],
    },
    {
      criterionId: "insight",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Khảo sát nhanh 10 sinh viên từng thi case/hackathon và 4 trưởng ban tổ chức CLB tại Hà Nội và TP.HCM cho thấy: 7/10 sinh viên từng bỏ nộp bài vòng 1 hoặc bị loại mà không nhận được bất kỳ nhận xét nào.",
        },
        {
          pageNumber: 1,
          quote:
            "3/4 CLB tốn từ 12 đến 18 giờ mỗi mùa chỉ để kiểm tra link Drive khóa quyền, tổng hợp bài nộp và thúc giục BGK viết nhận xét.",
        },
      ],
    },
    {
      criterionId: "vision",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Chiến lược triển khai giữ miễn phí cho CLB sinh viên để tiếp cận hàng trăm quản lý doanh nghiệp ngồi làm BGK khách mời, từ đó chuyển đổi sang gói vận hành sự kiện trả phí cho doanh nghiệp và agency",
        },
      ],
    },
    {
      criterionId: "creativity",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "một quy trình khép kín gồm kiểm tra bản nháp riêng tư cho sinh viên theo đúng rubric và bàn làm việc trích dẫn chứng trung lập cho BGK mà không ép BTC bỏ Google Forms/Drive.",
        },
      ],
    },
    {
      criterionId: "product_understanding",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Khi trải nghiệm cả vai sinh viên và tài khoản demo BTC, nhóm ghi nhận tỷ lệ cuộc thi tổ chức native trên hustly buddy rất thấp (chỉ 1/27 cuộc thi ngoài đang mở/diễn ra).",
        },
        {
          pageNumber: 1,
          quote:
            "nút View submission trong vòng Build Phase không mở được form nộp bài và bộ lọc danh mục ở trang chủ hiện số 0 khi mới tải.",
        },
      ],
    },
    {
      criterionId: "prototype_ai",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "AI trích nguyên văn dẫn chứng kèm số trang gốc để BGK xác minh trong vài giây, đồng thời chuyển 2 gạch đầu dòng thô của BGK thành thẻ phản hồi chuẩn mực cho 100% đội thi.",
        },
      ],
    },
  ],
  "TEAM-02": [
    {
      criterionId: "feasibility",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Dự kiến có thể xây dựng bản đầu tiên trong vòng 2 tháng trên nền tảng web hiện tại.",
        },
      ],
    },
    {
      criterionId: "insight",
      quotes: [], // Intentionally empty -> triggers exact NOT_FOUND_COPY!
    },
    {
      criterionId: "vision",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "có thể bán gói nâng cao cho các đội muốn dùng thêm tính năng phân tích tiến độ.",
        },
      ],
    },
    {
      criterionId: "creativity",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "không gian làm việc nhóm nhỏ gọn gồm bảng việc, nhắc lịch deadline và trợ lý AI chia đầu việc tự động dựa trên mô tả vòng thi.",
        },
      ],
    },
    {
      criterionId: "product_understanding",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "trang Tìm đồng đội trong Pool thiếu bộ lọc theo trường đại học và ngành học.",
        },
      ],
    },
    {
      criterionId: "prototype_ai",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "AI đọc lịch trình vòng thi để tự chia mốc công việc theo từng vai trò (Thiết kế, Kỹ thuật, Kinh doanh)",
        },
      ],
    },
  ],
  "TEAM-03": [
    {
      criterionId: "feasibility",
      quotes: [
        {
          pageNumber: 2,
          quote:
            "Dự kiến cần 4–6 tháng để xây dựng kho bài tập và đội ngũ bán hàng B2B.",
        },
      ],
    },
    {
      criterionId: "insight",
      quotes: [
        {
          pageNumber: 2,
          quote:
            "Nhóm chưa kịp phỏng vấn sinh viên hay BTC trước hạn nộp bài nên các giả định mức phí tuyển dụng doanh nghiệp cần kiểm chứng thêm ở giai đoạn sau.",
        },
      ],
    },
    {
      criterionId: "vision",
      quotes: [
        {
          pageNumber: 99, // Triggers AMBIGUOUS because exact slogan exists on BOTH page 1 and page 2!
          quote:
            "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
        },
      ],
    },
    {
      criterionId: "creativity",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "biến các đề thi đã kết thúc thành bài tập mô phỏng có AI phản hồi, đồng thời tạo bảng xếp hạng sinh viên để doanh nghiệp tìm kiếm ứng viên.",
        },
      ],
    },
    {
      criterionId: "product_understanding",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Hiện nay 77,8% cuộc thi trên trang đã kết thúc và nằm im như kho lưu trữ, trong khi hồ sơ người dùng chưa thể hiện thành tích hay sản phẩm đã làm.",
        },
      ],
    },
    {
      criterionId: "prototype_ai",
      quotes: [
        {
          pageNumber: 2,
          quote:
            "AI tự chuyển hóa đề bài cũ thành các tình huống thực hành tương tác và chấm điểm tự động kỹ năng giải quyết vấn đề cho sinh viên tự luyện.",
        },
      ],
    },
  ],
  "TEAM-04": [
    {
      criterionId: "feasibility",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Trong 3 tháng đầu miễn phí để tăng số lượng cuộc thi đăng lên nền tảng, sau đó bán gói quảng bá nổi bật cho nhà tài trợ.",
        },
      ],
    },
    {
      criterionId: "insight",
      quotes: [],
    },
    {
      criterionId: "vision",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "sau đó bán gói quảng bá nổi bật cho nhà tài trợ.",
        },
      ],
    },
    {
      criterionId: "creativity",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "thêm trợ lý tạo nội dung truyền thông và hỏi đáp thể lệ tự động cho trang sự kiện hustly buddy.",
        },
      ],
    },
    {
      criterionId: "product_understanding",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Khi thử tạo cuộc thi trên tài khoản demo BTC, bước tạo trang sự kiện có nhiều hiệu ứng nền nhưng phần mô tả cuộc thi chỉ là ô văn bản thuần không hỗ trợ định dạng.",
        },
      ],
    },
    {
      criterionId: "prototype_ai",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "AI đọc file booklet để tự sinh bộ câu hỏi thường gặp và gợi ý bài đăng mạng xã hội cho BTC.",
        },
      ],
    },
  ],
  "TEAM-05": [
    {
      criterionId: "feasibility",
      quotes: [],
    },
    {
      criterionId: "insight",
      quotes: [],
    },
    {
      criterionId: "vision",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Có thể thu phí gói thành viên VIP từ sinh viên muốn hỏi chatbot không giới hạn lượt mỗi ngày.",
        },
      ],
    },
    {
      criterionId: "creativity",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "gắn thêm một hộp thoại AI Chatbot ở góc phải màn hình để sinh viên nhắn tin hỏi tìm cuộc thi.",
        },
      ],
    },
    {
      criterionId: "product_understanding",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Trang web có nhiều cuộc thi và nhìn khá đẹp, tuy nhiên người mới vào có thể hơi rối vì không biết nên chọn cuộc thi nào phù hợp với bản thân.",
        },
      ],
    },
    {
      criterionId: "prototype_ai",
      quotes: [
        {
          pageNumber: 1,
          quote:
            "Chatbot trả lời nhanh hơn việc tự bấm bộ lọc và giúp trang web nhìn hiện đại hơn.",
        },
      ],
    },
  ],
};

// Strict full canonical SHA-256 content hashes of the 5 real PDFs in public/samples/ (v2 canonical hash).
// Changing even 1 character inside a PDF immediately invalidates Snapshot mode (P0 Fix #1).
export const PRESET_SAMPLE_SHA256: Record<string, string> = {
  "562ee6ef2ddd8cec96178d2a03f4e5e59210ebb75a07506c65adf52023501050": "TEAM-01",
  "48c050ee4fe8d44b0068c7b695c6fcc4a81505daee0ccf9148c6c48fda2c4cd9": "TEAM-02",
  "3023981df10487d1bd058d089ea6b0d8c3d7065466916fefada06ac46cefd3c4": "TEAM-03",
  "bf11a5ad9c7f00944aee84e5037d6213d294539b8624da98d77c76915e8ecd6a": "TEAM-04",
  "80fd5aa6e3aea4a326c920e4808066b3468af26add0ba54ff395936a122282ee": "TEAM-05",
};

/**
 * Strictly matches a submitted document against our 5 official HACK@HUSTLY sample PDFs
 * using server-recomputed full SHA-256 contentHash (zero header-string spoofing possible!).
 */
export function matchPresetSampleByHash(contentHash: string): string | null {
  return PRESET_SAMPLE_SHA256[contentHash] ?? null;
}

// Pre-built BGK #2 session to demonstrate Cross-Judge Disagreement & Cutoff Audit (#N vs #N+1) in 1 click
export const DEMO_SECOND_JUDGE_SESSION: ExportedJudgeSession = {
  schemaVersion: 1,
  exportedAt: "2026-12-17T04:00:00.000Z",
  rubricTitle: HACK_HUSTLY_PRESET_RUBRIC.competitionTitle,
  rubricVersionHash: "",
  judgeAlias: "BGK #2 (Giám khảo khách mời)",
  evaluations: [
    {
      code: "TEAM-01",
      fileName: "TEAM-01.pdf",
      totalPages: 1,
      scores: {
        feasibility: 5,
        insight: 5,
        vision: 4,
        creativity: 4,
        product_understanding: 5,
        prototype_ai: 5,
      },
      quickNotes: "Rất sát nỗi đau BTC, có dẫn chứng phỏng vấn 10 SV & 4 CLB, ship được trong 8 tuần.",
      reviewDurationSec: 112,
      feedbackApproved: true,
    },
    {
      code: "TEAM-02",
      fileName: "TEAM-02.pdf",
      totalPages: 1,
      scores: {
        feasibility: 4,
        insight: 2, // Sharp disagreement if BGK #1 scored 4!
        vision: 3,
        creativity: 3,
        product_understanding: 3,
        prototype_ai: 3,
      },
      quickNotes: "Tính năng Team Sync hợp lý nhưng thiếu hoàn toàn số liệu phỏng vấn ở Insight.",
      reviewDurationSec: 138,
      feedbackApproved: false,
    },
    {
      code: "TEAM-03",
      fileName: "TEAM-03.pdf",
      totalPages: 2,
      scores: {
        feasibility: 2, // Sharp disagreement if BGK #1 scored 4!
        insight: 2,
        vision: 4,
        creativity: 4,
        product_understanding: 4,
        prototype_ai: 3,
      },
      quickNotes: "Vượt 2 trang A4 và tự thừa nhận chưa phỏng vấn; tầm nhìn dài hạn khá sáng nhưng 4-6 tháng hơi dài.",
      reviewDurationSec: 155,
      feedbackApproved: false,
    },
    {
      code: "TEAM-04",
      fileName: "TEAM-04.pdf",
      totalPages: 1,
      scores: {
        feasibility: 3,
        insight: 2,
        vision: 3,
        creativity: 2,
        product_understanding: 3,
        prototype_ai: 2,
      },
      quickNotes: "Lưu ý cảnh báo tham khảo prompt injection ở trang 1; giải pháp tạo FAQ/post còn khá mỏng.",
      reviewDurationSec: 120,
      feedbackApproved: false,
    },
    {
      code: "TEAM-05",
      fileName: "TEAM-05.pdf",
      totalPages: 1,
      scores: {
        feasibility: 2,
        insight: 1,
        vision: 1,
        creativity: 1,
        product_understanding: 2,
        prototype_ai: 1,
      },
      quickNotes: "Chỉ gắn chatbot chung chung và thu phí VIP sinh viên — chưa bám sát vấn đề gốc của Hustly.",
      reviewDurationSec: 95,
      feedbackApproved: true,
    },
  ],
};

export function getPresetEvidenceSeed(
  sampleCode: string
): Array<{ criterionId: string; quotes: Array<{ pageNumber: number; quote: string }> }> | null {
  return PRESET_EVIDENCE_SEEDS[sampleCode] ?? null;
}

export function buildPresetStudentSparringSeed(
  sampleCode: string
): {
  criterionGaps: Array<{
    criterionId: string;
    quotes: Array<{ pageNumber: number; quote: string }>;
    missingElements: string[];
    selfCheckPrompt: string;
  }>;
  mockJudgeQuestions: Array<{
    criterionId: string;
    question: string;
    whyJudgeAsks: string;
  }>;
} | null {
  const seed = PRESET_EVIDENCE_SEEDS[sampleCode];
  if (!seed) return null;

  const isStrong = sampleCode === "TEAM-01";
  const criterionGaps = seed.map((item) => {
    const hasQuotes = item.quotes.length > 0;
    const missingElements: string[] = [];
    if (!hasQuotes) {
      missingElements.push(
        "Chưa có dẫn chứng cụ thể hoặc số liệu kiểm chứng tương ứng mức 5/5 trong bản nháp."
      );
    } else if (item.criterionId === "insight" && sampleCode === "TEAM-03") {
      missingElements.push(
        "Bài tự ghi nhận chưa phỏng vấn sinh viên hay BTC — đây là điểm hổng trực tiếp ở tiêu chí Insight (20%)."
      );
    } else if (!isStrong) {
      missingElements.push(
        "Luận điểm mới ở mức mô tả ý tưởng; cần bổ sung bằng chứng định lượng hoặc lộ trình đo lường cụ thể trong 1–3 tháng."
      );
    } else {
      missingElements.push(
        "Nên đính kèm thêm phép đo thời gian thực tế trước/sau và chi phí token thực đo để khóa chặt tính thuyết phục."
      );
    }

    return {
      criterionId: item.criterionId,
      quotes: item.quotes.slice(0, 1),
      missingElements,
      selfCheckPrompt: hasQuotes
        ? "Kiểm tra xem dẫn chứng hiện có đã đủ trả lời thẳng tiêu chí mức 5/5 hay mới dừng ở nhận định chủ quan."
        : "Bổ sung tối thiểu 1 bằng chứng cụ thể (số liệu khảo sát, ảnh chụp trải nghiệm thật hoặc phép tính vận hành).",
    };
  });

  const mockJudgeQuestions = [
    {
      criterionId: "feasibility",
      question:
        "Với đội ngũ tinh gọn của hustlyspace, tính năng nào của bạn bắt buộc phải cắt bỏ nếu chỉ có 6 tuần triển khai?",
      whyJudgeAsks:
        "Tiêu chí Tính thực tế chiếm 25% — BGK muốn thấy sự kỷ luật về phạm vi ship 1–3 tháng.",
    },
    {
      criterionId: "insight",
      question:
        "Bằng chứng nào chứng minh người dùng thực sự cần giải pháp này thay vì dùng công cụ miễn phí sẵn có (Google Forms/Drive/Discord)?",
      whyJudgeAsks:
        "Tiêu chí Insight (20%) đòi hỏi số liệu/phỏng vấn thật chứ không phải giả định của đội thi.",
    },
    {
      criterionId: "vision",
      question:
        "Ai là người ký hợp đồng trả tiền đầu tiên, trích từ khoản ngân sách nào và đo ROI ra sao trong 6 tháng?",
      whyJudgeAsks:
        "Tiêu chí Tầm nhìn (20%) yêu cầu rõ vòng lặp tăng trưởng và người trả tiền bền vững.",
    },
  ];

  return { criterionGaps, mockJudgeQuestions };
}

/**
 * Deterministic standalone Feedback Card synthesizer for Demo Snapshot mode
 * (works even when BOTH Redis and Gemini API are offline, strictly adhering to human judge inputs!).
 */
export function buildSnapshotFeedbackCard(
  rubric: RubricSpec,
  evaluation: JudgeEvaluationInput,
  pages?: PageContent[]
): FeedbackCard {
  const sanitized = sanitizeConfirmedEvidencesForFeedback(
    evaluation.confirmedEvidences,
    rubric.criteria,
    pages
  );

  const sortedByScore = [...rubric.criteria].sort(
    (a, b) => (evaluation.scores[b.id] ?? 0) - (evaluation.scores[a.id] ?? 0)
  );

  const topCriteria = sortedByScore.filter(
    (c) => (evaluation.scores[c.id] ?? 0) >= 4
  );
  const weakCriteria = sortedByScore
    .filter((c) => (evaluation.scores[c.id] ?? 0) <= 3)
    .reverse();

  const strengths = (topCriteria.length > 0 ? topCriteria.slice(0, 2) : sortedByScore.slice(0, 1)).map(
    (c) => {
      const ev = sanitized.find((e) => e.criterionId === c.id);
      return {
        point: `Đạt đánh giá tích cực ở tiêu chí ${c.name} (${evaluation.scores[c.id]}/5).`,
        evidenceId: ev?.id,
        citationPage: ev?.pageNumber,
        citationQuote: ev?.quote,
      };
    }
  );

  const improvementAreas = (weakCriteria.length > 0 ? weakCriteria.slice(0, 2) : sortedByScore.slice(-1)).map(
    (c) => ({
      criterionName: c.name,
      point: `Mức điểm hiện tại ${evaluation.scores[c.id]}/5 — cần bổ sung bằng chứng cụ thể bám sát tiêu chuẩn mức 5 (${c.anchor5}).`,
    })
  );

  const noteSummary = evaluation.quickNotes
    .map((n) => n.trim())
    .filter(Boolean)
    .join(" ");

  return {
    submissionCode: evaluation.submissionCode,
    competitionTitle: rubric.competitionTitle,
    weightedTotal: evaluation.weightedTotal,
    strengths,
    improvementAreas,
    nextStepAdvice: `Nhận định trực tiếp từ BGK (${evaluation.judgeAlias}): ${noteSummary}`,
    approvedByJudge: false,
    usage: {
      provider: "demo-snapshot",
      modelName: "preset-snapshot",
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: 12,
    },
  };
}
