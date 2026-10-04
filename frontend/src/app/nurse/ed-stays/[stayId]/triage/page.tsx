"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EsiBadge } from "@/components/esi-badge";
import { toast } from "sonner";
import { ArrowLeft, Stethoscope, Sparkles, Brain, ArrowRight } from "lucide-react";
import { createTriageAssessment, getEdVisit, requestEsiPrediction, type EdVisit } from "@/services/api";
import type { EsiLevel } from "@/types";

const triageSchema = z.object({
  chiefComplaint: z.string().min(5, "Mô tả triệu chứng phải dài ít nhất 5 ký tự"),
  symptomDescription: z.string().optional(),
  medicalHistory: z.string().optional(),
  hr: z.coerce.number().min(30, "Nhịp tim phải từ 30-250 bpm").max(250, "Nhịp tim không hợp lệ"),
  rr: z.coerce.number().min(5, "Nhịp thở phải từ 5-60 l/p").max(60, "Nhịp thở không hợp lệ"),
  sbp: z.coerce.number().min(40, "Huyết áp tâm thu phải từ 40-250 mmHg").max(250, "Huyết áp không hợp lệ"),
  dbp: z.coerce.number().min(20, "Huyết áp tâm trương phải từ 20-150 mmHg").max(150, "Huyết áp không hợp lệ"),
  spo2: z.coerce.number().min(50, "SpO2 tối thiểu 50%").max(100, "SpO2 tối đa 100%"),
  temp: z.coerce.number().min(30, "Nhiệt độ phải từ 30-45 °C").max(45, "Nhiệt độ không hợp lệ"),
  painScore: z.coerce.number().min(0, "Điểm đau từ 0-10").max(10, "Điểm đau từ 0-10").default(0),
});

type TriageFormInput = z.input<typeof triageSchema>;
type TriageFormValues = z.output<typeof triageSchema>;

export default function NurseTriagePage({ params }: { params: Promise<{ stayId: string }> }) {
  const router = useRouter();
  const { stayId } = use(params);
  const [visit, setVisit] = useState<EdVisit | null>(null);
  useEffect(() => {
    void getEdVisit(stayId).then(setVisit).catch(() => setVisit(null));
  }, [stayId]);

  const [aiResult, setAiResult] = useState<{
    esi: number;
    confidence: number;
    modelVersion: string;
    explanation?: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TriageFormInput, undefined, TriageFormValues>({
    resolver: zodResolver(triageSchema),
    defaultValues: {
      chiefComplaint: "",
      symptomDescription: "",
      medicalHistory: "",
      hr: 80,
      rr: 18,
      sbp: 120,
      dbp: 80,
      spo2: 98,
      temp: 37.0,
      painScore: 0,
    },
  });

  const onSubmit = async (values: TriageFormValues) => {
    try {
      const now = new Date().toISOString();
      const assessment = await createTriageAssessment(stayId, {
        chief_complaint: values.chiefComplaint,
        symptom_description: values.symptomDescription || values.chiefComplaint,
        medical_history: values.medicalHistory || "Chưa ghi nhận tiền sử bất thường",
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
        explanation: `Đã phân tích dữ liệu sinh hiệu và triệu chứng từ lượt khám ${stayId}.`,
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
      title={`Đánh giá Triage lượt khám ${visit?.visit_code ?? stayId}`}
      subtitle={`Mã lượt khám: ${visit?.visit_code ?? stayId}`}
      headerActions={
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href="/nurse/queue">
            <ArrowLeft className="size-3.5" />
            Hàng đợi
          </Link>
        </Button>
      }
    >
      <div className="max-w-3xl mx-auto space-y-6">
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
                  <Link href="/nurse/beds">
                    Điều phối giường
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/nurse/queue">
                    Về hàng đợi chờ khám
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Triage Intake Form */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
                <Stethoscope className="size-5" />
              </div>
              <div>
                <CardTitle>Đánh giá Triệu chứng & Sinh hiệu ban đầu</CardTitle>
                <CardDescription>
                  Nhập các chỉ số lâm sàng theo chuẩn cấp cứu để hệ thống AI tính toán ESI
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="chiefComplaint">
                  Lý do vào viện / Triệu chứng chính (Chief Complaint) <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="chiefComplaint"
                  {...register("chiefComplaint")}
                  rows={3}
                  placeholder="Ví dụ: Đau tức ngực trái lan ra tay trái, vã mồ hôi, khó thở 2 tiếng nay..."
                />
                {errors.chiefComplaint && (
                  <p className="text-xs text-destructive">{errors.chiefComplaint.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="symptomDescription">Mô tả chi tiết triệu chứng</Label>
                  <Input
                    id="symptomDescription"
                    {...register("symptomDescription")}
                    placeholder="Thời điểm khởi phát, tính chất cơn đau..."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="medicalHistory">Tiền sử bệnh & Dị ứng</Label>
                  <Input
                    id="medicalHistory"
                    {...register("medicalHistory")}
                    placeholder="Tăng huyết áp, Đái tháo đường, Dị ứng Penicillin..."
                  />
                </div>
              </div>

              {/* 6 Vital Signs */}
              <div className="pt-2">
                <h3 className="text-sm font-semibold mb-3">6 Chỉ số Sinh hiệu Lâm sàng (Vital Signs)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="hr" className="text-xs">Nhịp tim (HR bpm)</Label>
                    <Input id="hr" type="number" {...register("hr")} />
                    {errors.hr && <p className="text-[11px] text-destructive">{errors.hr.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="rr" className="text-xs">Nhịp thở (RR l/p)</Label>
                    <Input id="rr" type="number" {...register("rr")} />
                    {errors.rr && <p className="text-[11px] text-destructive">{errors.rr.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="spo2" className="text-xs">SpO2 (%)</Label>
                    <Input id="spo2" type="number" {...register("spo2")} />
                    {errors.spo2 && <p className="text-[11px] text-destructive">{errors.spo2.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sbp" className="text-xs">Huyết áp tâm thu (mmHg)</Label>
                    <Input id="sbp" type="number" {...register("sbp")} />
                    {errors.sbp && <p className="text-[11px] text-destructive">{errors.sbp.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dbp" className="text-xs">Huyết áp tâm trương (mmHg)</Label>
                    <Input id="dbp" type="number" {...register("dbp")} />
                    {errors.dbp && <p className="text-[11px] text-destructive">{errors.dbp.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="temp" className="text-xs">Thân nhiệt (°C)</Label>
                    <Input id="temp" type="number" step="0.1" {...register("temp")} />
                    {errors.temp && <p className="text-[11px] text-destructive">{errors.temp.message}</p>}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 max-w-[200px]">
                  <Label htmlFor="painScore" className="text-xs">Thang điểm đau (0 - 10)</Label>
                  <Input id="painScore" type="number" min={0} max={10} {...register("painScore")} />
                  {errors.painScore && <p className="text-[11px] text-destructive">{errors.painScore.message}</p>}
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t">
                <Button type="button" variant="outline" onClick={() => router.back()}>
                  Hủy bỏ
                </Button>
                <Button type="submit" disabled={isSubmitting} className="gap-2">
                  <Sparkles className="size-4" />
                  {isSubmitting ? "Đang gửi & phân loại..." : "Gửi dữ liệu & Phân loại AI"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
