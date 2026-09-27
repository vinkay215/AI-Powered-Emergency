import { redirect } from "next/navigation";

export default function ManagerLegacyRedirect() {
  redirect("/manager/dashboard");
}
