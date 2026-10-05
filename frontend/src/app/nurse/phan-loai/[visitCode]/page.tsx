"use client";

import { use, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EsiBadge } from "@/components/esi-badge";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, Brain } from "lucide-react";
import {
  createTriageAssessment,
  getEdVisitByReference,
  getPatient,
  requestEsiPrediction,
  type EdVisit,
  type Patient,
} from "@/services/api";
import { useAuthStore } from "@/stores/useAuthStore";
import type { EsiLevel } from "@/types";

const requiredNumber = (label: string, min: number, max: number, rangeMessage: string) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : Number(value)),
    z.number({ error: `${label} là bắt buộc` }).min(min, rangeMessage).max(max, rangeMessage)
  );

const triageSchema = z.object({
  chiefComplaint: z.string().trim().min(2, "Lý do vào viện phải có ít nhất 2 ký tự"),
  symptomDescription: z.string().optional(),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  consciousnessLevel: z.enum(["alert", "voice", "pain", "unresponsive", "unknown"]),
  hr: requiredNumber("Mạch", 30, 250, "Mạch phải từ 30–250 lần/phút"),
  rr: requiredNumber("Nhịp thở", 5, 60, "Nhịp thở phải từ 5–60 lần/phút"),
  sbp: requiredNumber("Huyết áp tâm thu", 40, 250, "Huyết áp tâm thu phải từ 40–250 mmHg"),
  dbp: requiredNumber("Huyết áp tâm trương", 20, 150, "Huyết áp tâm trương phải từ 20–150 mmHg"),
  spo2: requiredNumber("SpO₂", 50, 100, "SpO₂ phải từ 50–100%"),
  temp: requiredNumber("Nhiệt độ", 30, 45, "Nhiệt độ phải từ 30–45 °C"),
  painScore: requiredNumber("Mức đau", 0, 10, "Mức đau phải từ 0–10"),
}).refine((values) => values.sbp >= values.dbp, {
  path: ["sbp"],
  message: "Huyết áp tâm thu phải lớn hơn hoặc bằng tâm trương",
});

type TriageFormInput = z.input<typeof triageSchema>;
type TriageFormValues = z.output<typeof triageSchema>;

const controlClass = "h-9 bg-background";

function Field({ id, label, error, warning, children, className = "" }: {
  id: string;
  label: string;
  error?: string;
  warning?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <Label htmlFor={id} className="text-sm">{label}</Label>
      {children}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {!error && warning && (
        <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-3.5 shrink-0" />{warning}
        </p>
      )}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-border/70 pb-5 last:border-0 last:pb-0">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function patientAge(patient: Patient | null) {
  if (!patient) return null;
  if (!patient.date_of_birth) return patient.estimated_age ?? null;
  const birthDate = new Date(`${patient.date_of_birth}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) age--;
  return age;
}

function sexLabel(value: Patient["biological_sex"]) {
  return { male: "Nam", female: "Nữ", other: "Khác", unknown: "Chưa rõ" }[value ?? "unknown"];
}

function formatArrival(value?: string) {
  if (!value) return "Chưa rõ giờ đến";
  return `Đến lúc ${new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value))}`;
}

function numericValue(value: unknown) {
  if (value === "" || value === undefined || value === null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export default function NurseTriagePage({ params }: { params: Promise<{ visitCode: string }> }) {
  const router = useRouter();
  const { visitCode } = use(params);
  const [visit, setVisit] = useState<EdVisit | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [editingChiefComplaint, setEditingChiefComplaint] = useState(false);
  const userId = useAuthStore((state) => state.user?.id);

  const [aiResult, setAiResult] = useState<{
    esi: number;
    confidence: number;
    modelVersion: string;
    explanation?: string;
  } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TriageFormInput, undefined, TriageFormValues>({
    resolver: zodResolver(triageSchema),
    defaultValues: {
      chiefComplaint: "",
      symptomDescription: "",
      medicalHistory: "",
      allergies: "",
      consciousnessLevel: "alert",
      hr: "",
      rr: "",
      sbp: "",
      dbp: "",
      spo2: "",
      temp: "",
      painScore: "",
    },
  });

  useEffect(() => {
    let cancelled = false;
    void getEdVisitByReference(visitCode)
      .then(async (loadedVisit) => {
        if (cancelled) return;
        setVisit(loadedVisit);
        if (loadedVisit.visit_code !== visitCode) {
          router.replace(`/nurse/phan-loai/${encodeURIComponent(loadedVisit.visit_code)}`);
        }
        setValue("chiefComplaint", loadedVisit.chief_complaint ?? "", { shouldValidate: false });
        const loadedPatient = await getPatient(loadedVisit.patient_id);
        if (!cancelled) setPatient(loadedPatient);
      })
      .catch(() => {
        if (!cancelled) {
          setVisit(null);
          setPatient(null);
        }
      });
    return () => { cancelled = true; };
  }, [router, setValue, visitCode]);

  const watched = useWatch({ control });
  const hr = numericValue(watched.hr);
  const rr = numericValue(watched.rr);
  const sbp = numericValue(watched.sbp);
  const dbp = numericValue(watched.dbp);
  const spo2 = numericValue(watched.spo2);
  const temp = numericValue(watched.temp);
  const painScore = numericValue(watched.painScore);
  const age = patientAge(patient);
  const errorMessage = (key: keyof typeof errors) => errors[key]?.message?.toString();

  const onSubmit = async (values: TriageFormValues) => {
    try {
      if (!userId) throw new Error("Không tìm thấy phiên đăng nhập của điều dưỡng");
      const now = new Date().toISOString();
      const historyParts = [
        values.medicalHistory?.trim() ? `Tiền sử bệnh: ${values.medicalHistory.trim()}` : "",
        values.allergies?.trim() ? `Dị ứng: ${values.allergies.trim()}` : "",
      ].filter(Boolean);
      if (!visit) throw new Error("Không tìm thấy lượt cấp cứu");
      const assessment = await createTriageAssessment(visit.visit_id, {
        assessed_at: now,
        chief_complaint: values.chiefComplaint,
        symptom_description: values.symptomDescription?.trim() || null,
        medical_history: historyParts.length ? historyParts.join("\n") : null,
        pain_score: values.painScore,
        consciousness_level: values.consciousnessLevel,
        recorded_by: userId,
        vital_signs: [
          {
            measured_at: now,
            heart_rate_bpm: Number(values.hr),
            respiratory_rate_bpm: Number(values.rr),
            spo2_percent: Number(values.spo2),
            systolic_bp_mmhg: Number(values.sbp),
            diastolic_bp_mmhg: Number(values.dbp),
            temperature_c: Number(values.temp),
            source: "manual",
            validation_status: "valid",
            recorded_by: userId,
          },
        ],
      });

      const pred = await requestEsiPrediction(assessment.assessment_id);
      const predictedEsi = Number(pred.predicted_esi);
      const conf = Number(pred.confidence);

      setAiResult({
        esi: predictedEsi,
        confidence: conf,
        modelVersion: pred.model_version,
        explanation: `Đã phân tích dữ liệu sinh hiệu và triệu chứng từ lượt khám ${visit.visit_code}.`,
      });

      toast.success("Đã hoàn thành Triage & Phân loại AI", {
        description: `ESI khuyến nghị: Mức ${predictedEsi} (Độ tin cậy: ${Math.round(conf * 100)}%)`,
      });
    } catch (err) {
      toast.error("Lỗi khi gửi dữ liệu Triage", {
        description: err instanceof Error ? err.message : "Vui lòng kiểm tra lại kết nối API",
      });
    }
  };

  return (
    <AppShell
      role="nurse"
      title="Đánh giá Triage"
      headerActions={
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href="/nurse/hang-doi">
            <ArrowLeft className="size-3.5" />
            Hàng đợi
          </Link>
        </Button>
      }
    >
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4">
        <header className="space-y-1 border-b border-border/70 pb-4">
          <h1 className="text-xl font-semibold tracking-tight">Đánh giá Triage</h1>
          <p className="text-sm font-medium">
            {visit?.visit_code ?? "Đang tải mã lượt khám"}
            <span className="text-muted-foreground"> · </span>
            {patient?.full_name?.toLocaleUpperCase("vi-VN") ?? (patient ? "CHƯA XÁC ĐỊNH DANH TÍNH" : "ĐANG TẢI BỆNH NHÂN")}
          </p>
          <p className="text-sm text-muted-foreground">Đánh giá ban đầu và phân loại mức độ ưu tiên</p>
          {(patient || visit) && (
            <p className="text-xs text-muted-foreground">
              {age !== null ? `${age} tuổi` : "Chưa rõ tuổi"} · {sexLabel(patient?.biological_sex ?? null)} · {formatArrival(visit?.arrived_at)}
            </p>
          )}
        </header>

        {/* If AI has predicted, show Result Card */}
        {aiResult && (
          <Card className="border-primary bg-primary/5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2 text-primary">
                  <Brain className="size-5" />
                  Kết quả Phân loại AI (Triage AI Recommendation)
                </CardTitle>
                <EsiBadge level={aiResult.esi as EsiLevel} />
              </div>
              <CardDescription>
                Mô hình {aiResult.modelVersion} · Độ tin cậy: {Math.round(aiResult.confidence * 100)}%
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm">{aiResult.explanation}</p>
              <div className="flex items-center gap-3 pt-2">
                <Button asChild size="sm" className="gap-1.5">
                  <Link href="/nurse/giuong">
                    Điều phối giường
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/nurse/hang-doi">
                    Về hàng đợi chờ khám
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="min-w-0 space-y-5">
          <Section title="Thông tin ban đầu" description="Đối chiếu lý do vào viện và ghi nhận diễn biến hiện tại.">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="chiefComplaint" className="text-sm">Lý do vào viện</Label>
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setEditingChiefComplaint((value) => !value)}>
                  {editingChiefComplaint ? "Xong" : "Chỉnh sửa"}
                </Button>
              </div>
              {editingChiefComplaint ? (
                <Textarea id="chiefComplaint" {...register("chiefComplaint")} rows={2} />
              ) : (
                <div className="min-h-9 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                  {watched.chiefComplaint?.toString().trim() || "Chưa ghi nhận lý do vào viện"}
                </div>
              )}
              {errors.chiefComplaint && <p role="alert" className="text-xs text-destructive">{errors.chiefComplaint.message}</p>}
            </div>
            <Field id="symptomDescription" label="Diễn biến / triệu chứng hiện tại">
              <Textarea id="symptomDescription" {...register("symptomDescription")} rows={2} placeholder="Thời điểm khởi phát, diễn biến, mức độ, triệu chứng kèm theo..." />
            </Field>
          </Section>

          <Section title="Tiền sử" description="Bổ sung các yếu tố liên quan đến quyết định phân loại.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="medicalHistory" label="Tiền sử bệnh">
                <Textarea id="medicalHistory" {...register("medicalHistory")} rows={2} placeholder="Ví dụ: Tăng huyết áp, đái tháo đường..." />
              </Field>
              <Field id="allergies" label="Dị ứng" warning={watched.allergies?.toString().trim() ? "Có ghi nhận dị ứng — cần đối chiếu trước khi dùng thuốc." : undefined}>
                <Textarea id="allergies" {...register("allergies")} rows={2} placeholder="Thuốc, thực phẩm hoặc tác nhân gây dị ứng..." />
              </Field>
            </div>
            <Field id="consciousnessLevel" label="Ý thức" className="max-w-sm">
              <Controller
                name="consciousnessLevel"
                control={control}
                render={({ field }) => (
                  <CustomSelect
                    id="consciousnessLevel"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={[
                      { value: "alert", label: "Tỉnh táo (A)" },
                      { value: "voice", label: "Đáp ứng khi gọi (V)" },
                      { value: "pain", label: "Đáp ứng với đau (P)" },
                      { value: "unresponsive", label: "Không đáp ứng (U)" },
                      { value: "unknown", label: "Chưa xác định" },
                    ]}
                  />
                )}
              />
            </Field>
          </Section>

          <Section title="Sinh hiệu" description="Nhập số đo thực tế; hệ thống không tự điền giá trị bình thường.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field id="hr" label="Mạch" error={errorMessage("hr")} warning={hr !== null && (hr < 50 || hr > 120) ? "Mạch ngoài ngưỡng thường gặp." : undefined}>
                <div className="relative"><Input id="hr" type="number" inputMode="numeric" min="30" max="250" placeholder="--" {...register("hr")} className={`${controlClass} pr-24`} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">lần/phút</span></div>
              </Field>
              <Field id="bloodPressure" label="Huyết áp" error={errorMessage("sbp") || errorMessage("dbp")} warning={(sbp !== null && (sbp < 90 || sbp > 180)) || (dbp !== null && dbp > 120) ? "Huyết áp ngoài ngưỡng thường gặp." : undefined}>
                <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-2 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                  <Input id="sbp" aria-label="Huyết áp tâm thu" type="number" inputMode="numeric" min="40" max="250" placeholder="--" {...register("sbp")} className="h-7 min-w-0 flex-1 border-0 px-1 shadow-none focus-visible:ring-0" />
                  <span className="text-muted-foreground">/</span>
                  <Input id="dbp" aria-label="Huyết áp tâm trương" type="number" inputMode="numeric" min="20" max="150" placeholder="--" {...register("dbp")} className="h-7 min-w-0 flex-1 border-0 px-1 shadow-none focus-visible:ring-0" />
                  <span className="shrink-0 text-xs text-muted-foreground">mmHg</span>
                </div>
              </Field>
              <Field id="rr" label="Nhịp thở" error={errorMessage("rr")} warning={rr !== null && (rr < 10 || rr > 30) ? "Nhịp thở ngoài ngưỡng thường gặp." : undefined}>
                <div className="relative"><Input id="rr" type="number" inputMode="numeric" min="5" max="60" placeholder="--" {...register("rr")} className={`${controlClass} pr-24`} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">lần/phút</span></div>
              </Field>
              <Field id="spo2" label="SpO₂" error={errorMessage("spo2")} warning={spo2 !== null && spo2 < 94 ? "SpO₂ thấp — cần đánh giá ngay." : undefined}>
                <div className="relative"><Input id="spo2" type="number" inputMode="decimal" min="50" max="100" step="0.1" placeholder="--" {...register("spo2")} className={`${controlClass} pr-10`} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">%</span></div>
              </Field>
              <Field id="temp" label="Nhiệt độ" error={errorMessage("temp")} warning={temp !== null && (temp < 35 || temp > 39) ? "Nhiệt độ ngoài ngưỡng thường gặp." : undefined}>
                <div className="relative"><Input id="temp" type="number" inputMode="decimal" min="30" max="45" step="0.1" placeholder="--" {...register("temp")} className={`${controlClass} pr-12`} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">°C</span></div>
              </Field>
              <Field id="painScore" label="Mức đau" error={errorMessage("painScore")} warning={painScore !== null && painScore >= 7 ? "Mức đau cao — cần ưu tiên đánh giá." : undefined}>
                <div className="relative"><Input id="painScore" type="number" inputMode="numeric" min="0" max="10" placeholder="--" {...register("painScore")} className={`${controlClass} pr-10`} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">/ 10</span></div>
              </Field>
            </div>
          </Section>

          <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:px-0">
            <Button type="button" variant="ghost" onClick={() => router.back()}>Hủy</Button>
            <Button type="submit" disabled={isSubmitting || !visit}>{isSubmitting ? "Đang phân loại…" : "Tiếp tục phân loại"}</Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
