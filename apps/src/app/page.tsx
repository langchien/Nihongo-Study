import type { Metadata } from "next"
import { DashboardView } from "@/components/dashboard/dashboard-view"
import { getUnifiedDashboardData } from "@/lib/dal/dashboard"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Tổng quan học tập",
  description:
    "Bảng điều khiển hợp nhất theo dõi chuỗi học, mục tiêu ngày, lịch ôn SRS, tiến độ Kanji Hán Việt, bộ thẻ Từ vựng và Sổ lỗi sai.",
}

export default async function HomePage() {
  const data = await getUnifiedDashboardData()

  return <DashboardView data={data} />
}
