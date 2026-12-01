import { z } from "zod";

const biologicalSex = z.enum(["female", "male", "other", "unknown"]);
const arrivalMethod = z.enum(["walk_in", "ambulance", "referral", "other", "unknown"]);

export const patientInformationSchema = z.object({
  patient_code: z
    .string()
    .trim()
    .min(1, "Mã bệnh nhân là bắt buộc")
    .max(40, "Mã bệnh nhân tối đa 40 ký tự"),
  date_of_birth: z
    .string()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Ngày sinh không hợp lệ")
    .optional(),
  biological_sex: biologicalSex.or(z.literal("")).optional(),
  phone: z.string().max(30, "Số điện thoại tối đa 30 ký tự").optional(),
  address: z.string().optional(),
  is_deidentified: z.boolean(),
  visit_code: z
    .string()
    .trim()
    .min(1, "Mã lượt khám là bắt buộc")
    .max(40, "Mã lượt khám tối đa 40 ký tự"),
  arrived_at: z
    .string()
    .min(1, "Thời gian đến là bắt buộc")
    .refine((value) => !Number.isNaN(Date.parse(value)), "Thời gian đến không hợp lệ"),
  arrival_method: arrivalMethod.or(z.literal("")).optional(),
});

export type PatientInformationFormInput = z.input<typeof patientInformationSchema>;
export type PatientInformationFormData = z.output<typeof patientInformationSchema>;
