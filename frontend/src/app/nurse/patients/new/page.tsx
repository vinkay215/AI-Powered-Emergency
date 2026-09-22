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

const patientSchema = z.object({
  name: z.string().min(1, "Tên không được để trống"),
  age: z.coerce.number().min(0, "Tuổi không hợp lệ"),
  gender: z.enum(["male", "female"], "Giới tính không hợp lệ"),
  symptoms: z.string().optional(),
});

type PatientFormInput = z.input<typeof patientSchema>;
type PatientForm = z.output<typeof patientSchema>;

export default function NewPatientPage() {
  const router = useRouter();
  const { addPatient } = useBeds();
  const { register, handleSubmit, formState: { errors }, reset } = useForm<PatientFormInput, unknown, PatientForm>({ resolver: zodResolver(patientSchema) });

  const onSubmit = (data: PatientForm) => {
    const result = addPatient({
      name: data.name,
      age: data.age,
      sex: data.gender === "female" ? "F" : "M",
      chiefComplaint: data.symptoms?.trim() || "Chờ điều dưỡng nhập triệu chứng",
      arrivalAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      waitMinutes: 0,
      // Sinh hiệu và AI sẽ được nhập/tính ở bước triage kế tiếp.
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
    <AppShell role="nurse" title="Thêm bệnh nhân mới" subtitle="Điều dưỡng">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-lg mx-auto">
        <div>
          <Label htmlFor="name">Tên bệnh nhân</Label>
          <Input id="name" {...register("name")} />
          {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
        </div>
        <div>
          <Label htmlFor="age">Tuổi</Label>
          <Input id="age" type="number" {...register("age")} />
          {errors.age && <p className="text-sm text-red-500">{errors.age.message}</p>}
        </div>
        <div>
          <Label htmlFor="gender">Giới tính</Label>
          <select id="gender" {...register("gender")} className="border rounded px-2 py-1 w-full">
            <option value="male">Nam</option>
            <option value="female">Nữ</option>
          </select>
          {errors.gender && <p className="text-sm text-red-500">{errors.gender.message}</p>}
        </div>
        <div>
          <Label htmlFor="symptoms">Triệu chứng (tùy chọn)</Label>
          <Input id="symptoms" {...register("symptoms")} />
        </div>
        <div className="flex gap-4">
          <button type="submit" className={cn(buttonVariants({ size: "lg" }))}>Thêm</button>
          <Link href="/nurse/dashboard" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Hủy</Link>
        </div>
      </form>
    </AppShell>
  );
}
