"use client";

import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Sliders, Brain, Database, Shield, ChevronRight } from "lucide-react";

export default function AdminSettingsPage() {
  const sections = [
    {
      title: "Cấu hình Hàng đợi (Queue Config)",
      desc: "Điều chỉnh trọng số thuật toán Priority Score và ngưỡng cảnh báo thời gian chờ",
      icon: Sliders,
    href: "/admin/cau-hinh-hang-doi",
      badge: "Thuật toán",
    },
    {
      title: "AI & XAI Models Registry",
      desc: "Theo dõi phiên bản mô hình XGBoost v1.0.0, ngưỡng tự tin và cơ chế Fallback an toàn",
      icon: Brain,
    href: "/admin/mo-hinh-ai",
      badge: "Mô hình suy luận",
    },
    {
      title: "Quản lý Tài nguyên ED (Beds & Rooms)",
      desc: "Thiết lập danh mục giường bệnh, khu vực cấp cứu và phòng chuyên khoa",
      icon: Database,
    href: "/admin/tai-nguyen",
      badge: "Cơ sở vật chất",
    },
    {
      title: "Phân quyền & Vai trò (RBAC)",
      desc: "Kiểm tra ma trận quyền hạn cho 4 nhóm: Điều dưỡng, Bác sĩ, Quản lý và Quản trị",
      icon: Shield,
    href: "/admin/vai-tro",
      badge: "Bảo mật",
    },
  ];

  return (
    <AppShell
      role="admin"
      title="Cài đặt hệ thống (System Settings)"
      subtitle="Thiết lập tham số vận hành, tích hợp AI và cấu hình bảo mật khoa cấp cứu"
    >
      <div className="max-w-4xl space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map((section) => (
            <Card key={section.title} className="hover:border-primary/50 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <section.icon className="size-5" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {section.badge}
                  </span>
                </div>
                <CardTitle className="text-base mt-3">{section.title}</CardTitle>
                <CardDescription>{section.desc}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Button asChild variant="outline" size="sm" className="w-full justify-between">
                  <Link href={section.href}>
                    Mở cấu hình
                    <ChevronRight className="size-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
