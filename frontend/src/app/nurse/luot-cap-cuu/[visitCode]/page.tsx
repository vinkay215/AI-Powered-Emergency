"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getEdVisitByReference, getPatient, type EdVisit, type Patient } from "@/services/api";

const SEX_LABELS: Record<string, string> = {
  male: "Nam",
  female: "Nữ",
  other: "Khác",
  unknown: "Chưa rõ",
};

export default function NurseEmergencyVisitPage({ params }: { params: Promise<{ visitCode: string }> }) {
  const { visitCode } = use(params);
  const router = useRouter();
  const [visit, setVisit] = useState<EdVisit | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void getEdVisitByReference(visitCode)
      .then(async (loadedVisit) => {
        if (cancelled) return;
        setVisit(loadedVisit);
        if (loadedVisit.visit_code !== visitCode) {
          router.replace(`/nurse/luot-cap-cuu/${encodeURIComponent(loadedVisit.visit_code)}`);
        }
        const loadedPatient = await getPatient(loadedVisit.patient_id);
        if (!cancelled) setPatient(loadedPatient);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Không thể tải lượt cấp cứu");
      });
    return () => { cancelled = true; };
  }, [router, visitCode]);

  return (
    <AppShell role="nurse" title="Lượt cấp cứu">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/nurse/hang-doi"><ArrowLeft className="size-4" />Hàng đợi</Link>
        </Button>
        <Card>
          <CardHeader>
            <CardTitle>{visit?.visit_code ?? "Đang tải lượt cấp cứu…"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {error ? (
              <p role="alert" className="text-sm text-destructive">{error}</p>
            ) : (
              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div><p className="text-xs text-muted-foreground">Bệnh nhân</p><p className="font-medium">{patient?.full_name ?? "Chưa xác định danh tính"}</p></div>
                <div><p className="text-xs text-muted-foreground">Mã bệnh nhân</p><p className="font-medium">{patient?.patient_code ?? "—"}</p></div>
                <div><p className="text-xs text-muted-foreground">Giới tính</p><p className="font-medium">{SEX_LABELS[patient?.biological_sex ?? "unknown"]}</p></div>
                <div><p className="text-xs text-muted-foreground">Thời gian đến</p><p className="font-medium">{visit ? new Date(visit.arrived_at).toLocaleString("vi-VN") : "—"}</p></div>
                <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Lý do vào viện</p><p className="font-medium">{visit?.chief_complaint ?? "Chưa ghi nhận"}</p></div>
              </div>
            )}
            {visit && (
              <div className="flex justify-end border-t pt-4">
                <Button asChild>
                  <Link href={`/nurse/phan-loai/${encodeURIComponent(visit.visit_code)}`}><ClipboardCheck className="size-4" />Đánh giá Triage</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
