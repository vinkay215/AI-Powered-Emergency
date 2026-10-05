"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Brain,
  ShieldCheck,
  AlertTriangle,
  Activity,
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  Cpu,
} from "lucide-react";
import Link from "next/link";

const SAFETY_SIGNALS = [
  { feature: "Sinh hiệu", desc: "SpO₂, huyết áp, nhịp tim, nhịp thở và nhiệt độ được gửi trong input snapshot của từng ca." },
  { feature: "Triệu chứng đã chuẩn hoá", desc: "Các triệu chứng nguy cơ được backend dùng để tạo mức ESI và phần giải thích XAI." },
  { feature: "Độ tin cậy và xác suất", desc: "Kết quả hiển thị đúng confidence và class probabilities trả về từ prediction API." },
  { feature: "Yếu tố đóng góp", desc: "SHAP/top contributing factors chỉ xuất hiện sau khi backend hoàn tất inference cho ca bệnh." },
];

export default function DoctorAiOverviewPage() {
  return (
    <AppShell
      role="doctor"
      title="Trung tâm hỗ trợ quyết định lâm sàng AI & XAI"
      subtitle="Giải thích đặc trưng lâm sàng, độ tin cậy và cơ chế kiểm soát của Bác sĩ"
      headerActions={
        <Button asChild size="sm" className="gap-2">
          <Link href="/doctor/bang-dieu-khien">
            <Activity className="size-4" />
            Hàng đợi khám lâm sàng
          </Link>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Core Principles Alert */}
        <Alert className="border-primary/30 bg-primary/5">
          <Info className="size-4 text-primary" />
          <AlertTitle className="font-semibold text-primary">
            Nguyên tắc an toàn y tế bắt buộc
          </AlertTitle>
          <AlertDescription className="text-sm mt-1">
            Mô hình AI chỉ mang tính chất <strong>khuyến nghị trợ giúp quyết định (Clinical Decision Support)</strong>.
            Bác sĩ điều trị là người nắm giữ quyền quyết định ESI cuối cùng và có toàn quyền Override khuyến nghị của AI
            với lý do ghi nhận trong hồ sơ ca bệnh.
          </AlertDescription>
        </Alert>

        {/* Model Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Mô hình suy luận hoạt động
              </CardTitle>
              <Cpu className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
                <div className="text-xl font-bold font-mono">Rule-based engine</div>
              <div className="flex items-center gap-1.5 mt-2">
                <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                  <CheckCircle2 className="size-3 mr-1 inline" />
                  Đang hoạt động
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Phương pháp giải thích (XAI)
              </CardTitle>
              <Sparkles className="size-4 text-amber-500" />
            </CardHeader>
            <CardContent>
                <div className="text-xl font-bold font-mono">XAI per assessment</div>
              <p className="text-xs text-muted-foreground mt-2">
                Phân tích đóng góp cục bộ (Local Feature Contribution) cho từng ca bệnh
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Cơ chế Fallback dự phòng
              </CardTitle>
              <ShieldCheck className="size-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">Safety fallback</div>
              <p className="text-xs text-muted-foreground mt-2">
                Tự động kích hoạt các ngưỡng an toàn sinh hiệu khi AI timeout hoặc tải cao
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Top Clinical Features in AI Inference */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="size-5 text-primary" />
              Dữ liệu được dùng để giải thích từng ca bệnh
            </CardTitle>
            <CardDescription>
              Không hiển thị trọng số mẫu. Các yếu tố và giá trị phải lấy từ prediction thực tế của backend.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {SAFETY_SIGNALS.map((item) => (
                <div
                  key={item.feature}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg border bg-card/60 gap-2"
                >
                  <div className="space-y-1">
                    <div className="font-medium text-sm">{item.feature}</div>
                    <div className="text-xs text-muted-foreground">{item.desc}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="secondary">Backend data</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
