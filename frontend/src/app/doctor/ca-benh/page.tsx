"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listQueue, type QueueEntry } from "@/services/api";
import { Search, Stethoscope, RefreshCw, ChevronRight, Activity, Filter } from "lucide-react";
import { toast } from "sonner";
import type { EsiLevel } from "@/types";

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h${m > 0 ? ` ${m}m` : ""}`;
}

export default function DoctorCasesPage() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [esiFilter, setEsiFilter] = useState("all");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const queueData = await listQueue();
      setQueue(queueData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải danh sách ca bệnh");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const filteredCases = queue.filter((entry) => {
    if (esiFilter !== "all" && String(entry.effective_esi) !== esiFilter) {
      return false;
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      if (!entry.visit_code.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <AppShell
      role="doctor"
      title="Danh sách ca bệnh lâm sàng"
      subtitle="Theo dõi và điều trị các ca cấp cứu đang lưu viện"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Search & Filter Bar */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Bộ lọc ca lâm sàng</CardTitle>
            <CardDescription>
              Tìm kiếm theo Mã ca bệnh (Visit ID) hoặc lọc theo cấp độ ưu tiên ESI
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Nhập mã lượt khám (Visit ID)..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={esiFilter} onValueChange={(val) => setEsiFilter(val ?? "all")}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Phân độ ESI" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả mức ESI</SelectItem>
                  <SelectItem value="1">ESI 1 - Nguy kịch</SelectItem>
                  <SelectItem value="2">ESI 2 - Cấp cứu</SelectItem>
                  <SelectItem value="3">ESI 3 - Khẩn</SelectItem>
                  <SelectItem value="4">ESI 4 - Ít khẩn</SelectItem>
                  <SelectItem value="5">ESI 5 - Không khẩn</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* DataTable */}
        <Card>
          <CardContent className="pt-6">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px]">Mức ESI</TableHead>
                    <TableHead>Mã ca bệnh (Visit ID)</TableHead>
                    <TableHead>Thời gian tiếp nhận</TableHead>
                    <TableHead>Thời gian chờ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell><Skeleton className="h-6 w-12" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredCases.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                        Không tìm thấy ca bệnh nào phù hợp
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCases.map((entry) => (
                      <TableRow key={entry.queue_entry_id}>
                        <TableCell>
                          <EsiBadge level={(entry.effective_esi as EsiLevel) || null} />
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium">
                          {entry.visit_code}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(entry.entered_at).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell>
                          <span className={`text-sm font-semibold ${entry.waiting_seconds > 1800 ? "text-destructive" : ""}`}>
                            {formatWaitTime(entry.waiting_seconds)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{entry.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild size="sm" className="gap-1.5">
                            <Link href={`/doctor/luot-cap-cuu/${encodeURIComponent(entry.visit_code)}`}>
                              <Stethoscope className="size-3.5" />
                              Khám ca bệnh
                              <ChevronRight className="size-3" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
