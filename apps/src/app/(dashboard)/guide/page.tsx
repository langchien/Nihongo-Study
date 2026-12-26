import type { Metadata } from "next"
import {
  GuideOverview,
  GuideSupplements,
  GuideToolsAndShortcuts,
  GuideWorkflows,
} from "@/components/guide"
import { Separator } from "@/components/ui/separator"

export const dynamic = "force-static"

export const metadata: Metadata = {
  title: "Hướng dẫn sử dụng",
  description:
    "Hướng dẫn tổng quan kiến trúc hợp nhất Kanji Hán Việt & Từ vựng, động cơ SM-2 dùng chung, phím tắt, di trú dữ liệu cũ và lệnh chạy cục bộ.",
}

export default function GuidePage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 pb-16">
      <GuideOverview />

      <Separator />

      <GuideWorkflows />

      <Separator />

      <GuideToolsAndShortcuts />

      <Separator />

      <section
        className="flex flex-col gap-4"
        aria-label="Chi tiết theo chủ đề"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Di trú dữ liệu, Mẹo sử dụng &amp; Chạy cục bộ
          </h2>
          <p className="text-muted-foreground text-sm">
            Tra cứu nhanh cách chuyển dữ liệu từ learn-kanji / NihoMemo, quy
            trình Import AI và lệnh CLI sao chép 1 chạm.
          </p>
        </div>

        <GuideSupplements />
      </section>
    </div>
  )
}
