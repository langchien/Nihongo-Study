import { Keyboard, Languages, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Kbd, KbdGroup } from "@/components/ui/kbd"

const SHORTCUT_SECTIONS = [
  {
    title: "Điều hướng & Hệ thống toàn cục",
    items: [
      {
        action: "Mở tìm kiếm toàn cục (Command Palette 6 nhóm)",
        keys: ["Ctrl + K", "⌘ + K"],
      },
      {
        action: "Đóng / mở thanh điều hướng bên trái (Sidebar)",
        keys: ["Ctrl + B", "⌘ + B"],
      },
      { action: "Đổi nhanh giao diện Sáng / Tối", keys: ["D"] },
      {
        action: "Mở tra từ điển nổi (kèm văn bản đang bôi đen)",
        keys: ["Alt + J"],
      },
      { action: "Mở / đóng bảng tra cứu phím tắt nhanh", keys: ["?"] },
      { action: "Đóng hộp thoại / Hủy thao tác", keys: ["Esc"] },
    ],
  },
  {
    title: "Flashcard SM-2 (Từ vựng & Kanji)",
    items: [
      { action: "Lật mặt thẻ Flashcard", keys: ["Space"] },
      {
        action: "Chấm SM-2: 1 Quên · 2 Khó · 3 Được · 4 Dễ",
        keys: ["1", "2", "3", "4"],
      },
      { action: "Hoàn tác lần chấm gần nhất (Undo)", keys: ["Z"] },
      { action: "Chuyển thẻ trước / thẻ kế tiếp", keys: ["←", "→"] },
      {
        action: "Đảo mặt thẻ (Reverse) · Xáo trộn (Shuffle)",
        keys: ["R", "S"],
      },
      { action: "Phát âm tiếng Nhật TTS (mảng Từ vựng)", keys: ["A"] },
    ],
  },
  {
    title: "Học tập & Trắc nghiệm (Learn / Write / Quiz)",
    items: [
      { action: "Xác nhận đáp án / Câu kế tiếp", keys: ["Enter"] },
      { action: "Hiển thị gợi ý (Hint · không trừ điểm)", keys: ["H"] },
      {
        action: "Chọn nhanh phương án trắc nghiệm",
        keys: ["1", "2", "3", "4"],
      },
    ],
  },
] as const

export function GuideToolsAndShortcuts() {
  return (
    <section
      className="grid gap-6 lg:grid-cols-3"
      aria-label="Công cụ bổ trợ và bảng phím tắt"
    >
      {/* Cột trái: 2 công cụ bổ trợ */}
      <div className="flex flex-col gap-4 lg:col-span-1">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                  <Search className="size-4" />
                </div>
                <CardTitle className="text-base">Command Palette</CardTitle>
              </div>
              <Kbd>⌘ + K</Kbd>
            </div>
            <CardDescription className="text-xs leading-relaxed">
              Tìm kiếm tức thì xuyên suốt cả 2 phân hệ mà không cần rời chuột.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Truy vấn song song <strong>6 nhóm</strong>: Chữ Hán (hỗ trợ gõ
                tiếng Việt không dấu), Từ ghép, Bài học Kanji, Bộ thẻ từ vựng,
                Thẻ từ vựng và Thư mục / Nhãn.
              </li>
              <li>
                Dùng phím mũi tên <Kbd>↑</Kbd> <Kbd>↓</Kbd> để di chuyển và nhấn{" "}
                <Kbd>Enter</Kbd> để nhảy thẳng tới mục cần xem.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                  <Languages className="size-4" />
                </div>
                <CardTitle className="text-base">Tra từ điển nổi</CardTitle>
              </div>
              <Kbd>Alt + J</Kbd>
            </div>
            <CardDescription className="text-xs leading-relaxed">
              Bôi đen bất kỳ từ hoặc chữ Hán nào trên màn hình rồi nhấn{" "}
              <code>Alt + J</code> để tra ngay.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Tra đồng thời trong kho cục bộ (<code>Kanji</code>,{" "}
                <code>Compound</code> và <code>Card</code> kèm nhãn bộ thẻ) cùng
                nguồn từ điển ngoài.
              </li>
              <li>
                Tự động ẩn ở các màn hình đang kiểm tra/luyện tập (
                <code>/study/*</code>, <code>/kanji/flashcards</code>,{" "}
                <code>/kanji/quiz</code>, <code>/kanji/print</code>) để tránh
                phân tâm.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Cột phải: Bảng phím tắt toàn ứng dụng */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                <Keyboard className="size-4" />
              </div>
              <CardTitle>Bảng phím tắt toàn ứng dụng</CardTitle>
            </div>
            <Badge variant="outline" className="text-[11px]">
              Tự tạm dừng khi gõ trong ô nhập
            </Badge>
          </div>
          <CardDescription>
            Bạn có thể bật hoặc tắt toàn bộ phím tắt bất kỳ lúc nào trong trang
            Cài đặt.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {SHORTCUT_SECTIONS.map((section) => (
            <div key={section.title} className="flex flex-col gap-2">
              <h3 className="text-foreground text-xs font-semibold">
                {section.title}
              </h3>
              <div className="border-border/70 divide-border/50 divide-y overflow-hidden rounded-xl border">
                {section.items.map((item) => (
                  <div
                    key={item.action}
                    className="bg-muted/20 flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <span className="text-muted-foreground">{item.action}</span>
                    <KbdGroup className="shrink-0">
                      {item.keys.map((key) => (
                        <Kbd
                          key={key}
                          className="border-border bg-card text-foreground border px-2 font-mono text-[11px]"
                        >
                          {key}
                        </Kbd>
                      ))}
                    </KbdGroup>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  )
}
