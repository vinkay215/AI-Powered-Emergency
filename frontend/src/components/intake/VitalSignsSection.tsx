"use client";

import { Activity, AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import type { FieldError, UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CustomSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { IntakeFormData } from "@/lib/validations/intake";

interface VitalSignsSectionProps {
  form: UseFormReturn<IntakeFormData>;
}

interface VitalFieldProps {
  id: string;
  label: string;
  unit: string;
  error?: FieldError;
  warning?: string;
  children: ReactNode;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function VitalField({ id, label, unit, error, warning, children }: VitalFieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-foreground sm:text-sm">
        {label}
        <span className="font-normal text-muted-foreground">({unit})</span>
      </Label>
      {children}
      {(error?.message || warning) && (
        <p
          id={messageId}
          role="alert"
          className={cn("flex items-start gap-1 text-xs", error ? "text-red-700" : "font-medium text-amber-700")}
        >
          <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          {error?.message ?? warning}
        </p>
      )}
    </div>
  );
}

const inputClass = "min-h-11 bg-white text-base tabular-nums sm:min-h-9 sm:text-sm";
const criticalClass = "border-red-500 bg-red-50 text-red-800 focus-visible:border-red-600 focus-visible:ring-red-200";
const painLabels = [
  "Không đau",
  "Đau rất nhẹ",
  "Đau nhẹ",
  "Đau vừa phải",
  "Đau đáng kể",
  "Đau nhiều",
  "Đau nặng",
  "Đau rất nặng",
  "Đau dữ dội",
  "Đau không chịu nổi",
  "Đau tột cùng",
];

export function VitalSignsSection({ form }: VitalSignsSectionProps) {
  const { register, watch, control, formState: { errors } } = form;
  const values = watch("vital_signs");
  const fieldErrors = errors.vital_signs;

  const warnings = {
    systolic_bp: isNumber(values?.systolic_bp) && (values.systolic_bp < 90 || values.systolic_bp > 180)
      ? "Cảnh báo: Huyết áp tâm thu ngoài ngưỡng an toàn"
      : undefined,
    diastolic_bp: isNumber(values?.diastolic_bp) && values.diastolic_bp > 110
      ? "Cảnh báo: Huyết áp tâm trương cao"
      : undefined,
    heart_rate: isNumber(values?.heart_rate) && (values.heart_rate < 50 || values.heart_rate > 130)
      ? "Cảnh báo: Nhịp tim ngoài ngưỡng an toàn"
      : undefined,
    respiratory_rate: isNumber(values?.respiratory_rate) && (values.respiratory_rate < 10 || values.respiratory_rate > 30)
      ? "Cảnh báo: Nhịp thở ngoài ngưỡng an toàn"
      : undefined,
    spo2: isNumber(values?.spo2) && values.spo2 < 90
      ? "Nguy hiểm: SpO₂ dưới 90%, cần đánh giá cấp cứu ngay"
      : undefined,
    temperature: isNumber(values?.temperature) && (values.temperature < 35.5 || values.temperature > 38.5)
      ? "Cảnh báo: Thân nhiệt ngoài ngưỡng an toàn"
      : undefined,
    pain_scale: isNumber(values?.pain_scale) && values.pain_scale >= 7
      ? "Cảnh báo: Bệnh nhân đang đau dữ dội"
      : undefined,
  };

  const stateProps = (name: keyof typeof warnings) => ({
    "aria-invalid": Boolean(fieldErrors?.[name]),
    "aria-describedby": fieldErrors?.[name] || warnings[name] ? `vital-${name}-message` : undefined,
    className: cn(
      "w-full rounded-lg border border-input px-2.5 py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
      inputClass,
      fieldErrors?.[name] && "border-red-500 focus-visible:ring-red-200",
      warnings[name] && criticalClass
    ),
  });

  return (
    <fieldset className="mt-5 rounded-xl border border-border bg-muted/30 p-3 sm:mt-6 sm:p-4">
      <legend className="px-2">
        <span className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-primary">
          <Activity className="size-4" aria-hidden="true" />
          Chỉ số sinh hiệu
        </span>
      </legend>
      <p className="mb-4 text-xs text-muted-foreground">
        Nhập đầy đủ 7 chỉ số để AI Triage có thể đánh giá. Cảnh báo màu đỏ cần được kiểm tra ngay.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground sm:text-sm">
            Huyết áp <span className="font-normal text-muted-foreground">(mmHg)</span>
          </Label>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Input
              id="vital-systolic_bp"
              aria-label="Huyết áp tâm thu"
              type="number"
              inputMode="numeric"
              min={50}
              max={250}
              step={1}
              placeholder="120"
              {...register("vital_signs.systolic_bp", { valueAsNumber: true })}
              {...stateProps("systolic_bp")}
            />
            <span className="font-bold text-muted-foreground" aria-hidden="true">/</span>
            <Input
              id="vital-diastolic_bp"
              aria-label="Huyết áp tâm trương"
              type="number"
              inputMode="numeric"
              min={30}
              max={150}
              step={1}
              placeholder="80"
              {...register("vital_signs.diastolic_bp", { valueAsNumber: true })}
              {...stateProps("diastolic_bp")}
            />
          </div>
          {(fieldErrors?.systolic_bp?.message || warnings.systolic_bp) && (
            <p id="vital-systolic_bp-message" role="alert" className="flex gap-1 text-xs text-red-700">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />{fieldErrors?.systolic_bp?.message ?? warnings.systolic_bp}
            </p>
          )}
          {(fieldErrors?.diastolic_bp?.message || warnings.diastolic_bp) && (
            <p id="vital-diastolic_bp-message" role="alert" className="flex gap-1 text-xs text-red-700">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />{fieldErrors?.diastolic_bp?.message ?? warnings.diastolic_bp}
            </p>
          )}
        </div>

        <VitalField id="vital-heart_rate" label="Nhịp tim" unit="bpm" error={fieldErrors?.heart_rate} warning={warnings.heart_rate}>
          <Input id="vital-heart_rate" type="number" inputMode="numeric" min={30} max={220} step={1} placeholder="75" {...register("vital_signs.heart_rate", { valueAsNumber: true })} {...stateProps("heart_rate")} />
        </VitalField>
        <VitalField id="vital-respiratory_rate" label="Nhịp thở" unit="lần/phút" error={fieldErrors?.respiratory_rate} warning={warnings.respiratory_rate}>
          <Input id="vital-respiratory_rate" type="number" inputMode="numeric" min={8} max={60} step={1} placeholder="18" {...register("vital_signs.respiratory_rate", { valueAsNumber: true })} {...stateProps("respiratory_rate")} />
        </VitalField>
        <VitalField id="vital-spo2" label="Độ bão hòa Oxy (SpO₂)" unit="%" error={fieldErrors?.spo2} warning={warnings.spo2}>
          <Input id="vital-spo2" type="number" inputMode="numeric" min={50} max={100} step={1} placeholder="98" {...register("vital_signs.spo2", { valueAsNumber: true })} {...stateProps("spo2")} />
        </VitalField>
        <VitalField id="vital-temperature" label="Thân nhiệt" unit="°C" error={fieldErrors?.temperature} warning={warnings.temperature}>
          <Input id="vital-temperature" type="number" inputMode="decimal" min={32} max={43} step={0.1} placeholder="37.0" {...register("vital_signs.temperature", { valueAsNumber: true })} {...stateProps("temperature")} />
        </VitalField>
        <VitalField id="vital-pain_scale" label="Thang điểm đau" unit="0–10" error={fieldErrors?.pain_scale} warning={warnings.pain_scale}>
          <Controller
            name="vital_signs.pain_scale"
            control={control}
            render={({ field }) => (
              <CustomSelect
                id="vital-pain_scale"
                value={typeof field.value === "number" ? String(field.value) : ""}
                onValueChange={(val) => field.onChange(val === "" ? undefined : Number(val))}
                placeholder="Chọn mức độ đau"
                options={[
                  { value: "", label: "Chọn mức độ đau" },
                  ...painLabels.map((label, score) => ({
                    value: String(score),
                    label: `${score} - ${label}`,
                  })),
                ]}
              />
            )}
          />
        </VitalField>
      </div>
    </fieldset>
  );
}
