import { z } from "zod";

// Zod v4 uses a single `error` callback/message instead of the removed
// `required_error`/`invalid_type_error` options from Zod v3.
const requiredNumber = (message: string) => z.number({ error: message });

export const vitalSignsSchema = z
  .object({
    heart_rate: requiredNumber("Vui lòng nhập nhịp tim")
      .min(30, "Nhịp tim quá thấp (tối thiểu 30 bpm)")
      .max(220, "Nhịp tim quá cao (tối đa 220 bpm)"),
    systolic_bp: requiredNumber("Vui lòng nhập huyết áp tâm thu")
      .min(50, "Huyết áp tâm thu tối thiểu 50 mmHg")
      .max(250, "Huyết áp tâm thu tối đa 250 mmHg"),
    diastolic_bp: requiredNumber("Vui lòng nhập huyết áp tâm trương")
      .min(30, "Huyết áp tâm trương tối thiểu 30 mmHg")
      .max(150, "Huyết áp tâm trương tối đa 150 mmHg"),
    respiratory_rate: requiredNumber("Vui lòng nhập nhịp thở")
      .min(8, "Nhịp thở quá thấp (tối thiểu 8 lần/phút)")
      .max(60, "Nhịp thở quá cao (tối đa 60 lần/phút)"),
    spo2: requiredNumber("Vui lòng nhập độ bão hòa oxy")
      .min(50, "SpO₂ tối thiểu 50%")
      .max(100, "SpO₂ tối đa 100%"),
    temperature: requiredNumber("Vui lòng nhập thân nhiệt")
      .min(32, "Thân nhiệt quá thấp (tối thiểu 32°C)")
      .max(43, "Thân nhiệt quá cao (tối đa 43°C)"),
    pain_scale: requiredNumber("Vui lòng chọn mức độ đau")
      .int("Thang điểm đau phải là số nguyên")
      .min(0, "Mức đau tối thiểu là 0")
      .max(10, "Mức đau tối đa là 10"),
  })
  .superRefine((values, context) => {
    if (values.diastolic_bp >= values.systolic_bp) {
      context.addIssue({
        code: "custom",
        path: ["diastolic_bp"],
        message: "Huyết áp tâm trương phải nhỏ hơn huyết áp tâm thu",
      });
    }
  });

export const intakeSchema = z.object({ vital_signs: vitalSignsSchema });

export type VitalSignsFormData = z.infer<typeof vitalSignsSchema>;
export type IntakeFormData = z.infer<typeof intakeSchema>;
