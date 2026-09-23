"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { PatientInformationFields } from "@/components/intake/PatientInformationFields";
import {
  patientInformationSchema,
  type PatientInformationFormData,
  type PatientInformationFormInput,
} from "@/lib/validations/patient-information";
import { createEdVisit, createPatient } from "@/services/api";

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export default function NewPatientPage() {
  const form = useForm<
    PatientInformationFormInput,
    undefined,
    PatientInformationFormData
  >({
    resolver: zodResolver(patientInformationSchema),
    defaultValues: {
      patient_code: "",
      date_of_birth: "",
      biological_sex: "",
      phone: "",
      address: "",
      is_deidentified: false,
      visit_code: "",
      arrived_at: localDateTimeValue(),
      arrival_method: "",
    },
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
    reset,
  } = form;

  const onSubmit = async (data: PatientInformationFormData) => {
    try {
      const patient = await createPatient({
        patient_code: data.patient_code,
        date_of_birth: data.date_of_birth || undefined,
        biological_sex: data.biological_sex || undefined,
        phone: data.phone?.trim() || undefined,
        address: data.address?.trim() || undefined,
        is_deidentified: data.is_deidentified,
      });

      await createEdVisit({
        visit_code: data.visit_code,
        patient_id: patient.patient_id,
        arrived_at: new Date(data.arrived_at).toISOString(),
        arrival_method: data.arrival_method || undefined,
      });

      toast.success("Đã tạo bệnh nhân và lượt khám cấp cứu");
      reset({
        patient_code: "",
        date_of_birth: "",
        biological_sex: "",
        phone: "",
        address: "",
        is_deidentified: false,
        visit_code: "",
        arrived_at: localDateTimeValue(),
        arrival_method: "",
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể tạo lượt tiếp nhận");
    }
  };

  return (
    <AppShell role="nurse" title="Thêm bệnh nhân mới" subtitle="Điều dưỡng">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-lg mx-auto">
        <PatientInformationFields form={form} />
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className={cn(buttonVariants({ size: "lg" }))}
          >
            {isSubmitting ? "Đang lưu..." : "Tạo lượt tiếp nhận"}
          </button>
          <Link href="/nurse/dashboard" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Hủy</Link>
        </div>
      </form>
    </AppShell>
  );
}
