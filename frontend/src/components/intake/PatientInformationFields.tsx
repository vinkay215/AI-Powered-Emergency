"use client";

import type { ReactNode } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CustomSelect } from "@/components/ui/select";
import { SearchableCombobox } from "@/components/ui/searchable-combobox";
import type { PatientInformationFormData, PatientInformationFormInput } from "@/lib/validations/patient-information";
import { getProvinceByCode, getProvinces, getWardsByProvinceCode } from "@/lib/vietnam-administrative";

interface Props {
  form: UseFormReturn<PatientInformationFormInput, undefined, PatientInformationFormData>;
}

function Field({ id, label, required, error, children, className = "" }: {
  id: string; label: string; required?: boolean; error?: string; children: ReactNode; className?: string;
}) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <Label htmlFor={id} className="text-sm">{label}{required && <span className="ml-0.5 text-destructive">*</span>}</Label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4 border-b border-border/70 pb-5 last:border-0 last:pb-0">
      <div><h2 className="text-sm font-semibold tracking-tight">{title}</h2><p className="text-xs text-muted-foreground">{description}</p></div>
      {children}
    </section>
  );
}

function Details({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group h-fit min-w-0 w-full max-w-full rounded-lg bg-muted/35 px-3 py-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
        {title}<ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4 min-w-0 max-w-full">{children}</div>
    </details>
  );
}

const controlClass = "h-9 bg-background";
const provinceOptions = getProvinces().map((province) => ({ value: province.code, label: province.fullName }));

function ageFromDate(value?: string) {
  if (!value) return null;
  const dob = new Date(`${value}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  if (today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) age--;
  return age >= 0 ? age : null;
}

export function PatientInformationFields({ form }: Props) {
  const { register, watch, control, setValue, formState: { errors } } = form;
  const unknown = watch("isUnknownIdentity");
  const paymentType = watch("paymentType");
  const arrivalMethod = watch("arrivalMethod");
  const provinceCode = watch("provinceCode");
  const wardOptions = getWardsByProvinceCode(provinceCode).map((ward) => ({ value: ward.code, label: ward.fullName }));
  const calculatedAge = ageFromDate(watch("dateOfBirth"));
  const message = (key: keyof typeof errors) => errors[key]?.message?.toString();

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <Section title="Thông tin bệnh nhân" description="Các trường chính phục vụ nhận diện và tiếp nhận nhanh.">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-muted/45 px-3 py-2.5">
          <input type="checkbox" {...register("isUnknownIdentity")} className="mt-0.5 size-4 accent-primary" />
          <span><span className="block text-sm font-medium">Chưa xác định danh tính</span><span className="block text-xs text-muted-foreground">Dùng cho ca cấp cứu chưa thể cung cấp thông tin.</span></span>
        </label>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="fullName" label="Họ và tên" required={!unknown} error={message("fullName")} className="lg:col-span-2"><Input id="fullName" {...register("fullName")} placeholder={unknown ? "Có thể để trống" : "NGUYỄN VĂN AN"} className={controlClass} /></Field>
          <Field id="dateOfBirth" label="Ngày sinh" required={!unknown} error={message("dateOfBirth")}><Input id="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} {...register("dateOfBirth")} className={controlClass} />{calculatedAge !== null && <p className="text-xs text-muted-foreground">{calculatedAge} tuổi</p>}</Field>
          <Field id="biologicalSex" label="Giới tính">
            <Controller
              name="biologicalSex"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  id="biologicalSex"
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Chọn giới tính"
                  options={[
                    { value: "male", label: "Nam" },
                    { value: "female", label: "Nữ" },
                  ]}
                />
              )}
            />
          </Field>
          <Field id="phone" label="Số điện thoại" error={message("phone")}><Input id="phone" type="tel" inputMode="tel" {...register("phone")} className={controlClass} /></Field>
          {unknown && <Field id="estimatedAge" label="Tuổi ước tính" error={message("estimatedAge")}><Input id="estimatedAge" type="number" min="0" max="130" {...register("estimatedAge")} className={controlClass} /></Field>}
          <Field id="identityDocumentType" label="Loại giấy tờ">
            <Controller
              name="identityDocumentType"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  id="identityDocumentType"
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Chưa có"
                  options={[
                    { value: "", label: "Chưa có" },
                    { value: "cccd", label: "CCCD/CMND" },
                    { value: "passport", label: "Hộ chiếu" },
                    { value: "other", label: "Khác" },
                  ]}
                />
              )}
            />
          </Field>
          <Field id="identityDocumentNumber" label="Số giấy tờ" error={message("identityDocumentNumber")}><Input id="identityDocumentNumber" {...register("identityDocumentNumber")} className={controlClass} /></Field>
        </div>
        <div className="grid min-w-0 items-start gap-2 sm:grid-cols-2">
          <Details title="Chi tiết địa chỉ">
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Field id="provinceCode" label="Tỉnh/Thành phố" required error={message("provinceCode")}>
                <Controller
                  name="provinceCode"
                  control={control}
                  render={({ field }) => (
                    <SearchableCombobox
                      id="provinceCode"
                      value={field.value}
                      options={provinceOptions}
                      onValueChange={(code) => {
                        field.onChange(code);
                        setValue("province", getProvinceByCode(code)?.fullName ?? "");
                        setValue("wardCode", "");
                        setValue("ward", "");
                      }}
                      placeholder="Tìm tỉnh/thành phố..."
                      emptyMessage="Không tìm thấy tỉnh/thành phố"
                      aria-invalid={Boolean(errors.provinceCode)}
                    />
                  )}
                />
              </Field>
              <Field id="wardCode" label="Phường/Xã" required error={message("wardCode")}>
                <Controller
                  name="wardCode"
                  control={control}
                  render={({ field }) => (
                    <SearchableCombobox
                      id="wardCode"
                      value={field.value}
                      options={wardOptions}
                      onValueChange={(code) => {
                        field.onChange(code);
                        const ward = getWardsByProvinceCode(provinceCode).find((item) => item.code === code);
                        setValue("ward", ward?.fullName ?? "");
                      }}
                      placeholder={provinceCode ? "Tìm phường/xã..." : "Chọn tỉnh/thành phố trước"}
                      emptyMessage="Không tìm thấy phường/xã"
                      disabled={!provinceCode}
                      aria-invalid={Boolean(errors.wardCode)}
                    />
                  )}
                />
              </Field>
              <Field id="street" label="Số nhà, tên đường" className="sm:col-span-2" error={message("street")}>
                <Input id="street" {...register("street")} placeholder="Ví dụ: 123 Nguyễn Văn Linh" className={controlClass} />
              </Field>
            </div>
          </Details>
          <Details title="Thông tin bổ sung"><div className="grid min-w-0 gap-3 sm:grid-cols-3"><Field id="ethnicity" label="Dân tộc"><Input id="ethnicity" {...register("ethnicity")} className={controlClass} /></Field><Field id="nationality" label="Quốc tịch"><Input id="nationality" {...register("nationality")} className={controlClass} /></Field><Field id="occupation" label="Nghề nghiệp"><Input id="occupation" {...register("occupation")} className={controlClass} /></Field></div></Details>
        </div>
      </Section>

      <Section title="Thanh toán và liên hệ" description="Chỉ mở rộng thông tin BHYT khi cần.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="paymentType" label="Hình thức thanh toán">
            <Controller
              name="paymentType"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  id="paymentType"
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Chọn hình thức"
                  options={[
                    { value: "", label: "Chọn hình thức" },
                    { value: "health_insurance", label: "BHYT" },
                    { value: "self_pay", label: "Tự chi trả" },
                    { value: "exempt", label: "Miễn" },
                    { value: "other_insurance", label: "Bảo hiểm khác" },
                    { value: "unknown", label: "Chưa xác định" },
                  ]}
                />
              )}
            />
          </Field>
          {paymentType === "health_insurance" && <><Field id="healthInsuranceNumber" label="Mã thẻ BHYT" required error={message("healthInsuranceNumber")}><Input id="healthInsuranceNumber" {...register("healthInsuranceNumber")} className={controlClass} /></Field><Field id="insuranceProvider" label="Nơi đăng ký KCB"><Input id="insuranceProvider" {...register("insuranceProvider")} className={controlClass} /></Field><Field id="insuranceValidFrom" label="Có giá trị từ"><Input id="insuranceValidFrom" type="date" {...register("insuranceValidFrom")} className={controlClass} /></Field><Field id="insuranceValidTo" label="Đến ngày" error={message("insuranceValidTo")}><Input id="insuranceValidTo" type="date" {...register("insuranceValidTo")} className={controlClass} /></Field></>}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Người liên hệ khẩn cấp</p>
          <div className="grid gap-3 sm:grid-cols-3"><Field id="emergencyContactName" label="Họ và tên" error={message("emergencyContactName")}><Input id="emergencyContactName" {...register("emergencyContactName")} className={controlClass} /></Field><Field id="emergencyContactRelationship" label="Quan hệ"><Input id="emergencyContactRelationship" {...register("emergencyContactRelationship")} className={controlClass} /></Field><Field id="emergencyContactPhone" label="Số điện thoại" error={message("emergencyContactPhone")}><Input id="emergencyContactPhone" type="tel" {...register("emergencyContactPhone")} className={controlClass} /></Field></div>
        </div>
      </Section>

      <Section title="Lượt cấp cứu" description="Thông tin ban đầu trước khi chuyển sang Triage.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="arrivalTime" label="Thời gian đến" required error={message("arrivalTime")}><Input id="arrivalTime" type="datetime-local" {...register("arrivalTime")} className={controlClass} /></Field>
          <Field id="arrivalMethod" label="Phương thức đến" required>
            <Controller
              name="arrivalMethod"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  id="arrivalMethod"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={[
                    { value: "walk_in", label: "Tự đến" },
                    { value: "ambulance_115", label: "Xe cấp cứu 115" },
                    { value: "ambulance_other", label: "Xe cấp cứu khác" },
                    { value: "referral", label: "Chuyển viện" },
                    { value: "internal_transfer", label: "Chuyển nội viện" },
                    { value: "police", label: "Công an đưa đến" },
                    { value: "other", label: "Khác" },
                    { value: "unknown", label: "Chưa xác định" },
                  ]}
                />
              )}
            />
          </Field>
          {arrivalMethod === "referral" && <Field id="transferFromFacility" label="Cơ sở chuyển đến" required error={message("transferFromFacility")}><Input id="transferFromFacility" {...register("transferFromFacility")} className={controlClass} /></Field>}
          {arrivalMethod === "internal_transfer" && <Field id="transferFromDepartment" label="Khoa chuyển đến" required error={message("transferFromDepartment")}><Input id="transferFromDepartment" {...register("transferFromDepartment")} className={controlClass} /></Field>}
          <Field id="chiefComplaint" label="Lý do vào viện" required error={message("chiefComplaint")} className="sm:col-span-2"><Textarea id="chiefComplaint" {...register("chiefComplaint")} rows={3} placeholder="Ví dụ: Đau ngực trái đột ngột khoảng 30 phút..." /></Field>
        </div>
      </Section>
    </div>
  );
}
