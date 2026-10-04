"use client";

import { useState, useCallback, useEffect } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listQueue, listBeds, getDatabaseHealth, getHealth } from "@/services/api";
import type { QueueEntry, EmergencyBed } from "@/services/api";
import {
  Activity,
  BedDouble,
  Brain,
  Database,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  Users,
  MonitorDot,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import Link from "next/link";

type SystemStatus = "ok" | "error" | "loading";

function StatusIndicator({ status }: { status: SystemStatus }) {
  if (status === "loading") {
    return <div className="size-2 rounded-full bg-muted animate-pulse" />;
  }
  if (status === "ok") {
    return <CheckCircle2 className="size-4 text-green-500" />;
  }
  return <XCircle className="size-4 text-destructive" />;
}

const ADMIN_QUICK_LINKS = [
  { href: "/admin/users", label: "Người dùng", description: "Quản lý tài khoản", icon: Users },
  { href: "/admin/roles", label: "Vai trò & Quyền", description: "RBAC configuration", icon: Shield },
  { href: "/admin/resources", label: "Tài nguyên ED", description: "Giường, phòng, khu vực", icon: BedDouble },
  { href: "/admin/ai-models", label: "AI Models", description: "Quản lý phiên bản model", icon: Brain },
  { href: "/admin/audit", label: "Audit Logs", description: "Lịch sử hành động", icon: ScrollText },
  { href: "/admin/monitoring", label: "Giám sát", description: "API & dịch vụ", icon: MonitorDot },
  { href: "/admin/settings", label: "Cài đặt", description: "Cấu hình hệ thống", icon: Settings },
];

export default function AdminDashboard() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiStatus, setApiStatus] = useState<SystemStatus>("loading");
  const [dbStatus, setDbStatus] = useState<SystemStatus>("loading");
  const [dbVersion, setDbVersion] = useState<string>("");

  const fetchSystemHealth = useCallback(async () => {
    // Check API health
    getHealth()
      .then(() => setApiStatus("ok"))
      .catch(() => setApiStatus("error"));

    // Check DB health
    getDatabaseHealth()
      .then((data) => {
        setDbStatus("ok");
        setDbVersion(data.postgres_version);
      })
      .catch(() => setDbStatus("error"));
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [queueData, bedsData] = await Promise.all([listQueue(), listBeds()]);
      setQueue(queueData);
      setBeds(bedsData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([fetchData(), fetchSystemHealth()]);
    const interval = setInterval(() => void fetchData(), 60_000);
    return () => clearInterval(interval);
  }, [fetchData, fetchSystemHealth]);

  const activeQueue = queue.filter((q) => q.status !== "completed");
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const criticalCases = activeQueue.filter(
    (q) => q.effective_esi !== null && q.effective_esi <= 2
  ).length;

  return (
    <AppShell
      role="admin"
      title="Tổng quan hệ thống"
      headerActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void fetchData();
            void fetchSystemHealth();
          }}
          disabled={loading}
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* System Status Bar */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Trạng thái hệ thống
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <StatusIndicator status={apiStatus} />
                <span className="text-sm font-medium">API Backend</span>
                {apiStatus === "ok" && (
                  <Badge variant="outline" className="text-xs text-green-700 border-green-200 bg-green-50">
                    Online
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <StatusIndicator status={dbStatus} />
                <span className="text-sm font-medium">Database</span>
                {dbStatus === "ok" && (
                  <Badge variant="outline" className="text-xs text-green-700 border-green-200 bg-green-50">
                    PostgreSQL
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Database className="size-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">{dbVersion || "—"}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Ca đang trong ED", value: activeQueue.length, icon: Users, description: "Tổng số ca hoạt động" },
            { label: "Ca nguy kịch", value: criticalCases, icon: AlertTriangle, description: "ESI 1 & 2", highlight: criticalCases > 0 },
            { label: "Giường trống", value: availableBeds, icon: BedDouble, description: "Sẵn sàng tiếp nhận" },
            { label: "Giường đang dùng", value: occupiedBeds, icon: Activity, description: "Đang điều trị" },
          ].map((stat) => (
            <Card key={stat.label} className={cn(stat.highlight && "border-destructive/50")}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                <stat.icon className={cn("h-4 w-4 text-muted-foreground", stat.highlight && "text-destructive")} />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <div className={cn("text-2xl font-bold", stat.highlight && "text-destructive")}>
                    {stat.value}
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Quick Admin Links */}
          <Card>
            <CardHeader>
              <CardTitle>Quản trị hệ thống</CardTitle>
              <CardDescription>
                Truy cập nhanh các chức năng quản trị
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ADMIN_QUICK_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <div className="flex size-8 items-center justify-center rounded-md bg-muted">
                      <link.icon className="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{link.label}</p>
                      <p className="text-xs text-muted-foreground truncate">{link.description}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Queue Overview */}
          <Card>
            <CardHeader>
              <CardTitle>Hàng đợi ED hiện tại</CardTitle>
              <CardDescription>
                {activeQueue.length} ca đang hoạt động trong Khoa Cấp cứu
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : activeQueue.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Không có ca đang hoạt động
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mã lượt</TableHead>
                        <TableHead>ESI</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeQueue.slice(0, 8).map((entry) => (
                        <TableRow key={entry.queue_entry_id}>
                          <TableCell className="font-mono text-xs">
                            {entry.visit_id.slice(0, 12)}…
                          </TableCell>
                          <TableCell>
                            {entry.effective_esi ? (
                              <span className="text-sm font-semibold">ESI {entry.effective_esi}</span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">
                              {entry.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {activeQueue.length > 8 && (
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      và {activeQueue.length - 8} ca khác
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
