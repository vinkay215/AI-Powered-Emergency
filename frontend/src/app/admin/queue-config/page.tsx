"use client";

import { useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Save } from "lucide-react";

export default function AdminQueueConfig() {
  const [esiWeight, setEsiWeight] = useState(100);
  const [waitDivisor, setWaitDivisor] = useState(5);
  const [waitThreshold, setWaitThreshold] = useState(30);

  const handleSave = () => {
    // In a real app this would POST to /api/queue-config
    toast.success("Đã lưu cấu hình hàng đợi", {
      description: "Priority Score sẽ được tính toán lại ngay lập tức."
    });
  };

  return (
    <AppShell
      role="admin"
      title="Cấu hình Hàng đợi (Queue Config)"
      subtitle="Quản trị · Tinh chỉnh công thức tính Priority Score"
    >
      <div className="max-w-2xl mt-6 rounded-2xl border border-[var(--line)] bg-white/90 p-6 shadow-sm">
        <h2 className="text-xl font-bold text-[var(--ink)] mb-4">Tham số Tính toán Priority Score</h2>
        <p className="text-sm text-[var(--muted-ink)] mb-6">
          Công thức hiện tại: <code>Priority = (6 - ESI) * ESI_WEIGHT + (WaitTime / WAIT_DIVISOR)</code>
        </p>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-[var(--ink)] mb-2">
              ESI_WEIGHT (Trọng số mức độ ưu tiên ESI)
            </label>
            <input 
              type="number" 
              value={esiWeight}
              onChange={(e) => setEsiWeight(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--line)] p-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--teal)]"
            />
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Ảnh hưởng của ESI lên tổng điểm (Mặc định: 100)
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--ink)] mb-2">
              WAIT_DIVISOR (Hệ số quy đổi thời gian)
            </label>
            <input 
              type="number" 
              value={waitDivisor}
              onChange={(e) => setWaitDivisor(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--line)] p-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--teal)]"
            />
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Thời gian chờ chia cho hằng số này để ra điểm cộng thêm (Mặc định: 5)
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--ink)] mb-2">
              WAIT_THRESHOLD_MINUTES (Ngưỡng cảnh báo chờ)
            </label>
            <input 
              type="number" 
              value={waitThreshold}
              onChange={(e) => setWaitThreshold(Number(e.target.value))}
              className="w-full rounded-md border border-[var(--line)] p-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--teal)]"
            />
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Cảnh báo khi bệnh nhân phải chờ quá số phút này (Mặc định: 30)
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--line)]">
            <Button onClick={handleSave} className="bg-[var(--teal)] hover:bg-[var(--teal)]/90">
              <Save className="mr-2 h-4 w-4" />
              Lưu Cấu Hình
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
