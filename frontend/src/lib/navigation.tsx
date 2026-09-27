/**
 * @deprecated Use ROLE_NAV from src/components/layouts/Sidebar.tsx instead.
 * This file is kept for legacy compatibility but is no longer maintained.
 */
import React from "react";
import {
  LayoutDashboard,
  UserPlus,
  ClipboardList,
  Activity,
  AlertTriangle,
  Users,
  Stethoscope,
  ListTodo,
  Settings,
  Database,
  ShieldAlert,
  HeartPulse,
  MonitorPlay,
  FileBarChart,
} from "lucide-react";
import type { UserRole } from "@/types";

export interface NavItemConfig {
  href: string;
  label: string;
  icon: React.ReactNode;
}

export const navigationConfig: Record<UserRole, NavItemConfig[]> = {
  nurse: [
    { href: "/nurse", label: "Dashboard", icon: <LayoutDashboard /> },
    { href: "/nurse#patient-intake", label: "Patient Intake", icon: <UserPlus /> },
    { href: "/nurse#triage-intake", label: "Triage Intake", icon: <ClipboardList /> },
    { href: "/nurse#vitals", label: "Vital Signs & Symptoms", icon: <Activity /> },
    { href: "/nurse#triage-assessment", label: "Triage Assessment", icon: <Stethoscope /> },
    { href: "/nurse#ai-triage", label: "AI Triage Prediction", icon: <HeartPulse /> },
    { href: "/nurse#alerts", label: "Emergency Alerts", icon: <AlertTriangle /> },
    { href: "/nurse#queue", label: "Patient Queue", icon: <Users /> },
  ],
  doctor: [
    { href: "/doctor", label: "Dashboard", icon: <LayoutDashboard /> },
    { href: "/doctor#cases", label: "Patient Cases", icon: <Users /> },
    { href: "/doctor#triage-review", label: "Triage Review", icon: <ClipboardList /> },
    { href: "/doctor#ai-recommendation", label: "AI Recommendation", icon: <HeartPulse /> },
    { href: "/doctor#esi-override", label: "ESI Review / Override", icon: <Stethoscope /> },
    { href: "/doctor#priority", label: "Patient Priority", icon: <ListTodo /> },
    { href: "/doctor#bed-assignment", label: "Bed Assignment", icon: <Database /> },
    { href: "/doctor#alerts", label: "Emergency Alerts", icon: <AlertTriangle /> },
  ],
  manager: [
    { href: "/manager", label: "Dashboard", icon: <LayoutDashboard /> },
    { href: "/manager#overview", label: "ED Overview", icon: <MonitorPlay /> },
    { href: "/manager#queue", label: "Patient Queue", icon: <Users /> },
    { href: "/manager#beds", label: "Bed Management", icon: <Database /> },
    { href: "/manager#monitoring", label: "Real-time Monitoring", icon: <Activity /> },
    { href: "/manager#reports", label: "Statistics / Reports", icon: <FileBarChart /> },
    { href: "/manager#users", label: "User Management", icon: <Users /> },
  ],
  admin: [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard /> },
    { href: "/admin#users", label: "User Management", icon: <Users /> },
    { href: "/admin#roles", label: "Role Management", icon: <ShieldAlert /> },
    { href: "/admin#configuration", label: "System Configuration", icon: <Settings /> },
    { href: "/admin#monitoring", label: "System Monitoring", icon: <MonitorPlay /> },
    { href: "/admin#logs", label: "Audit / System Logs", icon: <ClipboardList /> },
  ],
};
