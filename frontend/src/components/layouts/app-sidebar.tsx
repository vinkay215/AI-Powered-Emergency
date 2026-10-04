"use client";

import Link from "next/link";
import { Activity } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { RoleNavGroups } from "./role-nav";
import type { UserRole } from "@/types";

export function AppSidebar({ role }: { role: UserRole }) {
  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="gap-2.5 bg-transparent! [&>svg]:size-8"
              render={<Link href={`/${role}/bang-dieu-khien`} />}
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Activity className="size-4" />
              </div>
              <div className="flex min-w-0 flex-col items-start leading-tight">
                <span className="truncate text-lg font-semibold">TriageFlow</span>
                <span className="truncate text-xs font-light text-muted-foreground">ED Management</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="group-data-[collapsible=icon]:overflow-y-auto">
        <RoleNavGroups role={role} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
