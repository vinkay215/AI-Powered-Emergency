"use client";

import Link from "next/link";
import {
  Activity,
  ClipboardPlus,
  LineChart,
  Shield,
  Stethoscope,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { roleMeta } from "@/lib/mock-data";
import type { UserRole } from "@/types";

import styles from "./Login.module.css";

const roleIcons: Record<UserRole, typeof Stethoscope> = {
  admin: Shield,
  nurse: ClipboardPlus,
  doctor: Stethoscope,
  manager: LineChart,
};

function RolePicker() {
  const { switchRole } = useAuth();

  return (
    <section className={styles.formSection}>
      <h2 className={styles.formTitle}>Chọn vai trò</h2>
      <p className={styles.formCaption}>
        Auth chưa được cài đặt (chế độ demo) — chọn vai trò để vào workspace
        tương ứng, không cần mật khẩu.
      </p>

      <div className={styles.demoContainer}>
        <p className={styles.demoTitle}>Vai trò trong Khoa Cấp cứu</p>
        <div className={styles.demoList}>
          {(Object.keys(roleMeta) as UserRole[]).map((role) => {
            const meta = roleMeta[role];
            const Icon = roleIcons[role];
            return (
              <button
                key={role}
                type="button"
                className={styles.demoButton}
                onClick={() => switchRole(role)}
              >
                <span className="flex items-center gap-2 font-medium text-[var(--ink)]">
                  <Icon className="size-4 text-[var(--teal)]" />
                  {meta.label}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--muted-ink)]">
                  {meta.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className={styles.bottomLink}>
        <Link href="/" className={styles.homeLink}>
          Về trang chủ
        </Link>
      </p>
    </section>
  );
}

export default function LoginPage() {
  return (
    <main className={styles.container}>
      <div className="pointer-events-none absolute inset-0 hero-grid" />

      <div className={styles.gridWrapper}>
        <section className={styles.leftSection}>
          <div className={styles.headerRow}>
            <Activity className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              TriageFlow · AI-Emergency
            </span>
          </div>
          <h1 className={styles.title}>
            Chọn vai trò để vào đúng workspace.
          </h1>
          <p className={styles.subtitle}>
            Mỗi vai trò truy cập workspace Khoa Cấp cứu riêng: Điều dưỡng, Bác
            sĩ, Quản lý khoa hoặc Admin. Chế độ demo — không cần tài khoản.
          </p>
        </section>

        <RolePicker />
      </div>
    </main>
  );
}
