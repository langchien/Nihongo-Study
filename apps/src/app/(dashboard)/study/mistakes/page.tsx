import { redirect } from "next/navigation"

/**
 * Chuyển hướng liên kết cũ `/study/mistakes` sang Sổ tay lỗi sai hợp nhất `/mistakes?tab=vocab`.
 */
export default function LegacyStudyMistakesRedirectPage() {
  redirect("/mistakes?tab=vocab")
}
