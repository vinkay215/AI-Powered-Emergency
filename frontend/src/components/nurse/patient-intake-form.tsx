"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { submitPatientIntake, TriagePrediction } from "@/services/api";
import { patientIntakeSchema, PatientIntakeFormValues } from "@/lib/triage-schema";
import { ShapExplanation } from "./shap-explanation";

export function PatientIntakeForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [prediction, setPrediction] = useState<TriagePrediction | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    resolver: zodResolver(patientIntakeSchema),
    defaultValues: {
      name: "",
      age: undefined,
      gender: undefined,
      arrivalTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      chiefComplaint: "",
      heartRate: undefined,
      respiratoryRate: undefined,
      spo2: undefined,
      systolicBp: undefined,
      diastolicBp: undefined,
      temperature: undefined,
      painScore: undefined,
      mentalStatus: undefined,
      medicalHistory: "",
    },
  });

  const onSubmit = async (data: PatientIntakeFormValues) => {
    setIsSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    setPrediction(null);

    try {
      const result = await submitPatientIntake(data);
      if (result.success) {
        setSuccessMsg(result.message);
        if (result.prediction) {
          setPrediction(result.prediction);
        }
        // reset(); // Optionally reset form on success
      } else {
        setErrorMsg("Có lỗi xảy ra: " + result.message);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6"
      aria-busy={isSubmitting}
    >
      {/* ── AI Inference Loading Banner ── */}
      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3"
        >
          <Loader2 className="size-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">
              Đang gửi tới AI Triage&hellip;
            </p>
            <p className="text-xs text-muted-foreground">
              Hệ thống đang xử lý dữ liệu và chờ kết quả từ mô hình AI. Vui lòng không đóng trang.
            </p>
          </div>
        </div>
      )}

      {successMsg && (
        <div
          className={`rounded-xl p-4 border ${
            prediction
              ? "bg-green-50 text-green-800 border-green-200"
              : "bg-amber-50 text-amber-800 border-amber-200"
          }`}
        >
          <p className="font-medium">{successMsg}</p>
          {prediction && (
            <div className="mt-2 text-sm">
              <p>Mức ESI dự đoán: <span className="font-bold text-lg">{prediction.esiLevel}</span></p>
              <p>Độ tin cậy: {(prediction.confidence * 100).toFixed(1)}%</p>
            </div>
          )}
        </div>
      )}

      {/* ── SHAP Explanation ── */}
      {prediction?.xaiExplanation && (
        <ShapExplanation
          xaiExplanation={prediction.xaiExplanation}
          predictedEsi={prediction.esiLevel}
          confidence={prediction.confidence}
        />
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 p-4 text-red-800 border border-red-200">
          {errorMsg}
        </div>
      )}

      {/* Form fields are wrapped in a fieldset so they can all be disabled at once */}
      <fieldset disabled={isSubmitting} className="space-y-6 border-none p-0">
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-foreground">Họ và tên <span className="text-red-500">*</span></Label>
          <Input id="name" {...register("name")} placeholder="Nguyễn Văn A" className="min-h-11 bg-white" />
          {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="age" className="text-foreground">Tuổi <span className="text-red-500">*</span></Label>
          <Input id="age" type="number" {...register("age")} placeholder="Ví dụ: 67" className="min-h-11 bg-white" />
          {errors.age && <p className="text-sm text-red-500">{errors.age.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="gender" className="text-foreground">Giới tính <span className="text-red-500">*</span></Label>
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <CustomSelect
                id="gender"
                value={field.value ?? ""}
                onValueChange={field.onChange}
                placeholder="Chọn giới tính"
                options={[
                  { value: "Nam", label: "Nam" },
                  { value: "Nữ", label: "Nữ" },
                ]}
              />
            )}
          />
          {errors.gender && <p className="text-sm text-red-500">{errors.gender.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="arrivalTime" className="text-foreground">Thời gian đến <span className="text-red-500">*</span></Label>
          <Input id="arrivalTime" {...register("arrivalTime")} placeholder="08:52" className="min-h-11 bg-white" />
          {errors.arrivalTime && <p className="text-sm text-red-500">{errors.arrivalTime.message}</p>}
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <Label htmlFor="chiefComplaint" className="text-foreground">Lý do đến khám <span className="text-red-500">*</span></Label>
          <Input id="chiefComplaint" {...register("chiefComplaint")} placeholder="Đau ngực, khó thở, sốt..." className="min-h-11 bg-white" />
          {errors.chiefComplaint && <p className="text-sm text-red-500">{errors.chiefComplaint.message}</p>}
        </div>
      </div>

      <h3 className="mt-5 mb-3 text-sm font-semibold uppercase tracking-wide text-primary sm:mt-6">
        Sinh hiệu (Vital Signs)
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="heartRate" className="text-foreground">HR (bpm)</Label>
          <Input id="heartRate" type="number" {...register("heartRate")} placeholder="Ví dụ: 118" className="min-h-11 bg-white" />
          {errors.heartRate && <p className="text-sm text-red-500">{errors.heartRate.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="respiratoryRate" className="text-foreground">RR (/phút)</Label>
          <Input id="respiratoryRate" type="number" {...register("respiratoryRate")} placeholder="Ví dụ: 28" className="min-h-11 bg-white" />
          {errors.respiratoryRate && <p className="text-sm text-red-500">{errors.respiratoryRate.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="spo2" className="text-foreground">SpO₂ (%)</Label>
          <Input id="spo2" type="number" {...register("spo2")} placeholder="Ví dụ: 89" className="min-h-11 bg-white" />
          {errors.spo2 && <p className="text-sm text-red-500">{errors.spo2.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="systolicBp" className="text-foreground">SBP (Huyết áp tâm thu)</Label>
          <Input id="systolicBp" type="number" {...register("systolicBp")} placeholder="Ví dụ: 120" className="min-h-11 bg-white" />
          {errors.systolicBp && <p className="text-sm text-red-500">{errors.systolicBp.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="diastolicBp" className="text-foreground">DBP (Huyết áp tâm trương)</Label>
          <Input id="diastolicBp" type="number" {...register("diastolicBp")} placeholder="Ví dụ: 80" className="min-h-11 bg-white" />
          {errors.diastolicBp && <p className="text-sm text-red-500">{errors.diastolicBp.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="temperature" className="text-foreground">Nhiệt độ (°C)</Label>
          <Input id="temperature" type="number" step="0.1" {...register("temperature")} placeholder="Ví dụ: 37.1" className="min-h-11 bg-white" />
          {errors.temperature && <p className="text-sm text-red-500">{errors.temperature.message}</p>}
        </div>
      </div>

      <h3 className="mt-5 mb-3 text-sm font-semibold uppercase tracking-wide text-primary sm:mt-6">
        Thông tin y khoa bổ sung
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="painScore" className="text-foreground">Mức độ đau (0-10)</Label>
          <Input id="painScore" type="number" {...register("painScore")} placeholder="Ví dụ: 5" className="min-h-11 bg-white" />
          {errors.painScore && <p className="text-sm text-red-500">{errors.painScore.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mentalStatus" className="text-foreground">Tình trạng ý thức</Label>
          <Controller
            name="mentalStatus"
            control={control}
            render={({ field }) => (
              <CustomSelect
                id="mentalStatus"
                value={field.value ?? ""}
                onValueChange={field.onChange}
                placeholder="Chọn tình trạng"
                options={[
                  { value: "", label: "Chọn tình trạng" },
                  { value: "Tỉnh táo", label: "Tỉnh táo" },
                  { value: "Lơ mơ", label: "Lơ mơ" },
                  { value: "Hôn mê", label: "Hôn mê" },
                  { value: "Kích thích", label: "Kích thích" },
                ]}
              />
            )}
          />
          {errors.mentalStatus && <p className="text-sm text-red-500">{errors.mentalStatus.message}</p>}
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label htmlFor="medicalHistory" className="text-foreground">Tiền sử bệnh lý (Medical History)</Label>
          <Input id="medicalHistory" {...register("medicalHistory")} placeholder="Tăng huyết áp, Đái tháo đường..." className="min-h-11 bg-white" />
          {errors.medicalHistory && <p className="text-sm text-red-500">{errors.medicalHistory.message}</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap">
        <Button 
          type="submit" 
          size="lg" 
          className="min-h-11 w-full touch-manipulation sm:w-auto"
          disabled={isSubmitting}
          aria-disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
              Đang xử lý AI&hellip;
            </>
          ) : (
            "Gửi triage AI"
          )}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-11 w-full touch-manipulation sm:w-auto"
          onClick={() => reset()}
          disabled={isSubmitting}
          aria-disabled={isSubmitting}
        >
          Làm mới
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
