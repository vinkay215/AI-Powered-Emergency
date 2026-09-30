"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useBeds } from "@/lib/bed-store";
import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, Stethoscope } from "lucide-react";

// Validation schema using Zod
const triageSchema = z.object({
  chiefComplaint: z.string().min(5, "Mô tả triệu chứng phải dài ít nhất 5 ký tự"),
  hr: z.coerce.number().min(30, "Nhịp tim không hợp lệ").max(250, "Nhịp tim không hợp lệ"),
  rr: z.coerce.number().min(5, "Nhịp thở không hợp lệ").max(60, "Nhịp thở không hợp lệ"),
  sbp: z.coerce.number().min(40, "Huyết áp tâm thu không hợp lệ").max(250, "Huyết áp tâm thu không hợp lệ"),
  dbp: z.coerce.number().min(20, "Huyết áp tâm trương không hợp lệ").max(150, "Huyết áp tâm trương không hợp lệ"),
  spo2: z.coerce.number().min(50, "SpO2 không hợp lệ").max(100, "SpO2 tối đa 100%"),
  temp: z.coerce.number().min(30, "Nhiệt độ không hợp lệ").max(45, "Nhiệt độ không hợp lệ"),
});

type TriageFormValues = z.output<typeof triageSchema>;
type TriageFormInput = z.input<typeof triageSchema>;

export default function NurseTriagePage({ params }: { params: Promise<{ stayId: string }> }) {
  const router = useRouter();
  const { stayId } = use(params);
  const { patients } = useBeds();
  
  const patient = patients.find((p) => p.id === stayId);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TriageFormInput, unknown, TriageFormValues>({
    resolver: zodResolver(triageSchema),
    defaultValues: {
      chiefComplaint: patient?.chiefComplaint || "",
      hr: patient?.vitals?.hr || undefined,
      rr: patient?.vitals?.rr || undefined,
      sbp: patient?.vitals?.sbp || undefined,
      dbp: patient?.vitals?.dbp || undefined,
      spo2: patient?.vitals?.spo2 || undefined,
      temp: patient?.vitals?.temp || undefined,
    }
  });

  if (!patient) {
    return (
      <AppShell role="nurse" title="Không tìm thấy" subtitle="">
        <div className="p-8 text-center text-red-500">
          <p>Không tìm thấy ca bệnh này.</p>
        </div>
      </AppShell>
    );
  }

  const onSubmit = async (data: TriageFormValues) => {
    try {
      // Simulate API call to POST /triage
      await new Promise((resolve) => setTimeout(resolve, 800));
      
      toast.success("Đã gửi, AI đang xử lý", {
        description: "Hệ thống đang đánh giá mức độ khẩn cấp (ESI)..."
      });
      
      // Chuyển sang chọn giường song song
      router.push("/nurse/beds");
    } catch (error) {
      toast.error("Lỗi khi gửi dữ liệu Triage");
    }
  };

  return (
    <AppShell
      role="nurse"
      title={`Triage & Sinh hiệu: ${patient.name}`}
      subtitle={`${patient.visitId} · ${patient.age} tuổi · ${patient.sex}`}
    >
      <div className="mb-4">
        <Link href="/nurse/dashboard" className={cn(buttonVariants({ variant: "ghost" }), "pl-0 hover:bg-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại Danh sách
        </Link>
      </div>

      <div className="his-panel mx-auto max-w-2xl p-6">
        <div className="flex items-center gap-3 mb-6 border-b border-[var(--line)] pb-4">
          <div className="bg-[var(--teal)]/10 p-2 rounded-full text-[var(--teal)]">
            <Stethoscope size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[var(--ink)]">Đánh giá sinh hiệu ban đầu</h2>
            <p className="text-sm text-[var(--muted-ink)]">Nhập các chỉ số để hệ thống AI phân loại ESI</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[var(--ink)]">
              Lý do khám / Triệu chứng (Chief Complaint) <span className="text-red-500">*</span>
            </label>
            <textarea
              {...register("chiefComplaint")}
              rows={3}
              className={cn(
                "w-full rounded-lg border p-3 text-sm focus:outline-none focus:ring-2",
                errors.chiefComplaint ? "border-red-500 focus:ring-red-500/20" : "border-[var(--line)] focus:ring-[var(--teal)]/20"
              )}
              placeholder="Ví dụ: Đau ngực trái lan ra tay, khó thở 2 tiếng nay..."
            />
            {errors.chiefComplaint && (
              <p className="text-xs text-red-500">{errors.chiefComplaint.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">Nhịp tim (bpm)</label>
              <input
                type="number"
                {...register("hr")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.hr ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.hr && <p className="text-[10px] text-red-500">{errors.hr.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">Nhịp thở (l/p)</label>
              <input
                type="number"
                {...register("rr")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.rr ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.rr && <p className="text-[10px] text-red-500">{errors.rr.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">SpO2 (%)</label>
              <input
                type="number"
                {...register("spo2")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.spo2 ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.spo2 && <p className="text-[10px] text-red-500">{errors.spo2.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">Huyết áp tâm thu</label>
              <input
                type="number"
                {...register("sbp")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.sbp ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.sbp && <p className="text-[10px] text-red-500">{errors.sbp.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">Huyết áp tâm trương</label>
              <input
                type="number"
                {...register("dbp")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.dbp ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.dbp && <p className="text-[10px] text-red-500">{errors.dbp.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--muted-ink)]">Nhiệt độ (°C)</label>
              <input
                type="number"
                step="0.1"
                {...register("temp")}
                className={cn(
                  "w-full rounded-md border p-2 text-sm",
                  errors.temp ? "border-red-500" : "border-[var(--line)]"
                )}
              />
              {errors.temp && <p className="text-[10px] text-red-500">{errors.temp.message}</p>}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto bg-[var(--teal)] hover:bg-[var(--teal)]/90"
            >
              {isSubmitting ? "Đang gửi..." : "Gửi Triage (AI sẽ phân loại)"}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
