import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

export type ShapFeature = { feature: string; impact: number };

type WaterfallRow = {
  label: string;
  /** Giá trị SHAP tích lũy trước feature này. */
  start: number;
  /** Giá trị SHAP tích lũy sau feature này. */
  end: number;
  impact: number;
  kind: "base" | "feature" | "total";
};

function buildRows(features: ShapFeature[]) {
  let cumulative = 0;
  const rows: WaterfallRow[] = [
    { label: "Giá trị cơ sở", start: 0, end: 0, impact: 0, kind: "base" },
  ];

  for (const item of features) {
    const start = cumulative;
    cumulative += item.impact;
    rows.push({
      label: item.feature,
      start,
      end: cumulative,
      impact: item.impact,
      kind: "feature",
    });
  }

  rows.push({
    label: "Tổng đóng góp",
    start: 0,
    end: cumulative,
    impact: cumulative,
    kind: "total",
  });

  const values = rows.flatMap((row) => [row.start, row.end]);
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(0, ...values);
  const padding = (rawMax - rawMin) * 0.08 || 0.1;

  return { rows, total: cumulative, min: rawMin - padding, max: rawMax + padding };
}

/**
 * SHAP waterfall — giải thích XAI theo chuẩn biểu đồ SHAP: mỗi feature là
 * một thanh "nổi" từ giá trị tích lũy trước sang sau, bắt đầu từ giá trị cơ
 * sở (0) và kết thúc ở tổng đóng góp dẫn tới mức ESI dự đoán.
 *
 * - Đỏ: đẩy ca bệnh lên mức khẩn cấp hơn (impact dương)
 * - Xanh teal: giảm mức khẩn cấp (impact âm)
 *
 * Thuần CSS/SVG-free (không thêm dependency chart), render ổn với dữ liệu
 * `shap_features` JSONB mà backend lưu trong `triage_predictions`.
 */
export function ShapWaterfall({
  features,
  predictedEsi,
  confidence,
  className,
}: {
  features: ShapFeature[];
  predictedEsi: EsiLevel;
  confidence?: number;
  className?: string;
}) {
  if (features.length === 0) {
    return (
      <p
        className={cn(
          "rounded-xl bg-[var(--mist)] px-3 py-2 text-sm text-[var(--muted-ink)]",
          className
        )}
      >
        Chưa có giải thích SHAP cho ca này.
      </p>
    );
  }

  const { rows, total, min, max } = buildRows(features);
  const span = max - min || 1;
  const toPercent = (value: number) => ((value - min) / span) * 100;
  const zeroPercent = toPercent(0);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium text-[var(--ink)]">
          AI dự đoán ESI {predictedEsi}
        </span>
        {typeof confidence === "number" ? (
          <span className="text-[var(--muted-ink)]">
            Độ tin cậy {(confidence * 100).toFixed(0)}%
          </span>
        ) : null}
      </div>

      <ul className="space-y-2.5">
        {rows.map((row, index) => {
          const positive = row.impact > 0;
          const left = toPercent(Math.min(row.start, row.end));
          const width = Math.max(
            toPercent(Math.max(row.start, row.end)) - left,
            0.6
          );
          const barTone = positive ? "bg-[var(--urgent)]" : "bg-[var(--teal)]";

          return (
            <li
              key={`${row.kind}-${row.label}-${index}`}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_3.5rem] items-center gap-2 text-sm"
            >
              <span
                className={cn(
                  "truncate",
                  row.kind === "feature"
                    ? "text-[var(--muted-ink)]"
                    : "font-medium text-[var(--ink)]"
                )}
                title={row.label}
              >
                {row.label}
              </span>

              <div className="relative h-3 rounded bg-[var(--line)]/40">
                {/* Trục 0 (giá trị cơ sở) */}
                <span
                  className="absolute inset-y-0 w-px bg-[var(--muted-ink)]/40"
                  style={{ left: `${zeroPercent}%` }}
                />
                {row.kind === "base" ? (
                  <span
                    className="absolute inset-y-0 w-1 rounded bg-[var(--muted-ink)]/70"
                    style={{ left: `${zeroPercent}%` }}
                  />
                ) : (
                  <span
                    className={cn(
                      "absolute inset-y-0 rounded transition-all duration-500",
                      barTone
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={`${row.label}: ${positive ? "+" : ""}${row.impact.toFixed(2)}`}
                  />
                )}
                {/* Nối tích lũy sang hàng kế tiếp */}
                {row.kind === "feature" ? (
                  <span
                    className="absolute top-full h-2.5 w-px border-l border-dashed border-[var(--muted-ink)]/40"
                    style={{ left: `${toPercent(row.end)}%` }}
                  />
                ) : null}
              </div>

              <span className="text-right tabular-nums text-xs font-semibold text-[var(--ink)]">
                {row.kind === "base"
                  ? "0.00"
                  : `${positive ? "+" : ""}${row.impact.toFixed(2)}`}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-[var(--muted-ink)]">
        Trục ngang là đóng góp SHAP tích lũy từ giá trị cơ sở.{" "}
        <span className="font-medium text-[var(--urgent)]">Đỏ</span> đẩy ca
        bệnh lên mức khẩn cấp hơn,{" "}
        <span className="font-medium text-[var(--teal)]">xanh</span> giảm mức
        khẩn cấp. Tổng đóng góp = {total > 0 ? "+" : ""}
        {total.toFixed(2)} → ESI {predictedEsi}.
      </p>
    </div>
  );
}
