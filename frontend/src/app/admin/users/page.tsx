"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  listUsers,
  createUser,
  updateUser,
  type UserAdmin,
} from "@/services/api";
import {
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";

const ROLE_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  administrator: { label: "Admin", variant: "destructive" },
  doctor: { label: "Bác sĩ", variant: "default" },
  nurse: { label: "Điều dưỡng", variant: "secondary" },
  ed_manager: { label: "Quản lý ED", variant: "outline" },
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  
  // Dialog states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState<UserAdmin | null>(null);
  
  // Create user form
  const [createForm, setCreateForm] = useState({
    display_name: "",
    username: "",
    role_code: "nurse" as "administrator" | "doctor" | "ed_manager" | "nurse",
    password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  
  // Reset password form
  const [newPassword, setNewPassword] = useState("");

  const fetchUsersList = useCallback(async () => {
    try {
      const data = await listUsers();
      setUsers(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải danh sách tài khoản");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUsersList();
  }, [fetchUsersList]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.display_name.trim() || !createForm.username.trim() || !createForm.password.trim()) {
      toast.error("Vui lòng điền đầy đủ thông tin bắt buộc");
      return;
    }
    if (createForm.password.length < 8) {
      toast.error("Mật khẩu phải có ít nhất 8 ký tự");
      return;
    }

    setSubmitting(true);
    try {
      await createUser(createForm);
      toast.success("Tạo tài khoản người dùng thành công");
      setShowCreateModal(false);
      setCreateForm({
        display_name: "",
        username: "",
        role_code: "nurse",
        password: "",
      });
      await fetchUsersList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lỗi khi tạo tài khoản");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: UserAdmin) => {
    const nextStatus = user.status === "active" ? "disabled" : "active";
    const actionLabel = nextStatus === "active" ? "kích hoạt" : "vô hiệu hóa";
    try {
      await updateUser(user.user_id, { status: nextStatus });
      toast.success(`Đã ${actionLabel} tài khoản ${user.username}`);
      await fetchUsersList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Không thể ${actionLabel} tài khoản`);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showResetModal || newPassword.length < 8) {
      toast.error("Mật khẩu mới phải có ít nhất 8 ký tự");
      return;
    }
    setSubmitting(true);
    try {
      await updateUser(showResetModal.user_id, { password: newPassword });
      toast.success(`Đã đổi mật khẩu cho ${showResetModal.username}`);
      setShowResetModal(null);
      setNewPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lỗi khi đổi mật khẩu");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.display_name.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role_code === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalActive = users.filter((u) => u.status === "active").length;
  const totalDoctors = users.filter((u) => u.role_code === "doctor").length;
  const totalNurses = users.filter((u) => u.role_code === "nurse").length;

  return (
    <AppShell role="admin" title="Quản lý người dùng & phân quyền">
      <div className="min-w-0 space-y-6">
        {/* Header Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Tài khoản nhân sự</h2>
            <p className="text-sm text-muted-foreground">
              Quản trị tài khoản, vai trò và trạng thái truy cập của nhân sự Khoa Cấp cứu
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchUsersList()}
              disabled={loading}
            >
              <RefreshCw className={`size-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </Button>
            <Button size="sm" onClick={() => setShowCreateModal(true)}>
              <Plus className="size-4 mr-1.5" />
              Thêm người dùng
            </Button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Tổng tài khoản</CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalActive} tài khoản đang hoạt động
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Bác sĩ cấp cứu</CardTitle>
              <UserCog className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDoctors}</div>
              <p className="text-xs text-muted-foreground mt-1">Role: Doctor</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Điều dưỡng</CardTitle>
              <UserCheck className="size-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalNurses}</div>
              <p className="text-xs text-muted-foreground mt-1">Role: Nurse</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Quản trị viên</CardTitle>
              <Shield className="size-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {users.filter((u) => u.role_code === "administrator").length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Quyền cao nhất</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters & Search */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm theo tên hoặc username..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={roleFilter === "all" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setRoleFilter("all")}
                >
                  Tất cả
                </Button>
                <Button
                  variant={roleFilter === "doctor" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setRoleFilter("doctor")}
                >
                  Bác sĩ
                </Button>
                <Button
                  variant={roleFilter === "nurse" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setRoleFilter("nurse")}
                >
                  Điều dưỡng
                </Button>
                <Button
                  variant={roleFilter === "ed_manager" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setRoleFilter("ed_manager")}
                >
                  Quản lý ED
                </Button>
                <Button
                  variant={roleFilter === "administrator" ? "default" : "outline"}
                  size="xs"
                  onClick={() => setRoleFilter("administrator")}
                >
                  Admin
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="size-10 text-muted-foreground/50 mb-2" />
                <p className="text-sm font-medium">Không tìm thấy người dùng phù hợp</p>
                <p className="text-xs text-muted-foreground mt-1">Thử thay đổi bộ lọc tìm kiếm</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Họ tên nhân sự</TableHead>
                    <TableHead>Tên đăng nhập</TableHead>
                    <TableHead>Vai trò (Role)</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Đăng nhập gần nhất</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => {
                    const roleBadge = ROLE_LABELS[u.role_code] || {
                      label: u.role_code,
                      variant: "outline",
                    };
                    return (
                      <TableRow key={u.user_id}>
                        <TableCell className="font-medium">{u.display_name}</TableCell>
                        <TableCell className="font-mono text-xs">{u.username}</TableCell>
                        <TableCell>
                          <Badge variant={roleBadge.variant}>{roleBadge.label}</Badge>
                        </TableCell>
                        <TableCell>
                          {u.status === "active" ? (
                            <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20">
                              Đang hoạt động
                            </Badge>
                          ) : (
                            <Badge variant="destructive">Đã khóa</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {u.last_login_at
                            ? new Date(u.last_login_at).toLocaleString("vi-VN")
                            : "Chưa đăng nhập"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Đổi mật khẩu"
                              onClick={() => setShowResetModal(u)}
                            >
                              <KeyRound className="size-3.5" />
                              <span className="sr-only sm:not-sr-only sm:ml-1 text-xs">Mật khẩu</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              className={u.status === "active" ? "text-destructive hover:text-destructive" : "text-emerald-600"}
                              title={u.status === "active" ? "Khóa tài khoản" : "Mở khóa"}
                              onClick={() => void handleToggleStatus(u)}
                            >
                              {u.status === "active" ? (
                                <>
                                  <UserX className="size-3.5" />
                                  <span className="sr-only sm:not-sr-only sm:ml-1 text-xs">Khóa</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="size-3.5" />
                                  <span className="sr-only sm:not-sr-only sm:ml-1 text-xs">Mở</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Create User Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-xl border">
              <form onSubmit={handleCreateUser}>
                <CardHeader>
                  <CardTitle className="text-lg">Thêm tài khoản nhân sự mới</CardTitle>
                  <CardDescription>
                    Tạo tài khoản và gán vai trò truy cập hệ thống Khoa Cấp cứu
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="display_name">Họ và tên <span className="text-destructive">*</span></Label>
                    <Input
                      id="display_name"
                      placeholder="VD: BS. Nguyễn Văn An"
                      value={createForm.display_name}
                      onChange={(e) => setCreateForm({ ...createForm, display_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="username">Tên đăng nhập / Email <span className="text-destructive">*</span></Label>
                    <Input
                      id="username"
                      placeholder="VD: bs.an hoặc bs.an@hospital.vn"
                      value={createForm.username}
                      onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="role_code">Vai trò (Role) <span className="text-destructive">*</span></Label>
                    <select
                      id="role_code"
                      className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={createForm.role_code}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          role_code: e.target.value as "administrator" | "doctor" | "ed_manager" | "nurse",
                        })
                      }
                    >
                      <option value="nurse">Điều dưỡng (Nurse) - Tiếp nhận, Triage & Vital Signs</option>
                      <option value="doctor">Bác sĩ (Doctor) - Khám bệnh, Confirm/Override ESI & Giường</option>
                      <option value="ed_manager">Trưởng khoa / Quản lý ED - Giám sát vận hành & Hàng đợi</option>
                      <option value="administrator">Quản trị viên (Administrator) - Toàn quyền cấu hình</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Mật khẩu khởi tạo <span className="text-destructive">*</span></Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Ít nhất 8 ký tự"
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      required
                      minLength={8}
                    />
                  </div>
                </CardContent>
                <div className="flex items-center justify-end gap-2 p-6 pt-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateModal(false)}
                    disabled={submitting}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Đang tạo..." : "Xác nhận tạo"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* Reset Password Modal */}
        {showResetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-sm shadow-xl border">
              <form onSubmit={handleResetPassword}>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldAlert className="size-5 text-amber-500" />
                    Đổi mật khẩu tài khoản
                  </CardTitle>
                  <CardDescription>
                    Đặt lại mật khẩu cho <strong>{showResetModal.username}</strong> ({showResetModal.display_name})
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="new_password">Mật khẩu mới</Label>
                    <Input
                      id="new_password"
                      type="password"
                      placeholder="Tối thiểu 8 ký tự"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
                      autoFocus
                    />
                  </div>
                </CardContent>
                <div className="flex items-center justify-end gap-2 p-6 pt-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowResetModal(null);
                      setNewPassword("");
                    }}
                    disabled={submitting}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Đang lưu..." : "Cập nhật mật khẩu"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
