"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listPatients, type Patient } from "@/services/api";
import { PlusCircle, Search, Users, UserCheck, RefreshCw, FileText, Phone } from "lucide-react";
import { toast } from "sonner";

export default function NursePatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sexFilter, setSexFilter] = useState("all");

  const fetchPatientsList = useCallback(async (query?: string) => {
    setLoading(true);
    try {
      const data = await listPatients(query);
      setPatients(data);
    } catch {
      toast.error("Không thể tải danh sách bệnh nhân");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchPatientsList(searchTerm.trim() || undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, fetchPatientsList]);

  const filteredPatients = patients.filter((p) => {
    if (sexFilter !== "all" && p.biological_sex !== sexFilter) {
      return false;
    }
    return true;
  });

  const getAge = (dob: string | null) => {
    if (!dob) return "—";
    const birthYear = new Date(dob).getFullYear();
    const currentYear = new Date().getFullYear();
    return `${currentYear - birthYear} tuổi`;
  };

  return (
    <AppShell
      role="nurse"
      title="Quản lý hồ sơ bệnh nhân"
      subtitle="Tìm kiếm, theo dõi và tra cứu lịch sử bệnh nhân cấp cứu"
      headerActions={
        <Button asChild size="sm" className="gap-2">
          <Link href="/nurse/patients/new">
            <PlusCircle className="size-4" />
            Tiếp nhận bệnh nhân mới
          </Link>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Metric Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tổng số hồ sơ
              </CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{patients.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Đã đăng ký trong hệ thống</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Đã định danh
              </CardTitle>
              <UserCheck className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {patients.filter((p) => !p.is_deidentified).length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Có đầy đủ thông tin cá nhân</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Ẩn danh / Cấp cứu khẩn
              </CardTitle>
              <FileText className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {patients.filter((p) => p.is_deidentified).length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Hồ sơ tạm thời khi vào viện</p>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filters */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-base">Danh sách bệnh nhân</CardTitle>
                <CardDescription>
                  Tra cứu theo Mã bệnh nhân, CCCD, BHYT, Tên hoặc Số điện thoại
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchPatientsList(searchTerm.trim() || undefined)}
                  className="gap-1.5"
                >
                  <RefreshCw className="size-3.5" />
                  Làm mới
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Nhập tên, mã BN, CCCD, BHYT, SĐT..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={sexFilter} onValueChange={(val) => setSexFilter(val ?? "all")}>
                <SelectTrigger className="w-full sm:w-[160px]">
                  <SelectValue placeholder="Giới tính" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả giới tính</SelectItem>
                  <SelectItem value="female">Nữ</SelectItem>
                  <SelectItem value="male">Nam</SelectItem>
                  <SelectItem value="other">Khác</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Patients DataTable */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Mã bệnh nhân</TableHead>
                    <TableHead>Thông tin cơ bản</TableHead>
                    <TableHead>Giới tính / Tuổi</TableHead>
                    <TableHead>Liên hệ & Địa chỉ</TableHead>
                    <TableHead>Loại hồ sơ</TableHead>
                    <TableHead className="text-right">Hành động</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-36" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredPatients.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                        {searchTerm ? "Không tìm thấy bệnh nhân phù hợp" : "Chưa có bệnh nhân nào trong hệ thống"}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPatients.map((patient) => (
                      <TableRow key={patient.patient_id}>
                        <TableCell className="font-mono font-medium text-xs">
                          {patient.patient_code}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">
                            {patient.is_deidentified ? "Bệnh nhân ẩn danh" : "Hồ sơ tiếp nhận"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Ngày sinh: {patient.date_of_birth || "Chưa rõ"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {patient.biological_sex === "male"
                              ? "Nam"
                              : patient.biological_sex === "female"
                              ? "Nữ"
                              : "Khác"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {getAge(patient.date_of_birth)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs">
                            <Phone className="size-3 text-muted-foreground" />
                            <span>{patient.phone || "Không có SĐT"}</span>
                          </div>
                          <div className="text-xs text-muted-foreground truncate max-w-[220px]">
                            {patient.address || "Chưa cập nhật địa chỉ"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={patient.is_deidentified ? "secondary" : "default"}>
                            {patient.is_deidentified ? "Tạm thời" : "Chính thức"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link href="/nurse/patients/new">
                              Tiếp nhận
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
