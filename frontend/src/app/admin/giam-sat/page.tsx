"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getHealth, getDatabaseHealth } from "@/services/api";
import type { DatabaseHealth } from "@/services/api";
import { Activity, CheckCircle2, Database, RefreshCw, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type ServiceStatus = "ok" | "error" | "loading";

interface ServiceCheck {
  name: string;
  status: ServiceStatus;
  detail?: string;
  lastCheck?: string;
}

export default function AdminMonitoringPage() {
  const [services, setServices] = useState<ServiceCheck[]>([
    { name: "API Backend", status: "loading" },
    { name: "Database (PostgreSQL)", status: "loading" },
  ]);
  const [dbInfo, setDbInfo] = useState<DatabaseHealth | null>(null);
  const [loading, setLoading] = useState(false);

  const checkServices = useCallback(async () => {
    setLoading(true);
    const now = new Date().toLocaleTimeString("vi-VN");

    // Check API
    const apiResult: ServiceCheck = {
      name: "API Backend",
      status: "loading",
      lastCheck: now,
    };
    try {
      await getHealth();
      apiResult.status = "ok";
      apiResult.detail = "FastAPI backend đang hoạt động bình thường";
    } catch (err) {
      apiResult.status = "error";
      apiResult.detail = err instanceof Error ? err.message : "Không thể kết nối";
    }

    // Check Database
    const dbResult: ServiceCheck = {
      name: "Database (PostgreSQL)",
      status: "loading",
      lastCheck: now,
    };
    try {
      const dbData = await getDatabaseHealth();
      setDbInfo(dbData);
      dbResult.status = "ok";
      dbResult.detail = `Schema: ${dbData.schema} | Version: ${dbData.postgres_version}`;
    } catch (err) {
      dbResult.status = "error";
      dbResult.detail = err instanceof Error ? err.message : "Không thể kết nối database";
    }

    setServices([apiResult, dbResult]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void checkServices();
    const interval = setInterval(() => void checkServices(), 60_000);
    return () => clearInterval(interval);
  }, [checkServices]);

  const allOk = services.every((s) => s.status === "ok");
  const hasError = services.some((s) => s.status === "error");

  return (
    <AppShell
      role="admin"
      title="Giám sát hệ thống"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void checkServices()} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Kiểm tra</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Overall Status */}
        <Card className={cn(hasError ? "border-destructive/50 bg-destructive/5" : "border-green-200 bg-green-50/50")}>
          <CardContent className="flex items-center gap-3 py-4">
            {loading ? (
              <div className="size-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            ) : allOk ? (
              <CheckCircle2 className="size-5 text-green-600" />
            ) : (
              <XCircle className="size-5 text-destructive" />
            )}
            <div>
              <p className={cn("font-semibold", hasError ? "text-destructive" : "text-green-700")}>
                {loading ? "Đang kiểm tra…" : allOk ? "Tất cả dịch vụ hoạt động bình thường" : "Một số dịch vụ gặp sự cố"}
              </p>
              <p className="text-xs text-muted-foreground">
                Tự động cập nhật mỗi 60 giây
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Services */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Trạng thái dịch vụ
            </CardTitle>
            <CardDescription>
              Kiểm tra tình trạng các thành phần hệ thống
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {services.map((service, index) => (
              <div key={service.name}>
                {index > 0 && <Separator className="mb-4" />}
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {service.status === "loading" ? (
                      <div className="size-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                    ) : service.status === "ok" ? (
                      <CheckCircle2 className="size-4 text-green-500" />
                    ) : (
                      <XCircle className="size-4 text-destructive" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{service.name}</p>
                      <Badge
                        variant={
                          service.status === "ok"
                            ? "default"
                            : service.status === "error"
                            ? "destructive"
                            : "outline"
                        }
                        className="text-xs"
                      >
                        {service.status === "ok"
                          ? "Hoạt động"
                          : service.status === "error"
                          ? "Lỗi"
                          : "Đang kiểm tra"}
                      </Badge>
                    </div>
                    {service.detail && (
                      <p className="text-xs text-muted-foreground mt-1">{service.detail}</p>
                    )}
                    {service.lastCheck && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Lần cuối: {service.lastCheck}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* DB Info */}
        {dbInfo && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Thông tin Database
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  { label: "Trạng thái", value: dbInfo.status },
                  { label: "Database", value: dbInfo.database },
                  { label: "Schema", value: dbInfo.schema },
                  { label: "PostgreSQL Version", value: dbInfo.postgres_version },
                ].map((item) => (
                  <div key={item.label} className="flex flex-col gap-1">
                    <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {item.label}
                    </dt>
                    <dd className="font-mono text-sm">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
