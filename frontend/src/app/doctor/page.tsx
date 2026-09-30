import { redirect } from "next/navigation";

export default function DoctorLegacyRedirect() {
  redirect("/doctor/dashboard");
}
