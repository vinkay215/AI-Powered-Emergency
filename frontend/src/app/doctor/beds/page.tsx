import { redirect } from "next/navigation";

/** Alias — lưới giường là trang chính cho bác sĩ. */
export default function DoctorBedsIndexPage() {
  redirect("/doctor/beds/grid");
}
