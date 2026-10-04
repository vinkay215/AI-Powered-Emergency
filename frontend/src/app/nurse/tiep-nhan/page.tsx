"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Save, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { PatientInformationFields } from "@/components/intake/PatientInformationFields";
import { AppShell } from "@/components/layouts/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { patientInformationSchema, type PatientInformationFormData, type PatientInformationFormInput } from "@/lib/validations/patient-information";
import { formatVietnamAddress } from "@/lib/vietnam-administrative";
import { checkPatientDuplicates, createEmergencyReception, type EmergencyReceptionPayload, type PatientDuplicateCandidate } from "@/services/api";

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const defaults: PatientInformationFormInput = {
  isUnknownIdentity: false,
  fullName: "",
  dateOfBirth: "",
  biologicalSex: "",
  estimatedAge: "",
  identityDocumentType: "",
  identityDocumentNumber: "",
  phone: "",
  ethnicity: "Kinh",
  nationality: "Việt Nam",
  occupation: "",
  address: "",
  provinceCode: "",
  province: "",
  district: "",
  wardCode: "",
  ward: "",
  street: "",
  paymentType: "",
  healthInsuranceNumber: "",
  insuranceProvider: "",
  insuranceValidFrom: "",
  insuranceValidTo: "",
  emergencyContactName: "",
  emergencyContactRelationship: "",
  emergencyContactPhone: "",
  arrivalTime: localDateTimeValue(),
  arrivalMethod: "walk_in",
  transferFromFacility: "",
  transferFromDepartment: "",
  chiefComplaint: "",
};

const valueOrUndefined = (value?: string) => value?.trim() || undefined;

export default function NewPatientPage() {
  const router = useRouter();
  const [duplicates, setDuplicates] = useState<PatientDuplicateCandidate[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateDecisionMade, setDuplicateDecisionMade] = useState(false);
  const form = useForm<PatientInformationFormInput, undefined, PatientInformationFormData>({
    resolver: zodResolver(patientInformationSchema),
    defaultValues: defaults,
  });
  const { handleSubmit, getValues, setValue, formState: { isSubmitting } } = form;
  const [identityDocumentNumber, fullName, dateOfBirth, phone, isUnknownIdentity, existingPatientId] = useWatch({
    control: form.control,
    name: ["identityDocumentNumber", "fullName", "dateOfBirth", "phone", "isUnknownIdentity", "existingPatientId"],
  });

  useEffect(() => {
    let cancelled = false;
    const identityReady = Boolean(identityDocumentNumber?.trim() && identityDocumentNumber.trim().length >= 6);
    const demographicsReady = Boolean(
      fullName?.trim() && dateOfBirth && (phone?.replace(/\D/g, "").length ?? 0) >= 8
    );
    const timer = window.setTimeout(async () => {
      if (isUnknownIdentity || existingPatientId || (!identityReady && !demographicsReady)) {
        setDuplicates([]);
        setCheckingDuplicates(false);
        return;
      }
      setCheckingDuplicates(true);
      setDuplicateDecisionMade(false);
      try {
        const matches = await checkPatientDuplicates({
          identity_document_number: identityReady ? identityDocumentNumber : undefined,
          full_name: demographicsReady ? fullName : undefined,
          date_of_birth: demographicsReady ? dateOfBirth : undefined,
          phone: demographicsReady ? phone : undefined,
        });
        if (!cancelled) {
          setDuplicates(matches);
          setDuplicateDecisionMade(matches.length === 0);
        }
      } catch {
        if (!cancelled) setDuplicates([]);
      } finally {
        if (!cancelled) setCheckingDuplicates(false);
      }
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dateOfBirth, existingPatientId, fullName, identityDocumentNumber, isUnknownIdentity, phone]);

  const selectExistingPatient = (patient: PatientDuplicateCandidate) => {
    setValue("existingPatientId", patient.patient_id, { shouldDirty: true });
    setValue("fullName", patient.full_name ?? "");
    setValue("dateOfBirth", patient.date_of_birth ?? "");
    setValue("biologicalSex", patient.biological_sex ?? "");
    setValue("phone", patient.phone ?? "");
    setDuplicateDecisionMade(true);
    toast.success("Đã chọn hồ sơ bệnh nhân hiện có", { description: patient.patient_code });
  };

  const onSubmit = async (data: PatientInformationFormData) => {
    if (duplicates.length && !duplicateDecisionMade) {
      toast.warning("Hãy chọn hồ sơ đã có hoặc xác nhận tạo hồ sơ mới");
      return;
    }
    const fullAddress = formatVietnamAddress(data.street, data.ward, data.province);
    const payload: EmergencyReceptionPayload = {
      patient: {
        existing_patient_id: data.existingPatientId,
        full_name: valueOrUndefined(data.fullName),
        date_of_birth: valueOrUndefined(data.dateOfBirth),
        biological_sex: valueOrUndefined(data.biologicalSex),
        identity_document_type: valueOrUndefined(data.identityDocumentType),
        identity_document_number: valueOrUndefined(data.identityDocumentNumber),
        phone: valueOrUndefined(data.phone),
        ethnicity: valueOrUndefined(data.ethnicity),
        nationality: valueOrUndefined(data.nationality),
        occupation: valueOrUndefined(data.occupation),
        address: valueOrUndefined(fullAddress),
        province_code: valueOrUndefined(data.provinceCode),
        province: valueOrUndefined(data.province),
        district: undefined,
        ward_code: valueOrUndefined(data.wardCode),
        ward: valueOrUndefined(data.ward),
        street: valueOrUndefined(data.street),
        is_unknown_identity: data.isUnknownIdentity,
        estimated_age: data.estimatedAge ? Number(data.estimatedAge) : undefined,
        payment_type: valueOrUndefined(data.paymentType),
        health_insurance_number: valueOrUndefined(data.healthInsuranceNumber),
        insurance_provider: valueOrUndefined(data.insuranceProvider),
        insurance_valid_from: valueOrUndefined(data.insuranceValidFrom),
        insurance_valid_to: valueOrUndefined(data.insuranceValidTo),
      },
      encounter: {
        arrived_at: new Date(data.arrivalTime).toISOString(),
        arrival_method: data.arrivalMethod,
        transfer_from_facility: valueOrUndefined(data.transferFromFacility),
        transfer_from_department: valueOrUndefined(data.transferFromDepartment),
        chief_complaint: data.chiefComplaint,
      },
      emergency_contact: data.emergencyContactName && data.emergencyContactPhone ? {
        full_name: data.emergencyContactName,
        relationship: valueOrUndefined(data.emergencyContactRelationship),
        phone: data.emergencyContactPhone,
        is_primary: true,
      } : undefined,
    };
    try {
      const reception = await createEmergencyReception(payload);
      toast.success("Tiếp nhận bệnh nhân thành công", {
        description: `${reception.patient.patient_code} · ${reception.encounter.visit_code}`,
      });
      router.push(`/nurse/phan-loai/${encodeURIComponent(reception.encounter.visit_code)}`);
    } catch (error) {
      toast.error("Không thể tạo lượt tiếp nhận", { description: error instanceof Error ? error.message : "Lỗi không xác định" });
    }
  };

  return (
    <AppShell role="nurse" title="Tiếp nhận bệnh nhân mới">
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4">
        <Card className="w-full min-w-0 max-w-full">
          <CardContent className="min-w-0 max-w-full">
            <form onSubmit={handleSubmit(onSubmit)} className="min-w-0 max-w-full space-y-5">
              <PatientInformationFields form={form} />

              {duplicates.length > 0 && (
                <Alert className="border-amber-500/40 bg-amber-500/5">
                  <UserCheck className="size-4 text-amber-600" />
                  <AlertTitle>Đã tìm thấy bệnh nhân có thông tin tương tự</AlertTitle>
                  <AlertDescription>
                    <div className="mt-3 space-y-2">
                      {duplicates.map((patient) => (
                        <div key={patient.patient_id} className="flex flex-col gap-2 rounded-lg border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
                          <div><p className="font-medium text-foreground">{patient.full_name || "Chưa xác định"} · {patient.patient_code}</p><p>{patient.date_of_birth || "Chưa có ngày sinh"}{patient.phone ? ` · ${patient.phone}` : ""}</p></div>
                          <Button type="button" size="sm" variant={getValues("existingPatientId") === patient.patient_id ? "default" : "outline"} onClick={() => selectExistingPatient(patient)}>Sử dụng hồ sơ này</Button>
                        </div>
                      ))}
                      {!getValues("existingPatientId") && <Button type="button" variant="ghost" size="sm" onClick={() => setDuplicateDecisionMade(true)}>Không phải cùng người, tạo hồ sơ mới</Button>}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              <div className="sticky bottom-0 -mx-6 flex flex-col gap-2 border-t bg-background/95 px-6 py-3 backdrop-blur sm:flex-row sm:justify-end">
                <Button type="button" variant="ghost" asChild><Link href="/nurse/benh-nhan">Hủy</Link></Button>
                <Button type="submit" disabled={isSubmitting || checkingDuplicates}>{isSubmitting ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Save className="size-4" />}{isSubmitting ? "Đang tiếp nhận…" : "Tiếp nhận & chuyển Triage"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
