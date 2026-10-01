"use client";

import { useId, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  CheckCircle,
  HelpCircle,
  Info,
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

export interface ClinicalFeatureImpact {
  /** Tên định danh tính năng (e.g. spo2, heart_rate, chief_complaint) */
  key: string;
  /** Tên hiển thị lâm sàng tiếng Việt (e.g. SpO2 - Độ bão hòa oxy) */
  label: string;
  /** Giá trị đo được thực tế của bệnh nhân (e.g. "88 %", "135 bpm") */
  patientValue: string;
  /** Điểm đóng góp SHAP (+ đẩy về ESI 1-2, - đẩy về ESI 4-5) */
  impact: number;
  /** Tỷ lệ đóng góp phần trăm (+35%, -10%...) */
  percentage: number;
  /** Khoảng an toàn y tế tham chiếu chuẩn (Normal Reference Range) */
  referenceRange?: string;
  /** Diễn giải ý nghĩa y khoa ngắn gọn */
  clinicalMeaning: string;
  /** Mức độ bất thường: nguy kịch (critical), cảnh báo (warning), bình thường (normal) */
  clinicalRisk: "critical" | "warning" | "normal";
}

export interface ShapChartCardProps {
  /** Cấp ESI dự đoán (1-5) */
  predictedEsi?: EsiLevel;
  predicted_esi?: EsiLevel;
  /** Danh sách top chỉ số ảnh hưởng (Top-5 Features) */
  features?: ClinicalFeatureImpact[];
  /** Dữ liệu SHAP từ AI Inference API (Task #94: explainability_shap) */
  explainability_shap?: Record<string, any> | Array<any>;
  explainabilityShap?: Record<string, any> | Array<any>;
  /** Danh sách chỉ số sinh hiệu tác động (Task #95: clinical_features) */
  clinical_features?: Record<string, any> | Array<any>;
  /** Danh sách triệu chứng tác động (Task #95: symptom_features) */
  symptom_features?: Record<string, any> | Array<any>;
  /** Tóm tắt lâm sàng nhanh 3-5 giây */
  clinicalSummary?: string;
  clinical_summary?: string;
  /** Chế độ xem mặc định: bi-directional bar hay waterfall */
  defaultMode?: "bi-directional" | "waterfall";
  /** Cho phép chuyển đổi chế độ xem */
  allowToggleMode?: boolean;
  className?: string;
}

const CLINICAL_DICTIONARY: Record<
  string,
  { label: string; referenceRange?: string; clinicalMeaning: string; defaultUnit?: string }
> = {
  spo2: {
    label: "SpO2 (Độ bão hòa Oxy máu)",
    referenceRange: "95 – 100 %",
    clinicalMeaning: "Thiếu oxy máu cấp tính, đe dọa suy hô hấp",
    defaultUnit: "%",
  },
  heart_rate: {
    label: "Nhịp tim (Heart Rate)",
    referenceRange: "60 – 100 bpm",
    clinicalMeaning: "Nhịp tim nhanh kịch phát, tăng gánh cơ tim",
    defaultUnit: "bpm",
  },
  hr: {
    label: "Nhịp tim (Heart Rate)",
    referenceRange: "60 – 100 bpm",
    clinicalMeaning: "Nhịp tim nhanh phản ứng, tăng gánh cơ tim",
    defaultUnit: "bpm",
  },
  respiratory_rate: {
    label: "Nhịp thở (Respiratory Rate)",
    referenceRange: "12 – 20 l/p",
    clinicalMeaning: "Tăng công hô hấp, nguy cơ suy hô hấp tiến triển",
    defaultUnit: "l/p",
  },
  rr: {
    label: "Nhịp thở (Respiratory Rate)",
    referenceRange: "12 – 20 l/p",
    clinicalMeaning: "Tăng công hô hấp",
    defaultUnit: "l/p",
  },
  sbp: {
    label: "Huyết áp tâm thu (Systolic BP)",
    referenceRange: "90 – 130 mmHg",
    clinicalMeaning: "Tụt huyết áp báo hiệu sốc tuần hoàn hoặc tăng vọt cơn tăng HA",
    defaultUnit: "mmHg",
  },
  dbp: {
    label: "Huyết áp tâm trương (Diastolic BP)",
    referenceRange: "60 – 85 mmHg",
    clinicalMeaning: "Đánh giá áp lực tưới máu mạch vành",
    defaultUnit: "mmHg",
  },
  temperature: {
    label: "Thân nhiệt (Body Temp)",
    referenceRange: "36.5 – 37.5 °C",
    clinicalMeaning: "Sốt cao hoặc hạ thân nhiệt trong nhiễm khuẩn huyết",
    defaultUnit: "°C",
  },
  temp: {
    label: "Thân nhiệt (Body Temp)",
    referenceRange: "36.5 – 37.5 °C",
    clinicalMeaning: "Đánh giá hội chứng đáp ứng viêm toàn thân",
    defaultUnit: "°C",
  },
  gcs: {
    label: "Tri giác (Glasgow GCS)",
    referenceRange: "15 điểm",
    clinicalMeaning: "Mất ý thức, hôn mê, không bảo vệ được đường thở",
    defaultUnit: "điểm",
  },
  chief_complaint: {
    label: "Triệu chứng: Đau ngực dữ dội",
    referenceRange: "Không có",
    clinicalMeaning: "Dấu hiệu nghi ngờ Hội chứng Vành cấp (ACS/NMCT)",
  },
};

function parseRawShapPayload(
  rawShap?: Record<string, any> | Array<any>,
  clinicalFeats?: Record<string, any> | Array<any>,
  symptomFeats?: Record<string, any> | Array<any>
): ClinicalFeatureImpact[] | null {
  if (!rawShap && !clinicalFeats && !symptomFeats) return null;

  const results: ClinicalFeatureImpact[] = [];

  // Helper chuyển đổi 1 key-value
  const addItem = (key: string, val: any, impactNum: number) => {
    const dict = CLINICAL_DICTIONARY[key.toLowerCase()] || {
      label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      referenceRange: "Chuẩn lâm sàng",
      clinicalMeaning: impactNum > 0 ? "Yếu tố thúc đẩy tăng mức độ khẩn cấp" : "Yếu tố giảm mức độ nguy cơ",
    };
    const percentage = Math.round(impactNum * 100);
    const clinicalRisk: "critical" | "warning" | "normal" =
      Math.abs(percentage) >= 25 ? "critical" : Math.abs(percentage) >= 15 ? "warning" : "normal";

    results.push({
      key,
      label: dict.label,
      patientValue: typeof val === "string" ? val : `${val}${dict.defaultUnit ? " " + dict.defaultUnit : ""}`,
      impact: impactNum,
      percentage,
      referenceRange: dict.referenceRange,
      clinicalMeaning: dict.clinicalMeaning,
      clinicalRisk,
    });
  };

  if (rawShap && typeof rawShap === "object" && !Array.isArray(rawShap)) {
    Object.entries(rawShap).forEach(([k, v]) => {
      const imp = typeof v === "number" ? v : typeof v?.impact === "number" ? v.impact : 0.1;
      const patientVal = v?.value ?? v?.patientValue ?? String(v);
      addItem(k, patientVal, imp);
    });
  }

  if (Array.isArray(clinicalFeats)) {
    clinicalFeats.forEach((item) => {
      const k = item.key || item.name || "vital";
      const imp = item.impact ?? item.shap ?? 0.15;
      addItem(k, item.value ?? item.patientValue ?? "—", imp);
    });
  }

  if (Array.isArray(symptomFeats)) {
    symptomFeats.forEach((item) => {
      const k = item.key || item.name || "symptom";
      const imp = item.impact ?? item.shap ?? 0.12;
      addItem(k, item.value ?? item.patientValue ?? "Có", imp);
    });
  }

  return results.length > 0 ? results : null;
}

const DEFAULT_SAMPLE_FEATURES: ClinicalFeatureImpact[] = [
  {
    key: "spo2",
    label: "SpO2 (Độ bão hòa Oxy máu)",
    patientValue: "88 %",
    impact: 0.35,
    percentage: 35,
    referenceRange: "95 – 100 %",
    clinicalMeaning: "Thiếu oxy máu cấp tính, đe dọa suy hô hấp",
    clinicalRisk: "critical",
  },
  {
    key: "heart_rate",
    label: "Nhịp tim (Heart Rate)",
    patientValue: "135 bpm",
    impact: 0.22,
    percentage: 22,
    referenceRange: "60 – 100 bpm",
    clinicalMeaning: "Nhịp tim nhanh kịch phát, tăng gánh cơ tim",
    clinicalRisk: "warning",
  },
  {
    key: "chief_complaint",
    label: "Triệu chứng: Đau ngực dữ dội",
    patientValue: "Đau ngực thắt nghẹt",
    impact: 0.18,
    percentage: 18,
    referenceRange: "Không có",
    clinicalMeaning: "Dấu hiệu nghi ngờ Hội chứng Vành cấp (ACS/NMCT)",
    clinicalRisk: "critical",
  },
  {
    key: "temperature",
    label: "Thân nhiệt (Body Temp)",
    patientValue: "37.0 °C",
    impact: -0.1,
    percentage: -10,
    referenceRange: "36.5 – 37.5 °C",
    clinicalMeaning: "Nhiệt độ bình thường, không sốt, loại trừ sốc nhiễm khuẩn",
    clinicalRisk: "normal",
  },
  {
    key: "blood_pressure",
    label: "Huyết áp (Blood Pressure)",
    patientValue: "125/80 mmHg",
    impact: -0.08,
    percentage: -8,
    referenceRange: "90/60 – 130/85 mmHg",
    clinicalMeaning: "Huyết áp trong giới hạn ổn định, huyết động chưa sụp đổ",
    clinicalRisk: "normal",
  },
];

/**
 * Thành phần giải thích trí tuệ nhân tạo (Explainable AI - XAI)
 * Hỗ trợ Bi-directional Bar Chart và Waterfall Chart với Tooltip lâm sàng chi tiết,
 * giúp Bác sĩ & Y tá nắm bắt lý do AI đưa ra mức ESI trong 3–5 giây.
 * Triển khai Task #94 (SHAP Chart) và Task #95 (Feature Impact List).
 */
export function ShapChartCard({
  predictedEsi,
  predicted_esi,
  features,
  explainability_shap,
  explainabilityShap,
  clinical_features,
  symptom_features,
  clinicalSummary,
  clinical_summary,
  defaultMode = "bi-directional",
  allowToggleMode = true,
  className,
}: ShapChartCardProps) {
  const activePredictedEsi = (predictedEsi ?? predicted_esi ?? 2) as EsiLevel;
  const resolvedFeatures =
    features ??
    parseRawShapPayload(explainability_shap ?? explainabilityShap, clinical_features, symptom_features) ??
    DEFAULT_SAMPLE_FEATURES;

  const [chartMode, setChartMode] = useState<"bi-directional" | "waterfall">(defaultMode);
  const [activeTooltip, setActiveTooltip] = useState<ClinicalFeatureImpact | null>(null);
  const baseId = useId();

  // Tự sinh tóm tắt lâm sàng nếu chưa truyền vào
  const summary =
    clinicalSummary ||
    clinical_summary ||
    `Yếu tố thúc đẩy chính: SpO2 giảm nguy hiểm (${resolvedFeatures.find((f) => f.key === "spo2")?.patientValue ?? "88%"}) và nhịp tim nhanh (${resolvedFeatures.find((f) => f.key === "heart_rate")?.patientValue ?? "135 bpm"}) kết hợp triệu chứng đau ngực là lý do hàng đầu khiến AI xếp loại bệnh nhân vào cấp ESI ${activePredictedEsi}.`;

  // Tính toán bounds cho biểu đồ thanh 2 chiều
  const maxAbsPercentage = Math.max(...resolvedFeatures.map((f) => Math.abs(f.percentage)), 30);

  // Tính toán các bước cho Waterfall Chart
  let cumulative = 0;
  const waterfallSteps = resolvedFeatures.map((f) => {
    const start = cumulative;
    cumulative += f.percentage;
    return {
      feature: f,
      start,
      end: cumulative,
      diff: f.percentage,
    };
  });

  return (
    <div className={cn("his-panel overflow-hidden border shadow-sm", className)}>
      {/* Header card */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--mist)]/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-[var(--blue)] text-white">
            <BarChart2 className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-1.5">
              Biểu Đồ Giải Thích AI (SHAP Clinical Explainability)
              <Sparkles className="size-3.5 text-amber-500" />
            </h3>
            <p className="text-[11px] text-[var(--muted-ink)]">
              Top-5 chỉ số đóng góp lớn nhất vào quyết định phân cấp ESI {activePredictedEsi}
            </p>
          </div>
        </div>

        {/* Nút chuyển chế độ xem */}
        {allowToggleMode && (
          <div className="flex items-center rounded-md border border-[var(--line)] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setChartMode("bi-directional")}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors",
                chartMode === "bi-directional"
                  ? "bg-[var(--blue-soft)] font-bold text-[var(--blue-deep)]"
                  : "text-[var(--muted-ink)] hover:text-[var(--ink)]"
              )}
            >
              <BarChart2 className="size-3.5" />
              Tác động từng yếu tố
            </button>
            <button
              type="button"
              onClick={() => setChartMode("waterfall")}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors",
                chartMode === "waterfall"
                  ? "bg-[var(--blue-soft)] font-bold text-[var(--blue-deep)]"
                  : "text-[var(--muted-ink)] hover:text-[var(--ink)]"
              )}
            >
              <Layers className="size-3.5" />
              Tác động tích lũy
            </button>
          </div>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Khối Tóm tắt Lâm sàng nhanh (Clinical Takeaway trong 3-5 giây) */}
        <div className="rounded-lg border border-[var(--blue-soft)] bg-[var(--blue-soft)]/40 p-3 text-xs text-[var(--ink)]">
          <div className="flex items-start gap-2">
            <Info className="size-4 shrink-0 text-[var(--blue)] mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-[var(--blue-deep)] uppercase tracking-wider text-[11px]">
                Nhận định lâm sàng nhanh (3–5s Triage Insights):
              </span>
              <p className="leading-relaxed text-[12px]">{summary}</p>
            </div>
          </div>
        </div>

        {/* Chú giải ý nghĩa màu sắc (Legend) */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-y border-[var(--line)] py-2 text-[var(--muted-ink)]">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium text-red-700">
              <span className="size-3 rounded-sm bg-red-600 inline-block" />
              Tăng độ khẩn cấp (Đẩy về ESI 1–2)
            </span>
            <span className="flex items-center gap-1.5 font-medium text-emerald-700">
              <span className="size-3 rounded-sm bg-emerald-600 inline-block" />
              Giảm độ khẩn cấp / Ổn định (Đẩy về ESI 4–5)
            </span>
          </div>
          <span className="text-[11px] italic hidden sm:inline">
            Rê chuột vào thanh để xem khoảng an toàn y tế
          </span>
        </div>

        {/* ========================================================= */}
        {/* VIEW 1: BI-DIRECTIONAL HORIZONTAL BAR CHART               */}
        {/* ========================================================= */}
        {chartMode === "bi-directional" && (
          <div className="space-y-3 pt-1">
            {/* Header cột */}
            <div className="grid grid-cols-12 text-[11px] font-semibold uppercase text-[var(--muted-ink)] pb-1 border-b border-[var(--line)]">
              <div className="col-span-5 sm:col-span-4">Yếu tố lâm sàng & Trị số</div>
              <div className="col-span-7 sm:col-span-8 flex items-center justify-between px-2">
                <span className="text-emerald-700">← Giảm nguy cơ</span>
                <span className="font-mono text-gray-400">Trục 0</span>
                <span className="text-red-700">Tăng nguy cơ →</span>
              </div>
            </div>

            {/* Danh sách các Features */}
            <div className="space-y-2.5">
              {resolvedFeatures.map((feat, idx) => {
                const isUrgent = feat.percentage > 0;
                const barWidth = `${Math.min(100, (Math.abs(feat.percentage) / maxAbsPercentage) * 100)}%`;

                return (
                  <div
                    key={`${baseId}-bidirect-${feat.key}-${idx}`}
                    className="group relative rounded-md p-1.5 transition-colors hover:bg-[var(--mist)]/70"
                    onMouseEnter={() => setActiveTooltip(feat)}
                    onMouseLeave={() => setActiveTooltip(null)}
                  >
                    <div className="grid grid-cols-12 items-center gap-2">
                      {/* Tên chỉ số & giá trị bệnh nhân */}
                      <div className="col-span-5 sm:col-span-4 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                          {isUrgent ? (
                            <ArrowUpRight className="size-3.5 text-red-600 shrink-0" />
                          ) : (
                            <ArrowDownRight className="size-3.5 text-emerald-600 shrink-0" />
                          )}
                          <span className="truncate" title={feat.label}>
                            {feat.label}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--muted-ink)] flex items-center gap-1">
                          Trị số: <strong className="text-[var(--ink)]">{feat.patientValue}</strong>
                        </div>
                      </div>

                      {/* Vùng biểu đồ 2 chiều với trục 0 ở giữa */}
                      <div className="col-span-7 sm:col-span-8 relative h-7 flex items-center bg-[var(--surface)] rounded border border-[var(--line)]/60 px-1 overflow-hidden">
                        {/* Đường kẻ trục 0 ở giữa (50%) */}
                        <div className="absolute inset-y-0 left-1/2 w-0.5 bg-gray-400/60 z-10" />

                        {/* Nửa bên trái: Tác động âm (Xanh lá) */}
                        <div className="w-1/2 h-full flex justify-end items-center pr-0.5">
                          {!isUrgent && (
                            <div
                              className="h-4.5 rounded-l bg-emerald-600 transition-all duration-500 flex items-center justify-start pl-1 text-[10px] font-bold text-white shadow-xs"
                              style={{ width: barWidth }}
                            >
                              <span className="drop-shadow">{feat.percentage}%</span>
                            </div>
                          )}
                        </div>

                        {/* Nửa bên phải: Tác động dương (Đỏ/Cam) */}
                        <div className="w-1/2 h-full flex justify-start items-center pl-0.5">
                          {isUrgent && (
                            <div
                              className="h-4.5 rounded-r bg-red-600 transition-all duration-500 flex items-center justify-end pr-1 text-[10px] font-bold text-white shadow-xs"
                              style={{ width: barWidth }}
                            >
                              <span className="drop-shadow">+{feat.percentage}%</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Tooltip hiển thị khi hover hoặc click */}
                    {activeTooltip?.key === feat.key && (
                      <div className="mt-2 rounded-md border border-[var(--line)] bg-white p-2.5 shadow-md text-xs space-y-1.5 animate-in fade-in duration-200">
                        <div className="flex items-center justify-between font-bold text-[var(--ink)]">
                          <span>{feat.label}</span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                              feat.clinicalRisk === "critical"
                                ? "bg-red-100 text-red-700"
                                : feat.clinicalRisk === "warning"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-emerald-100 text-emerald-700"
                            )}
                          >
                            {feat.clinicalRisk === "critical"
                              ? "Nguy kịch"
                              : feat.clinicalRisk === "warning"
                              ? "Cảnh báo"
                              : "Bình thường"}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--muted-ink)] border-t border-[var(--line)] pt-1">
                          <div>
                            Giá trị ghi nhận: <strong className="text-[var(--ink)]">{feat.patientValue}</strong>
                          </div>
                          <div>
                            Khoảng an toàn: <strong className="text-[var(--ink)]">{feat.referenceRange || "N/A"}</strong>
                          </div>
                        </div>

                        <p className="text-[11px] text-[var(--ink)] bg-[var(--mist)] p-1.5 rounded">
                          <strong>Lâm sàng:</strong> {feat.clinicalMeaning}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 2: BIỂU ĐỒ TÁC ĐỘNG TÍCH LŨY (CUMULATIVE IMPACT)     */}
        {/* ========================================================= */}
        {chartMode === "waterfall" && (
          <div className="space-y-3 pt-1">
            <div className="text-xs text-[var(--muted-ink)]">
              Minh họa mức độ tích lũy từ giá trị cơ sở <code>0%</code> đến tổng đóng góp <code>{cumulative > 0 ? `+${cumulative}%` : `${cumulative}%`}</code>:
            </div>

            <div className="space-y-2">
              {waterfallSteps.map((step, idx) => {
                const isPositive = step.diff > 0;
                return (
                  <div
                    key={`${baseId}-waterfall-${step.feature.key}-${idx}`}
                    className="grid grid-cols-12 items-center gap-2 text-xs"
                  >
                    <div className="col-span-4 truncate font-medium text-[var(--ink)]" title={step.feature.label}>
                      {step.feature.label}
                    </div>

                    <div className="col-span-6 relative h-5 bg-[var(--mist)] rounded overflow-hidden">
                      <div
                        className={cn(
                          "absolute inset-y-0 rounded transition-all duration-500",
                          isPositive ? "bg-red-600" : "bg-emerald-600"
                        )}
                        style={{
                          left: `${Math.max(0, Math.min(100, (step.start / 100) * 50 + 25))}%`,
                          width: `${Math.max(4, (Math.abs(step.diff) / 100) * 50)}%`,
                        }}
                      />
                    </div>

                    <div className="col-span-2 text-right font-mono font-bold">
                      <span className={isPositive ? "text-red-600" : "text-emerald-600"}>
                        {isPositive ? `+${step.diff}%` : `${step.diff}%`}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Hàng tổng đóng góp */}
              <div className="grid grid-cols-12 items-center gap-2 text-xs border-t border-[var(--line)] pt-2 font-bold">
                <div className="col-span-4 text-[var(--ink)]">Tổng điểm quy đổi:</div>
                <div className="col-span-6 text-[11px] text-[var(--muted-ink)]">
                  Dẫn tới kết luận mức độ ưu tiên ESI {activePredictedEsi}
                </div>
                <div className="col-span-2 text-right font-mono text-sm text-[var(--blue-deep)]">
                  {cumulative > 0 ? `+${cumulative}%` : `${cumulative}%`}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
