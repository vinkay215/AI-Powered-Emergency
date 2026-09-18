"use client";

import { AlertTriangle, ClipboardPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type SymptomsMedicalHistoryValues = {
  chief_complaint: string;
  symptom_description: string;
  medical_history: string;
};

export type SymptomsMedicalHistoryErrors = Partial<
  Record<keyof SymptomsMedicalHistoryValues, string>
>;

interface SymptomsMedicalHistorySectionProps {
  values: SymptomsMedicalHistoryValues;
  errors: SymptomsMedicalHistoryErrors;
  onChange: (field: keyof SymptomsMedicalHistoryValues, value: string) => void;
}

const fieldClassName = "min-h-11 bg-white text-base sm:min-h-9 sm:text-sm";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="flex items-start gap-1 text-xs text-red-700">
      <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

export function SymptomsMedicalHistorySection({
  values,
  errors,
  onChange,
}: SymptomsMedicalHistorySectionProps) {
  return (
    <fieldset className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface)]/60 p-3 sm:mt-6 sm:p-4">
      <legend className="px-2">
        <span className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[var(--teal)]">
          <ClipboardPlus className="size-4" aria-hidden="true" />
          Triệu chứng & tiền sử bệnh
        </span>
      </legend>

      <div className="grid gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="chief_complaint" className="text-[var(--ink)]">
            Chief Complaint (Lý do chính đến khám) <span aria-hidden="true">*</span>
          </Label>
          <Input
            id="chief_complaint"
            name="chief_complaint"
            value={values.chief_complaint}
            onChange={(event) => onChange("chief_complaint", event.target.value)}
            placeholder="Ví dụ: Đau ngực dữ dội"
            aria-invalid={Boolean(errors.chief_complaint)}
            aria-describedby={errors.chief_complaint ? "chief_complaint-error" : undefined}
            className={fieldClassName}
          />
          <FieldError id="chief_complaint-error" message={errors.chief_complaint} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="symptom_description" className="text-[var(--ink)]">
            Symptom Description (Mô tả triệu chứng)
          </Label>
          <Textarea
            id="symptom_description"
            name="symptom_description"
            value={values.symptom_description}
            onChange={(event) => onChange("symptom_description", event.target.value)}
            placeholder="Mô tả thời điểm khởi phát, vị trí, mức độ và các triệu chứng kèm theo..."
            aria-invalid={Boolean(errors.symptom_description)}
            aria-describedby={errors.symptom_description ? "symptom_description-error" : undefined}
            className="bg-white"
          />
          <FieldError id="symptom_description-error" message={errors.symptom_description} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="medical_history" className="text-[var(--ink)]">
            Medical History (Tiền sử bệnh)
          </Label>
          <Textarea
            id="medical_history"
            name="medical_history"
            value={values.medical_history}
            onChange={(event) => onChange("medical_history", event.target.value)}
            placeholder="Ví dụ: Tăng huyết áp, đái tháo đường, dị ứng thuốc, tiền sử phẫu thuật..."
            aria-invalid={Boolean(errors.medical_history)}
            aria-describedby={errors.medical_history ? "medical_history-error" : undefined}
            className="bg-white"
          />
          <FieldError id="medical_history-error" message={errors.medical_history} />
        </div>
      </div>
    </fieldset>
  );
}
