"use client";

import { BarChart3, ClipboardPlus, LogOut, Shield, Stethoscope } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserRole } from "@/types";

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Quản trị viên",
  nurse: "Điều dưỡng",
  doctor: "Bác sĩ",
  manager: "Quản lý khoa",
};

const ROLE_ICONS: Record<UserRole, React.ComponentType<{ className?: string }>> = {
  admin: Shield,
  nurse: ClipboardPlus,
  doctor: Stethoscope,
  manager: BarChart3,
};

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).slice(-2).join("").toUpperCase();
}

export function UserMenu() {
  const { user, logout } = useAuth();
  if (!user) return null;
  const RoleIcon = ROLE_ICONS[user.role];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="relative rounded-full hover:bg-transparent" />}
      >
        <Avatar>
          <AvatarFallback>{initials(user.name)}</AvatarFallback>
        </Avatar>
        <span className="ring-card absolute right-0 bottom-0 block size-2 rounded-full bg-green-600 ring-2" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-4 px-2 py-2.5 font-normal">
            <div className="relative">
              <Avatar className="size-10">
                <AvatarFallback>{initials(user.name)}</AvatarFallback>
              </Avatar>
              <span className="ring-card absolute right-0 bottom-0 block size-2 rounded-full bg-green-600 ring-2" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <span className="truncate text-base font-semibold text-foreground">{user.name}</span>
              <span className="truncate text-sm text-muted-foreground">{user.email}</span>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <RoleIcon className="size-4" />
            {ROLE_LABELS[user.role]}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={() => void logout()}>
            <LogOut className="size-4" />
            Đăng xuất
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
