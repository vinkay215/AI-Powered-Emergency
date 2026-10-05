import { z } from "zod";
import { getProvinceByCode, getWardByCode } from "@/lib/vietnam-administrative";

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).optional();

export const patientInformationSchema = z
  .object({
    existingPatientId: z.string().uuid().optional(),
    isUnknownIdentity: z.boolean(),
    fullName: optionalText(150, "Họ tên tối đa 150 ký tự"),
    dateOfBirth: z.string().optional(),
    biologicalSex: z.enum(["female", "male", "other", "unknown", ""]),
    estimatedAge: z.string().optional(),
    identityDocumentType: z.enum(["cccd", "passport", "other", ""]),
    identityDocumentNumber: optionalText(80, "Số giấy tờ tối đa 80 ký tự"),
    phone: optionalText(30, "Số điện thoại tối đa 30 ký tự"),
    ethnicity: optionalText(100, "Dân tộc tối đa 100 ký tự"),
    nationality: optionalText(100, "Quốc tịch tối đa 100 ký tự"),
    occupation: optionalText(150, "Nghề nghiệp tối đa 150 ký tự"),
    address: z.string().trim().optional(),
    provinceCode: optionalText(20, "Mã tỉnh/thành tối đa 20 ký tự"),
    province: optionalText(120, "Tỉnh/thành tối đa 120 ký tự"),
    district: optionalText(120, "Quận/huyện tối đa 120 ký tự"),
    wardCode: optionalText(20, "Mã phường/xã tối đa 20 ký tự"),
    ward: optionalText(120, "Phường/xã tối đa 120 ký tự"),
    street: optionalText(255, "Địa chỉ chi tiết tối đa 255 ký tự"),
    paymentType: z.enum(["health_insurance", "self_pay", "exempt", "other_insurance", "unknown", ""]),
    healthInsuranceNumber: optionalText(40, "Số thẻ BHYT tối đa 40 ký tự"),
    insuranceProvider: optionalText(150, "Nơi đăng ký BHYT tối đa 150 ký tự"),
    insuranceValidFrom: z.string().optional(),
    insuranceValidTo: z.string().optional(),
    emergencyContactName: optionalText(150, "Họ tên tối đa 150 ký tự"),
    emergencyContactRelationship: optionalText(80, "Quan hệ tối đa 80 ký tự"),
    emergencyContactPhone: optionalText(30, "Số điện thoại tối đa 30 ký tự"),
    arrivalTime: z.string().min(1, "Thời gian đến là bắt buộc"),
    arrivalMethod: z.enum([
      "walk_in",
      "ambulance_115",
      "ambulance_other",
      "referral",
      "internal_transfer",
      "police",
      "other",
      "unknown",
    ]),
    transferFromFacility: optionalText(200, "Tên cơ sở tối đa 200 ký tự"),
    transferFromDepartment: optionalText(200, "Tên khoa tối đa 200 ký tự"),
    chiefComplaint: z.string().trim().min(1, "Lý do đến khám là bắt buộc").max(2000),
  })
  .superRefine((data, context) => {
    if (!data.existingPatientId && !data.isUnknownIdentity) {
      if (!data.fullName) context.addIssue({ code: "custom", path: ["fullName"], message: "Họ và tên là bắt buộc" });
      if (!data.dateOfBirth) context.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Ngày sinh là bắt buộc" });
    }
    if (data.dateOfBirth) {
      const dob = new Date(`${data.dateOfBirth}T00:00:00`);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) context.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Ngày sinh không hợp lệ hoặc ở tương lai" });
    }
    if (data.estimatedAge) {
      const age = Number(data.estimatedAge);
      if (!Number.isInteger(age) || age < 0 || age > 130) context.addIssue({ code: "custom", path: ["estimatedAge"], message: "Tuổi ước tính phải từ 0 đến 130" });
    }
    if (data.phone && data.phone.replace(/\D/g, "").length < 8) context.addIssue({ code: "custom", path: ["phone"], message: "Số điện thoại phải có ít nhất 8 chữ số" });
    if (data.paymentType === "health_insurance" && !data.healthInsuranceNumber) context.addIssue({ code: "custom", path: ["healthInsuranceNumber"], message: "Số thẻ BHYT là bắt buộc" });
    if (data.insuranceValidFrom && data.insuranceValidTo && data.insuranceValidTo < data.insuranceValidFrom) context.addIssue({ code: "custom", path: ["insuranceValidTo"], message: "Ngày hết hạn phải sau ngày bắt đầu" });
    const hasAddress = Boolean(data.provinceCode || data.wardCode || data.province || data.ward || data.street);
    if (hasAddress) {
      const province = getProvinceByCode(data.provinceCode);
      if (!province) {
        context.addIssue({ code: "custom", path: ["provinceCode"], message: "Hãy chọn tỉnh/thành phố hợp lệ" });
      }
      const ward = getWardByCode(data.provinceCode, data.wardCode);
      if (!ward) {
        context.addIssue({ code: "custom", path: ["wardCode"], message: "Hãy chọn phường/xã thuộc tỉnh/thành đã chọn" });
      }
    }
    const hasContact = Boolean(data.emergencyContactName || data.emergencyContactPhone || data.emergencyContactRelationship);
    if (hasContact && !data.emergencyContactName) context.addIssue({ code: "custom", path: ["emergencyContactName"], message: "Họ tên người liên hệ là bắt buộc" });
    if (hasContact && !data.emergencyContactPhone) context.addIssue({ code: "custom", path: ["emergencyContactPhone"], message: "Số điện thoại người liên hệ là bắt buộc" });
    if (data.arrivalMethod === "referral" && !data.transferFromFacility) context.addIssue({ code: "custom", path: ["transferFromFacility"], message: "Cơ sở chuyển đến là bắt buộc" });
    if (data.arrivalMethod === "internal_transfer" && !data.transferFromDepartment) context.addIssue({ code: "custom", path: ["transferFromDepartment"], message: "Khoa chuyển đến là bắt buộc" });
  });

export type PatientInformationFormInput = z.input<typeof patientInformationSchema>;
export type PatientInformationFormData = z.output<typeof patientInformationSchema>;
