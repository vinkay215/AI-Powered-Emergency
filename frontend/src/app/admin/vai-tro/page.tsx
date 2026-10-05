"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, Shield, X } from "lucide-react";
import {
  listRbacPermissions,
  listRbacRoles,
  type RbacPermission,
  type RbacRole,
} from "@/services/api";

const ROLE_ORDER: RbacRole["role_code"][] = ["administrator", "doctor", "nurse", "ed_manager"];

const ROLE_LABEL: Record<RbacRole["role_code"], string> = {
  administrator: "Administrator",
  doctor: "Doctor",
  nurse: "Nurse",
  ed_manager: "ED Manager",
};

export default function AdminRolesPage() {
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [permissions, setPermissions] = useState<RbacPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([listRbacRoles(), listRbacPermissions()])
      .then(([roleData, permissionData]) => {
        setRoles(roleData);
        setPermissions(permissionData);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Không thể tải ma trận RBAC");
      })
      .finally(() => setLoading(false));
  }, []);

  const roleMap = useMemo(
    () => new Map(roles.map((role) => [role.role_code, new Set(role.permissions)])),
    [roles]
  );

  return (
    <AppShell role="admin" title="Vai trò & Quyền">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="size-5" />
              <CardTitle>Ma trận RBAC hiệu lực</CardTitle>
            </div>
            <CardDescription>
              Dữ liệu được đọc trực tiếp từ policy backend đang dùng để bảo vệ API, tránh sai lệch giữa giao diện và quyền thực tế.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Đang tải ma trận quyền...</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Permission</TableHead>
                      <TableHead>Mô tả</TableHead>
                      {ROLE_ORDER.map((role) => (
                        <TableHead key={role} className="text-center">
                          {ROLE_LABEL[role]}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {permissions.map((permission) => (
                      <TableRow key={permission.code}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {permission.code}
                          </Badge>
                        </TableCell>
                        <TableCell className="min-w-[260px]">{permission.description}</TableCell>
                        {ROLE_ORDER.map((role) => {
                          const allowed = roleMap.get(role)?.has(permission.code) ?? false;
                          return (
                            <TableCell key={role} className="text-center">
                              {allowed ? (
                                <Check className="mx-auto size-4 text-emerald-600" />
                              ) : (
                                <X className="mx-auto size-4 text-muted-foreground/30" />
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Phạm vi quản trị</CardTitle>
            <CardDescription>
              Bốn role nghiệp vụ là role hệ thống cố định theo SRS. Administrator có thể tạo/khóa tài khoản và gán lại role cho user; quyền lâm sàng vẫn tách riêng khỏi quyền quản trị hệ thống.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {roles.map((role) => (
              <div key={role.role_code} className="rounded-lg border p-4">
                <div className="font-medium">{role.role_name}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {role.permissions.length} quyền hiệu lực
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
