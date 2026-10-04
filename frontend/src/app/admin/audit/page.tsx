"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listAuditEvents, type AuditEvent } from "@/services/api";
import { RefreshCw, ScrollText, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export default function AdminAuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  const fetchEvents = useCallback(async () => {
    try {
      const data = await listAuditEvents({ limit: 100 });
      setEvents(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải nhật ký kiểm toán");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const filteredEvents = events.filter((e) => {
    const matchesAction = filterAction === "all" || e.action.includes(filterAction);
    const matchesSearch =
      e.action.toLowerCase().includes(search.toLowerCase()) ||
      e.entity_type.toLowerCase().includes(search.toLowerCase()) ||
      (e.entity_id && e.entity_id.toLowerCase().includes(search.toLowerCase()));
    return matchesAction && matchesSearch;
  });

  return (
    <AppShell role="admin" title="Nhật ký kiểm toán hệ thống (Audit Logs)">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Nhật ký truy vết & kiểm toán</h2>
            <p className="text-sm text-muted-foreground">
              Ghi nhận bất biến mọi thay đổi trạng thái, can thiệp lâm sàng, đăng nhập và phân bổ tài nguyên
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchEvents()}
            disabled={loading}
          >
            <RefreshCw className={`size-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>

        {/* Filter controls */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm theo hành động, thực thể..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={filterAction === "all" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setFilterAction("all")}
                >
                  Tất cả ({events.length})
                </Button>
                <Button
                  variant={filterAction === "ACCOUNT" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setFilterAction("ACCOUNT")}
                >
                  Tài khoản
                </Button>
                <Button
                  variant={filterAction === "PATIENT" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setFilterAction("PATIENT")}
                >
                  Bệnh nhân
                </Button>
                <Button
                  variant={filterAction === "AI" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setFilterAction("AI")}
                >
                  AI / Triage
                </Button>
                <Button
                  variant={filterAction === "BED" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setFilterAction("BED")}
                >
                  Giường bệnh
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ScrollText className="size-10 text-muted-foreground/40 mb-2" />
                <p className="text-sm font-medium">Chưa có nhật ký kiểm toán phù hợp</p>
                <p className="text-xs text-muted-foreground mt-1">Các hành động trên hệ thống sẽ tự động được ghi vết tại đây</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Thời gian</TableHead>
                      <TableHead>Hành động (Action)</TableHead>
                      <TableHead>Thực thể (Entity)</TableHead>
                      <TableHead>Mã thực thể (Entity ID)</TableHead>
                      <TableHead>Người thực hiện (Actor)</TableHead>
                      <TableHead>Chi tiết thay đổi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEvents.map((evt) => (
                      <TableRow key={evt.audit_event_id}>
                        <TableCell className="text-xs font-mono whitespace-nowrap text-muted-foreground">
                          {new Date(evt.occurred_at).toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {evt.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium text-xs">
                          {evt.entity_type}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground truncate max-w-[140px]">
                          {evt.entity_id ?? "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground truncate max-w-[120px]">
                          {evt.actor_id ?? "Hệ thống"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {evt.after_state ? (
                            <span className="font-mono text-[11px] text-muted-foreground truncate block max-w-xs">
                              {JSON.stringify(evt.after_state)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
