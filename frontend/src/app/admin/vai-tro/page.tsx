"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Check, Shield, ShieldAlert, ShieldCheck, X } from "lucide-react";

interface PermissionRow {
  code: string;
  name: string;
  module: string;
  admin: boolean;
  doctor: boolean;
  manager: boolean;
  nurse: boolean;
}

const PERMISSION_MATRIX: PermissionRow[] = [
  {
    code: "patient.create",
    name: "Tiếp nhận bệnh nhân mới",
    module: "Bệnh nhân",
    admin: true,
    doctor: true,
    manager: false,
    nurse: true,
  },
  {
    code: "patient.read",
    name: "Tra cứu & xem hồ sơ ca bệnh",
    module: "Bệnh nhân",
    admin: true,
    doctor: true,
    manager: true,
    nurse: true,
  },
  {
    code: "triage.create",
    name: "Nhập sinh hiệu & thực hiện Triage",
    module: "Phân loại ESI",
    admin: false,
    doctor: true,
    manager: false,
    nurse: true,
  },
  {
    code: "ai.inference",
    name: "Kích hoạt mô hình AI dự đoán ESI",
    module: "AI / XAI",
    admin: false,
    doctor: true,
    manager: false,
    nurse: true,
  },
  {
    code: "triage.override",
    name: "Bác sĩ xác nhận hoặc Override ESI",
    module: "Phân loại ESI",
    admin: false,
    doctor: true,
    manager: false,
    nurse: false,
  },
  {
    code: "bed.assign",
    name: "Chỉ định giường điều trị",
    module: "Quản lý giường",
    admin: true,
    doctor: true,
    manager: false,
    nurse: false,
  },
  {
    code: "bed.update_status",
    name: "Cập nhật dọn dẹp / bảo trì giường",
    module: "Quản lý giường",
    admin: true,
    doctor: true,
    manager: false,
    nurse: true,
  },
  {
    code: "queue.manage",
    name: "Điều phối & cập nhật hàng đợi khám",
    module: "Hàng đợi",
    admin: true,
    doctor: true,
    manager: true,
    nurse: true,
  },
  {
    code: "dashboard.read",
    name: "Xem Dashboard tổng quan & KPI",
    module: "Dashboard",
    admin: true,
    doctor: true,
    manager: true,
    nurse: true,
  },
  {
    code: "user.manage",
    name: "Quản trị người dùng & reset mật khẩu",
    module: "Quản trị",
    admin: true,
    doctor: false,
    manager: false,
    nurse: false,
  },
  {
    code: "resource.manage",
    name: "Thêm giường mới & cấu hình khu vực",
    module: "Quản trị",
    admin: true,
    doctor: false,
    manager: false,
    nurse: false,
  },
  {
    code: "model.manage",
    name: "Đăng ký & quản lý Model Version AI",
    module: "Quản trị",
    admin: true,
    doctor: false,
    manager: false,
    nurse: false,
  },
  {
    code: "audit.read",
    name: "Tra cứu nhật ký kiểm toán (Audit Events)",
    module: "Kiểm toán",
    admin: true,
    doctor: false,
    manager: false,
    nurse: false,
  },
  {
    code: "system.monitoring",
    name: "Giám sát sức khỏe API & Database",
    module: "Hệ thống",
    admin: true,
    doctor: false,
    manager: false,
    nurse: false,
  },
];

export default function AdminRolesPage() {
  return (
    <AppShell role="admin" title="Vai trò & Ma trận phân quyền (RBAC)">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Kiểm soát truy cập theo vai trò (RBAC)</h2>
          <p className="text-sm text-muted-foreground">
            Bảo mật cấp máy chủ (Server-side Enforcement) — Mọi API đều được kiểm tra token JWT và quyền hạn tương ứng
          </p>
        </div>

        {/* Roles Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-destructive/30">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Administrator</CardTitle>
                <ShieldAlert className="size-4 text-destructive" />
              </div>
              <CardDescription>Mã: administrator</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Toàn quyền quản trị tài khoản, giường bệnh, đăng ký model AI, xem audit log và theo dõi hệ thống.
              </p>
              <Badge variant="destructive" className="mt-3 text-xs">Full Admin Access</Badge>
            </CardContent>
          </Card>

          <Card className="border-primary/30">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Doctor (Bác sĩ)</CardTitle>
                <ShieldCheck className="size-4 text-primary" />
              </div>
              <CardDescription>Mã: doctor</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Xem hồ sơ ca bệnh, xem gợi ý và giải thích XAI, xác nhận hoặc override ESI, chỉ định giường.
              </p>
              <Badge variant="default" className="mt-3 text-xs">Clinical Decision</Badge>
            </CardContent>
          </Card>

          <Card className="border-secondary/50">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Nurse (Điều dưỡng)</CardTitle>
                <Shield className="size-4 text-emerald-600" />
              </div>
              <CardDescription>Mã: nurse</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Tiếp nhận bệnh nhân, nhập sinh hiệu, thực hiện Triage ban đầu, gọi AI gợi ý phân loại ESI.
              </p>
              <Badge variant="secondary" className="mt-3 text-xs">Patient Intake & Triage</Badge>
            </CardContent>
          </Card>

          <Card className="border-muted">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">ED Manager (Trưởng khoa)</CardTitle>
                <Shield className="size-4 text-amber-600" />
              </div>
              <CardDescription>Mã: ed_manager</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Giám sát hàng đợi tổng thể, hiệu suất khoa cấp cứu, tỷ lệ sử dụng giường, thời gian chờ.
              </p>
              <Badge variant="outline" className="mt-3 text-xs">Operations Oversight</Badge>
            </CardContent>
          </Card>
        </div>

        {/* Permission Matrix Table */}
        <Card>
          <CardHeader>
            <CardTitle>Ma trận phân quyền chi tiết</CardTitle>
            <CardDescription>
              Backend API bắt buộc kiểm tra thẩm quyền cho từng request. Truy cập trái phép sẽ nhận mã lỗi 403 Forbidden.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">Phân hệ</TableHead>
                    <TableHead>Quyền hạn lâm sàng / nghiệp vụ</TableHead>
                    <TableHead className="w-[140px]">Permission Key</TableHead>
                    <TableHead className="text-center w-[100px]">Admin</TableHead>
                    <TableHead className="text-center w-[100px]">Doctor</TableHead>
                    <TableHead className="text-center w-[100px]">Nurse</TableHead>
                    <TableHead className="text-center w-[100px]">Manager</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PERMISSION_MATRIX.map((p) => (
                    <TableRow key={p.code}>
                      <TableCell className="font-medium text-xs text-muted-foreground">{p.module}</TableCell>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{p.code}</TableCell>
                      <TableCell className="text-center">
                        {p.admin ? (
                          <Check className="size-4 text-emerald-600 inline-block" />
                        ) : (
                          <X className="size-4 text-muted-foreground/30 inline-block" />
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.doctor ? (
                          <Check className="size-4 text-emerald-600 inline-block" />
                        ) : (
                          <X className="size-4 text-muted-foreground/30 inline-block" />
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.nurse ? (
                          <Check className="size-4 text-emerald-600 inline-block" />
                        ) : (
                          <X className="size-4 text-muted-foreground/30 inline-block" />
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.manager ? (
                          <Check className="size-4 text-emerald-600 inline-block" />
                        ) : (
                          <X className="size-4 text-muted-foreground/30 inline-block" />
                        )}
                      </TableCell>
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
