import type { Metadata } from "next"
import { getCalendarBundle } from "@/lib/dal/calendar"
import { CalendarClient } from "./calendar-client"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Lịch ôn tập SRS",
  description:
    "Lịch theo dõi và dự báo các mốc thời gian ôn tập lặp lại ngắt quãng SM-2 cho cả Từ vựng tiếng Nhật và Kanji Hán Việt.",
}

export default async function CalendarPage() {
  const initialData = await getCalendarBundle({ domain: "all" })

  return <CalendarClient initialData={initialData} />
}
