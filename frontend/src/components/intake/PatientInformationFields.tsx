"use client";

import type { ReactNode } from "react";
import type { FieldError, UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  PatientInformationFormData,
  PatientInformationFormInput,
} from "@/lib/validations/patient-information";

interface PatientInformationFieldsProps {
  form: UseFormReturn<
    PatientInformationFormInput,
    undefined,
    PatientInformationFormData
  >;
}

function FormField({
  id,
  label,
  required = false,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: FieldError;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[var(--ink)]">
        {label}
        {required && <span className="text-red-500" aria-hidden="true">*</span>}
      </Label>
      {children}
      {error?.message && (
        <p id={errorId} role="alert" className="text-sm text-red-500">
          {error.message}
        </p>
      )}
    </div>
  );
}

const inputClassName = "min-h-11 bg-white";
const selectClassName =
  "flex min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--teal)]";

export function PatientInformationFields({ form }: PatientInformationFieldsProps) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <div className="space-y-6">
      <fieldset className="rounded-xl border border-[var(--line)] bg-[var(--surface)]/60 p-4">
        <legend className="px-2 text-sm font-semibold uppercase tracking-wide text-[var(--teal)]">
          Thông tin bệnh nhân
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="patient_code" label="Mã bệnh nhân" required error={errors.patient_code}>
            <Input
              id="patient_code"
              {...register("patient_code")}
              placeholder="Ví dụ: PAT-2026-0001"
              aria-invalid={Boolean(errors.patient_code)}
              aria-describedby={errors.patient_code ? "patient_code-error" : undefined}
              className={inputClassName}
            />
          </FormField>

          <FormField id="date_of_birth" label="Ngày sinh" error={errors.date_of_birth}>
            <Input
              id="date_of_birth"
              type="date"
              {...register("date_of_birth")}
              aria-invalid={Boolean(errors.date_of_birth)}
              aria-describedby={errors.date_of_birth ? "date_of_birth-error" : undefined}
              className={inputClassName}
            />
          </FormField>

          <FormField id="biological_sex" label="Giới tính sinh học" error={errors.biological_sex}>
            <select
              id="biological_sex"
              {...register("biological_sex")}
              aria-invalid={Boolean(errors.biological_sex)}
              aria-describedby={errors.biological_sex ? "biological_sex-error" : undefined}
              className={selectClassName}
            >
              <option value="">Chưa xác định</option>
              <option value="female">Nữ</option>
              <option value="male">Nam</option>
              <option value="other">Khác</option>
              <option value="unknown">Không rõ</option>
            </select>
          </FormField>

          <FormField id="phone" label="Số điện thoại" error={errors.phone}>
            <Input
              id="phone"
              type="tel"
              {...register("phone")}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "phone-error" : undefined}
              className={inputClassName}
            />
          </FormField>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="address" className="text-[var(--ink)]">Địa chỉ</Label>
            <Input id="address" {...register("address")} className={inputClassName} />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              id="is_deidentified"
              type="checkbox"
              {...register("is_deidentified")}
              className="size-4 rounded border-[var(--line)]"
            />
            <Label htmlFor="is_deidentified" className="text-[var(--ink)]">
              Hồ sơ đã được khử định danh
            </Label>
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--line)] bg-[var(--surface)]/60 p-4">
        <legend className="px-2 text-sm font-semibold uppercase tracking-wide text-[var(--teal)]">
          Thông tin lượt khám cấp cứu
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="visit_code" label="Mã lượt khám" required error={errors.visit_code}>
            <Input
              id="visit_code"
              {...register("visit_code")}
              placeholder="Ví dụ: ED-20260921-001"
              aria-invalid={Boolean(errors.visit_code)}
              aria-describedby={errors.visit_code ? "visit_code-error" : undefined}
              className={inputClassName}
            />
          </FormField>

          <FormField id="arrived_at" label="Thời gian đến" required error={errors.arrived_at}>
            <Input
              id="arrived_at"
              type="datetime-local"
              {...register("arrived_at")}
              aria-invalid={Boolean(errors.arrived_at)}
              aria-describedby={errors.arrived_at ? "arrived_at-error" : undefined}
              className={inputClassName}
            />
          </FormField>

          <FormField id="arrival_method" label="Phương thức đến" error={errors.arrival_method}>
            <select
              id="arrival_method"
              {...register("arrival_method")}
              aria-invalid={Boolean(errors.arrival_method)}
              aria-describedby={errors.arrival_method ? "arrival_method-error" : undefined}
              className={selectClassName}
            >
              <option value="">Chưa xác định</option>
              <option value="walk_in">Tự đến</option>
              <option value="ambulance">Xe cấp cứu</option>
              <option value="referral">Chuyển viện</option>
              <option value="other">Khác</option>
              <option value="unknown">Không rõ</option>
            </select>
          </FormField>
        </div>
      </fieldset>
    </div>
  );
}
