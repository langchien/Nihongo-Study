import type { Metadata } from "next"
import { SettingsClient } from "@/components/settings"
import { getAppSettingsSafe } from "@/lib/dal/settings"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Cài đặt",
  description:
    "Tùy chỉnh giao diện, cỡ chữ, font tiếng Nhật, mục tiêu ngày, phát âm TTS, phím tắt và quản lý dữ liệu cục bộ.",
}

export default async function SettingsPage() {
  const initialSettings = await getAppSettingsSafe()

  return <SettingsClient initialSettings={initialSettings} />
}
