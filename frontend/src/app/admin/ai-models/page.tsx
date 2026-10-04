"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Brain, CheckCircle2, Cpu, GitBranch, Layers, ShieldCheck, Sparkles } from "lucide-react";

interface ModelInfo {
  id: string;
  name: string;
  version: string;
  algorithm: string;
  dataset: string;
  status: "active" | "validated" | "draft" | "retired";
  accuracy: string;
  activatedAt: string;
  description: string;
}

const REGISTERED_MODELS: ModelInfo[] = [
  {
    id: "1",
    name: "esi-clinical-xgboost",
    version: "1.0.0",
    algorithm: "XGBoost Classifier + TreeSHAP",
    dataset: "ED Research 18-Table Benchmark (MIMIC-IV ED adaptation)",
    status: "active",
    accuracy: "91.4% Top-1 ESI Accuracy",
    activatedAt: "2026-09-15",
    description: "Mô hình chính phục vụ dự đoán ESI 1-5 và giải thích SHAP feature contributions theo thời gian thực.",
  },
  {
    id: "2",
    name: "triage-rule-fallback",
    version: "2.1.0",
    algorithm: "Clinical Deterministic Rule Engine",
    dataset: "Emergency Severity Index Handbook v4 Guidelines",
    status: "validated",
    accuracy: "100% Deterministic Safety Bound",
    activatedAt: "2026-08-01",
    description: "Động cơ quy tắc lâm sàng dự phòng tự động kích hoạt khi mô hình học máy ngoại tuyến hoặc dữ liệu biên.",
  },
  {
    id: "3",
    name: "esi-lightgbm-candidate",
    version: "1.2.0-rc1",
    algorithm: "LightGBM + Optuna HP",
    dataset: "Extended Multi-Center ED Dataset (v2)",
    status: "draft",
    accuracy: "92.8% Cross-Validation",
    activatedAt: "Chưa kích hoạt",
    description: "Mô hình ứng viên Sprint 4 đang trong quá trình nghiệm thu lâm sàng (Clinical Validation Sandbox).",
  },
];

export default function AdminAiModelsPage() {
  return (
    <AppShell role="admin" title="Quản lý Mô hình AI & XAI">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Mô hình phân loại ESI & Trí tuệ nhân tạo giải thích được (XAI)</h2>
          <p className="text-sm text-muted-foreground">
            Theo dõi phiên bản mô hình, độ chính xác, quy tắc an toàn dự phòng và giải thích đóng góp đặc trưng SHAP
          </p>
        </div>

        {/* Highlight Active Model */}
        <Card className="border-primary/40 bg-gradient-to-r from-primary/5 via-transparent to-transparent">
          <CardHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Brain className="size-5" />
                </div>
                <div>
                  <CardTitle className="text-base">Mô hình đang vận hành (Active Model)</CardTitle>
                  <CardDescription>Phiên bản đang phục vụ trực tiếp cho Nurse & Doctor</CardDescription>
                </div>
              </div>
              <Badge className="w-fit bg-emerald-600 hover:bg-emerald-700">
                <CheckCircle2 className="size-3 mr-1" />
                Đang trực tuyến (Active)
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3 text-sm">
              <div className="rounded-lg border p-3 bg-card">
                <span className="text-xs text-muted-foreground block">Tên & Phiên bản</span>
                <span className="font-semibold font-mono">esi-clinical-xgboost v1.0.0</span>
              </div>
              <div className="rounded-lg border p-3 bg-card">
                <span className="text-xs text-muted-foreground block">Thuật toán suy luận</span>
                <span className="font-semibold">XGBoost + SHAP Explainer</span>
              </div>
              <div className="rounded-lg border p-3 bg-card">
                <span className="text-xs text-muted-foreground block">Thời gian phản hồi (Latency)</span>
                <span className="font-semibold text-emerald-600">~15ms (Sub-second)</span>
              </div>
            </div>
            <div className="rounded-lg border p-3.5 bg-muted/40 text-xs text-muted-foreground space-y-1">
              <div className="font-medium text-foreground flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-primary" />
                Nguyên tắc An toàn Lâm sàng (Clinical Safety Bound):
              </div>
              <p>
                1. Mọi kết quả dự đoán của AI là <strong>gợi ý trợ giúp (Recommendation)</strong> và không bao giờ tự động ra quyết định cuối cùng.
              </p>
              <p>
                2. Bác sĩ điều trị bắt buộc phải <strong>Xác nhận (Confirm)</strong> hoặc <strong>Ghi đè (Override)</strong> có lý do lưu vết trước khi chuyển bệnh nhân tiếp theo.
              </p>
              <p>
                3. Tự động chuyển mạch an toàn sang <code>RuleBasedTriageEngine</code> nếu dịch vụ AI mất kết nối hoặc sinh hiệu ở ngưỡng nguy hiểm (Critical).
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Model Registry Table */}
        <Card>
          <CardHeader>
            <CardTitle>Danh mục mô hình đã đăng ký (Model Registry)</CardTitle>
            <CardDescription>
              Quản lý metadata, dataset huấn luyện và trạng thái kiểm định
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên mô hình</TableHead>
                    <TableHead>Phiên bản</TableHead>
                    <TableHead>Thuật toán</TableHead>
                    <TableHead>Hiệu năng kiểm thử</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Ngày kích hoạt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {REGISTERED_MODELS.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-semibold font-mono text-xs">{m.name}</TableCell>
                      <TableCell className="font-mono text-xs">{m.version}</TableCell>
                      <TableCell className="text-xs">{m.algorithm}</TableCell>
                      <TableCell className="text-xs font-medium text-emerald-600">{m.accuracy}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            m.status === "active"
                              ? "default"
                              : m.status === "validated"
                                ? "secondary"
                                : "outline"
                          }
                          className="text-xs"
                        >
                          {m.status === "active"
                            ? "Active"
                            : m.status === "validated"
                              ? "Dự phòng"
                              : "Bản nháp"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{m.activatedAt}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
