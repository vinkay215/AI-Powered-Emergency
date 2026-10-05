"use client";

import { useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { Save, Sliders, Info, RotateCcw } from "lucide-react";

export default function AdminQueueConfig() {
  const [esiWeight, setEsiWeight] = useState(100);
  const [waitDivisor, setWaitDivisor] = useState(5);
  const [waitThreshold, setWaitThreshold] = useState(30);

  const handleSave = () => {
    toast.success("Đã lưu cấu hình hàng đợi", {
      description: "Priority Score sẽ được áp dụng cho toàn bộ ca bệnh hiện thời.",
    });
  };

  const handleReset = () => {
    setEsiWeight(100);
    setWaitDivisor(5);
    setWaitThreshold(30);
    toast.info("Đã khôi phục tham số mặc định");
  };

  return (
    <AppShell
      role="admin"
      title="Cấu hình thuật toán hàng đợi (Queue Configuration)"
      subtitle="Tinh chỉnh tham số và trọng số tính toán điểm ưu tiên lâm sàng"
      headerActions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-1.5">
            <RotateCcw className="size-3.5" />
            Mặc định
          </Button>
          <Button size="sm" onClick={handleSave} className="gap-1.5">
            <Save className="size-3.5" />
            Lưu thay đổi
          </Button>
        </div>
      }
    >
      <div className="max-w-3xl space-y-6">
        <Alert className="bg-primary/5 border-primary/20">
          <Info className="size-4 text-primary" />
          <AlertTitle className="font-semibold text-primary">Công thức tính điểm ưu tiên (Priority Score)</AlertTitle>
          <AlertDescription className="text-sm mt-1">
            <code>Priority Score = (6 - ESI) × ESI_WEIGHT + (Thời gian chờ / WAIT_DIVISOR)</code>
            <br />
            Điểm càng cao thì bệnh nhân càng được xếp lên đầu danh sách khám của bác sĩ.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sliders className="size-4 text-primary" />
              Tham số điều chỉnh
            </CardTitle>
            <CardDescription>
              Thay đổi tác động giữa mức độ nghiêm trọng ESI và thời gian bệnh nhân phải chờ
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="esiWeight">ESI_WEIGHT (Trọng số phân loại ESI)</Label>
              <Input
                id="esiWeight"
                type="number"
                value={esiWeight}
                onChange={(e) => setEsiWeight(Number(e.target.value))}
                min={10}
                max={500}
              />
              <p className="text-xs text-muted-foreground">
                Mức ảnh hưởng của phân cấp ESI lên tổng điểm (Mặc định: 100). Trọng số càng cao càng bảo đảm ca nặng được ưu tiên bất kể thời gian chờ.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="waitDivisor">WAIT_DIVISOR (Hệ số quy đổi thời gian chờ)</Label>
              <Input
                id="waitDivisor"
                type="number"
                value={waitDivisor}
                onChange={(e) => setWaitDivisor(Number(e.target.value))}
                min={1}
                max={60}
              />
              <p className="text-xs text-muted-foreground">
                Số phút chờ cần thiết để cộng thêm 1 điểm ưu tiên (Mặc định: 5 phút).
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="waitThreshold">Ngưỡng cảnh báo chờ lâu (Phút)</Label>
              <Input
                id="waitThreshold"
                type="number"
                value={waitThreshold}
                onChange={(e) => setWaitThreshold(Number(e.target.value))}
                min={10}
                max={120}
              />
              <p className="text-xs text-muted-foreground">
                Khi bệnh nhân vượt quá số phút này, hệ thống sẽ kích hoạt cảnh báo vàng trên màn hình của Quản lý và Điều dưỡng.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
