"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";

const patientSchema = z.object({
  name: z.string().min(1, "Tên không được để trống"),
  age: z.coerce.number().min(0, "Tuổi không hợp lệ"),
  gender: z.enum(["male", "female"]),
  symptoms: z.string().optional(),
});

type PatientFormInput = z.input<typeof patientSchema>;
type PatientForm = z.output<typeof patientSchema>;

export default function NewPatientPage() {
  const router = useRouter();
  const { addPatient } = useBeds();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<PatientFormInput, unknown, PatientForm>({
    resolver: zodResolver(patientSchema),
  });

  const onSubmit = (data: PatientForm) => {
    const result = addPatient({
      name: data.name,
      age: data.age,
      sex: data.gender === "female" ? "F" : "M",
      chiefComplaint:
        data.symptoms?.trim() || "Chờ điều dưỡng nhập triệu chứng",
      arrivalAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      waitMinutes: 0,
      vitals: { hr: 0, rr: 0, sbp: 0, dbp: 0, spo2: 0, temp: 0 },
      aiEsi: 5,
      aiConfidence: 0,
      shap: [],
    });
    if (result.ok && result.patientId) {
      toast.success("Thêm bệnh nhân thành công — chuyển sang bước triage");
      reset();
      router.push(`/nurse/ed-stays/${result.patientId}/triage`);
    } else {
      toast.error(result.error ?? "Lỗi khi thêm bệnh nhân");
    }
  };

  return (
    <AppShell
      role="nurse"
      title="Tiếp nhận mới"
      subtitle="Điều dưỡng · Hồ sơ bệnh nhân"
    >
      <PageHeader
        title="Thông tin bệnh nhân"
        subtitle="Sau khi lưu sẽ chuyển sang form triage"
      />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="his-panel max-w-lg space-y-4 p-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor="name">Họ tên</Label>
          <Input id="name" {...register("name")} className="h-9" />
          {errors.name ? (
            <p className="text-xs text-[var(--urgent)]">{errors.name.message}</p>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="age">Tuổi</Label>
            <Input id="age" type="number" {...register("age")} className="h-9" />
            {errors.age ? (
              <p className="text-xs text-[var(--urgent)]">{errors.age.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gender">Giới tính</Label>
            <select
              id="gender"
              {...register("gender")}
              className="h-9 w-full rounded-md border border-[var(--line)] bg-white px-2 text-sm"
            >
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="symptoms">Triệu chứng (tùy chọn)</Label>
          <Input id="symptoms" {...register("symptoms")} className="h-9" />
        </div>
        <div className="flex gap-2 border-t border-[var(--line)] pt-4">
          <button type="submit" className={cn(buttonVariants({ size: "sm" }))}>
            Lưu & triage
          </button>
          <Link
            href="/nurse/dashboard"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Hủy
          </Link>
        </div>
      </form>
    </AppShell>
  );
}
