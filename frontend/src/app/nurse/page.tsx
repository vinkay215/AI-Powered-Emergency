import { redirect } from "next/navigation";

export default function NurseLegacyRedirect() {
  redirect("/nurse/dashboard");
}
