"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { PatientInformationFields } from "@/components/intake/PatientInformationFields";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  patientInformationSchema,
  type PatientInformationFormData,
  type PatientInformationFormInput,
} from "@/lib/validations/patient-information";
import { createEdVisit, createPatient } from "@/services/api";
import { toast } from "sonner";
import { ArrowLeft, Save, UserPlus } from "lucide-react";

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
    formState: { isSubmitting, isDirty },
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

      toast.success("Đã tạo bệnh nhân và lượt khám cấp cứu thành công", {
        description: `Mã bệnh nhân: ${data.patient_code} · Lượt khám: ${data.visit_code}`,
      });
      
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
      toast.error(
        "Không thể tạo lượt tiếp nhận",
        {
          description: error instanceof Error ? error.message : "Lỗi không xác định",
        }
      );
    }
  };

  return (
    <AppShell role="nurse" title="Tiếp nhận bệnh nhân mới">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Page header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/nurse/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UserPlus className="size-5" />
              </div>
              <div>
                <CardTitle>Tiếp nhận bệnh nhân mới</CardTitle>
                <CardDescription>
                  Nhập thông tin bệnh nhân và tạo lượt khám cấp cứu
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <PatientInformationFields form={form} />

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="sm:w-auto"
                >
                  {isSubmitting ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Đang lưu…
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Tạo lượt tiếp nhận
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => reset()}
                  disabled={isSubmitting || !isDirty}
                >
                  Xóa form
                </Button>
                <Button variant="ghost" asChild>
                  <Link href="/nurse/dashboard">Hủy</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
