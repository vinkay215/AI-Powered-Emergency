"use client";

import "./shap-explanation.css";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import type { XaiExplanation } from "@/services/api";

// ---------------------------------------------------------------------------
// Human-readable label mapping for feature names
// ---------------------------------------------------------------------------
const FEATURE_LABELS: Record<string, string> = {
  heart_rate_bpm: "Nhịp tim (HR)",
  spo2_percent: "SpO₂",
  systolic_bp_mmhg: "HA tâm thu (SBP)",
  diastolic_bp_mmhg: "HA tâm trương (DBP)",
  respiratory_rate_bpm: "Nhịp thở (RR)",
  temperature_c: "Nhiệt độ",
  age: "Tuổi",
  biological_sex: "Giới tính",
  chief_complaint: "Lý do khám",
};

function getFeatureLabel(name: string): string {
  // Handle symptom_* features
  if (name.startsWith("symptom_")) {
    const sym = name.replace("symptom_", "").replace(/_/g, " ");
    return `Triệu chứng: ${sym}`;
  }
  return FEATURE_LABELS[name] || name;
}

// ---------------------------------------------------------------------------
// ESI level labels
// ---------------------------------------------------------------------------
const ESI_LABELS: Record<number, string> = {
  1: "ESI-1 (Hồi sức)",
  2: "ESI-2 (Cấp cứu)",
  3: "ESI-3 (Khẩn cấp)",
  4: "ESI-4 (Ít khẩn cấp)",
  5: "ESI-5 (Không khẩn cấp)",
};

// ---------------------------------------------------------------------------
// Safe number coercion — Backend may send Decimal as string ("0.35") or number
// ---------------------------------------------------------------------------
function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Waterfall data preparation
// ---------------------------------------------------------------------------
type WaterfallBar = {
  name: string;
  /** Invisible base that positions the visible bar */
  base: number;
  /** Visible portion (always positive for rendering) */
  value: number;
  /** Raw SHAP value (can be negative) */
  rawShap: number;
  /** Cumulative value at the END of this bar */
  cumulative: number;
  /** true for the first "Base" bar and the last "Predicted" bar */
  isSentinel: boolean;
};

function buildWaterfallData(
  explanation: XaiExplanation,
  predictedEsi: number
): WaterfallBar[] {
  const factors = [...explanation.top_contributing_factors]
    .sort((a, b) => Math.abs(toNum(b.shap_value)) - Math.abs(toNum(a.shap_value)));

  const baseValue = toNum(explanation.base_value);
  const bars: WaterfallBar[] = [];
  let cumulative = baseValue;

  // 1. Base value sentinel
  bars.push({
    name: "Giá trị cơ sở",
    base: 0,
    value: baseValue,
    rawShap: 0,
    cumulative,
    isSentinel: true,
  });

  // 2. Each SHAP contribution
  for (const factor of factors) {
    const shap = toNum(factor.shap_value);
    if (shap === 0) continue; // skip zero-impact features for cleaner chart
    const prevCumulative = cumulative;
    cumulative += shap;

    bars.push({
      name: getFeatureLabel(factor.feature_name),
      base: shap >= 0 ? prevCumulative : cumulative,
      value: Math.abs(shap),
      rawShap: shap,
      cumulative,
      isSentinel: false,
    });
  }

  // 3. Predicted ESI sentinel
  bars.push({
    name: `ESI dự đoán: ${predictedEsi}`,
    base: 0,
    value: predictedEsi,
    rawShap: 0,
    cumulative: predictedEsi,
    isSentinel: true,
  });

  return bars;
}

// ---------------------------------------------------------------------------
// Custom tooltip
// ---------------------------------------------------------------------------
function ShapTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: WaterfallBar }>;
}) {
  if (!active || !payload?.length) return null;

  const data = payload[0]?.payload;
  if (!data) return null;

  if (data.isSentinel) {
    return (
      <div className="shap-tooltip">
        <p className="shap-tooltip__title">{data.name}</p>
        <p className="shap-tooltip__value">
          Giá trị: <strong>{data.value.toFixed(2)}</strong>
        </p>
      </div>
    );
  }

  const direction = data.rawShap > 0 ? "↑ Nghiêm trọng hơn" : "↓ Ít nghiêm trọng hơn";

  return (
    <div className="shap-tooltip">
      <p className="shap-tooltip__title">{data.name}</p>
      <p className="shap-tooltip__shap">
        SHAP: <strong>{data.rawShap > 0 ? "+" : ""}{data.rawShap.toFixed(3)}</strong>
      </p>
      <p className="shap-tooltip__dir">{direction}</p>
      <p className="shap-tooltip__cum">
        Tích lũy: {data.cumulative.toFixed(2)}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------
const COLOR_INCREASE = "#ef4444"; // red — increases severity (lower ESI)
const COLOR_DECREASE = "#3b82f6"; // blue — decreases severity (higher ESI)
const COLOR_SENTINEL = "#6366f1"; // indigo — base & predicted

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export type ShapExplanationProps = {
  xaiExplanation: XaiExplanation;
  predictedEsi: number;
  confidence: number;
};

export function ShapExplanation({
  xaiExplanation,
  predictedEsi,
  confidence,
}: ShapExplanationProps) {
  const waterfallData = useMemo(
    () => buildWaterfallData(xaiExplanation, predictedEsi),
    [xaiExplanation, predictedEsi]
  );

  const factors = useMemo(
    () =>
      [...xaiExplanation.top_contributing_factors]
        .sort((a, b) => Math.abs(toNum(b.shap_value)) - Math.abs(toNum(a.shap_value))),
    [xaiExplanation.top_contributing_factors]
  );

  // Dynamic max for bar width normalization (BUG #4 fix)
  const maxAbsShap = useMemo(() => {
    if (factors.length === 0) return 1;
    return Math.max(...factors.map((f) => Math.abs(toNum(f.shap_value))), 0.01);
  }, [factors]);

  // Compute chart domain: ensure all bars are visible with some padding
  const allValues = waterfallData.flatMap((d) => [d.base, d.base + d.value]);
  const domainMin = Math.floor(Math.min(...allValues) - 0.5);
  const domainMax = Math.ceil(Math.max(...allValues) + 0.5);

  const chartHeight = Math.max(280, waterfallData.length * 36 + 60);
  const baseValue = toNum(xaiExplanation.base_value);

  // Empty state guard (BUG #5 fix)
  if (factors.length === 0) {
    return (
      <div className="shap-explanation">
        <div className="shap-explanation__header">
          <div className="shap-explanation__header-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M12 20V10" /><path d="M18 20V4" /><path d="M6 20v-4" />
            </svg>
          </div>
          <div>
            <h4 className="shap-explanation__title">Giải thích AI (SHAP Analysis)</h4>
            <p className="shap-explanation__subtitle">
              Không có dữ liệu SHAP cho lần dự đoán này.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="shap-explanation">
      {/* ── Header ── */}
      <div className="shap-explanation__header">
        <div className="shap-explanation__header-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            <path d="M12 20V10" /><path d="M18 20V4" /><path d="M6 20v-4" />
          </svg>
        </div>
        <div>
          <h4 className="shap-explanation__title">Giải thích AI (SHAP Analysis)</h4>
          <p className="shap-explanation__subtitle">
            Các yếu tố ảnh hưởng đến dự đoán {ESI_LABELS[predictedEsi] || `ESI-${predictedEsi}`}
            {" "}• Độ tin cậy {(confidence * 100).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="shap-explanation__legend">
        <span className="shap-explanation__legend-item">
          <span className="shap-explanation__legend-swatch shap-explanation__legend-swatch--increase" />
          Tăng mức nghiêm trọng (ESI thấp hơn)
        </span>
        <span className="shap-explanation__legend-item">
          <span className="shap-explanation__legend-swatch shap-explanation__legend-swatch--decrease" />
          Giảm mức nghiêm trọng (ESI cao hơn)
        </span>
        <span className="shap-explanation__legend-item">
          <span className="shap-explanation__legend-swatch shap-explanation__legend-swatch--sentinel" />
          Giá trị cơ sở / Kết quả
        </span>
      </div>

      {/* ── Waterfall Chart ── */}
      <div className="shap-explanation__chart">
        <ResponsiveContainer width="100%" height={chartHeight}>
          <BarChart
            data={waterfallData}
            layout="vertical"
            margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
            barCategoryGap="20%"
          >
            <XAxis
              type="number"
              domain={[domainMin, domainMax]}
              tick={{ fontSize: 12, fill: "var(--muted-ink, #6b7280)" }}
              axisLine={{ stroke: "var(--line, #e5e7eb)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fontSize: 12, fill: "var(--ink, #111827)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<ShapTooltip />}
              cursor={{ fill: "var(--line, #e5e7eb)", opacity: 0.3 }}
            />
            <ReferenceLine
              x={baseValue}
              stroke="var(--muted-ink, #9ca3af)"
              strokeDasharray="3 3"
              label={{
                value: `Base: ${baseValue}`,
                position: "top",
                fontSize: 11,
                fill: "var(--muted-ink, #9ca3af)",
              }}
            />

            {/* Invisible base bar */}
            <Bar dataKey="base" stackId="waterfall" fill="transparent" isAnimationActive={false} />

            {/* Visible value bar */}
            <Bar dataKey="value" stackId="waterfall" radius={[4, 4, 4, 4]} isAnimationActive animationDuration={600}>
              {waterfallData.map((entry, index) => {
                let fill: string;
                if (entry.isSentinel) {
                  fill = COLOR_SENTINEL;
                } else {
                  fill = entry.rawShap > 0 ? COLOR_INCREASE : COLOR_DECREASE;
                }
                return <Cell key={index} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Top Contributing Factors Table ── */}
      <div className="shap-explanation__factors">
        <h5 className="shap-explanation__factors-title">
          Top yếu tố ảnh hưởng
        </h5>
        <div className="shap-explanation__factors-list">
          {factors.map((f, i) => {
            const shapNum = toNum(f.shap_value);
            const isPositive = shapNum > 0;
            // Dynamic normalization instead of hardcoded /0.5 (BUG #4 fix)
            const barWidth = Math.min((Math.abs(shapNum) / maxAbsShap) * 100, 100);
            // Format feature value: coerce Decimal strings to readable numbers
            const displayValue = typeof f.feature_value === "number"
              ? f.feature_value.toString()
              : f.feature_value;

            return (
              <div key={i} className="shap-factor">
                <div className="shap-factor__rank">#{i + 1}</div>
                <div className="shap-factor__info">
                  <div className="shap-factor__name">
                    {getFeatureLabel(f.feature_name)}
                  </div>
                  <div className="shap-factor__value">
                    Giá trị: <strong>{displayValue}</strong>
                  </div>
                </div>
                <div className="shap-factor__bar-container">
                  <div
                    className={`shap-factor__bar ${isPositive ? "shap-factor__bar--increase" : "shap-factor__bar--decrease"}`}
                    style={{ width: `${barWidth}%` }}
                  />
                  <span className={`shap-factor__shap-value ${isPositive ? "shap-factor__shap-value--increase" : "shap-factor__shap-value--decrease"}`}>
                    {isPositive ? "+" : ""}{shapNum.toFixed(3)}
                  </span>
                </div>
                <div className="shap-factor__direction">
                  {isPositive ? (
                    <span className="shap-factor__badge shap-factor__badge--increase">
                      ↑ Nghiêm trọng
                    </span>
                  ) : (
                    <span className="shap-factor__badge shap-factor__badge--decrease">
                      ↓ Ít nghiêm trọng
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Footer info ── */}
      <div className="shap-explanation__footer">
        <p>
          Giá trị SHAP dương ({'>'} 0) → đẩy ESI về mức <strong>nghiêm trọng hơn</strong> (số thấp hơn).
          Giá trị SHAP âm ({'<'} 0) → đẩy ESI về mức <strong>ít nghiêm trọng hơn</strong> (số cao hơn).
        </p>
        <p>
          Giá trị cơ sở (base): {baseValue} → Sau khi áp dụng tất cả SHAP → ESI dự đoán: {predictedEsi}
        </p>
      </div>
    </div>
  );
}
