import * as z from "zod";

export const patientIntakeSchema = z.object({
  name: z.string().min(2, "Tên phải có ít nhất 2 ký tự"),
  age: z.coerce.number().min(0, "Tuổi không hợp lệ").max(120, "Tuổi không hợp lệ"),
  gender: z.enum(["Nam", "Nữ", "Khác"], { message: "Vui lòng chọn giới tính" }),
  arrivalTime: z.string().min(1, "Thời gian đến là bắt buộc"),
  chiefComplaint: z.string().min(5, "Lý do đến khám phải có ít nhất 5 ký tự"),
  
  // Sinh hiệu (Vital Signs)
  heartRate: z.coerce.number().min(0, "Không hợp lệ").max(300, "Không hợp lệ").optional().or(z.literal("")),
  respiratoryRate: z.coerce.number().min(0, "Không hợp lệ").max(100, "Không hợp lệ").optional().or(z.literal("")),
  spo2: z.coerce.number().min(0, "Không hợp lệ").max(100, "Không hợp lệ").optional().or(z.literal("")),
  systolicBp: z.coerce.number().min(0, "Không hợp lệ").max(300, "Không hợp lệ").optional().or(z.literal("")),
  diastolicBp: z.coerce.number().min(0, "Không hợp lệ").max(200, "Không hợp lệ").optional().or(z.literal("")),
  temperature: z.coerce.number().min(30, "Không hợp lệ").max(45, "Không hợp lệ").optional().or(z.literal("")),
  
  // Các trường mới thêm (theo thiết kế)
  painScore: z.coerce.number().min(0, "Điểm đau từ 0-10").max(10, "Điểm đau từ 0-10").optional().or(z.literal("")),
  mentalStatus: z.enum(["Tỉnh táo", "Lơ mơ", "Hôn mê", "Kích thích"], { message: "Vui lòng chọn tình trạng" }).optional().or(z.literal("")),
  medicalHistory: z.string().optional(),
});

export type PatientIntakeFormValues = z.infer<typeof patientIntakeSchema>;
