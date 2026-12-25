import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BookmarkX,
  Calendar,
  ClipboardCheck,
  FileJson,
  Layers,
  LayoutDashboard,
  Library,
  Printer,
  Settings,
  Sparkles,
  UploadCloud,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const QUICK_START_STEPS = [
  {
    step: "Bước 1",
    title: "Nạp hoặc Di trú dữ liệu",
    description:
      "Import bài học Kanji AI, Bộ đề Gemini, CSV/Text/JSON từ vựng hoặc khôi phục backup từ learn-kanji & NihoMemo.",
    href: "/import-export",
    cta: "Mở Nhập / Xuất",
    icon: UploadCloud,
  },
  {
    step: "Bước 2",
    title: "Học Kanji & Từ vựng",
    description:
      "Học chữ Hán thuần Hán Việt kèm nét vẽ KanjiVG tại /kanji, và quản lý bộ thẻ Từ vựng có Kana/TTS tại /library.",
    href: "/kanji",
    cta: "Học chữ mới",
    icon: BookOpen,
  },
  {
    step: "Bước 3",
    title: "Ôn SM-2 & Luyện đề",
    description:
      "Lật Flashcard SM-2 (chấm 1–4, Undo Z), luyện 6 chế độ Từ vựng hoặc làm 6 dạng Trắc nghiệm Kanji & Gemini Quiz.",
    href: "/calendar",
    cta: "Xem Lịch SRS",
    icon: Calendar,
  },
  {
    step: "Bước 4",
    title: "Khắc phục Sổ lỗi sai",
    description:
      "Gom tự động chữ Hán, từ ghép và thẻ từ vựng hay nhầm để ôn tập trung và theo dõi Heatmap 365 ngày.",
    href: "/mistakes",
    cta: "Mở Sổ lỗi sai",
    icon: BookmarkX,
  },
] as const

const SCREEN_SUMMARY_ROWS = [
  {
    href: "/",
    name: "Tổng quan (Dashboard)",
    icon: LayoutDashboard,
    summary:
      "4 KPI hợp nhất, chuỗi Streak, Mục tiêu ngày, biểu đồ 7 ngày tách 2 mảng, tiến độ cây bài học Kanji và bộ thẻ gần đây.",
  },
  {
    href: "/kanji",
    name: "Học chữ mới (Kanji)",
    icon: BookOpen,
    summary:
      "3 tab Bài học / Bộ thủ gốc & biến thể / Chủ đề; trình phát nét KanjiVG, chiết tự, chữ dễ nhầm, Sửa nhanh inline (không lộ Kana).",
  },
  {
    href: "/kanji/print",
    name: "In phiếu luyện viết A4",
    icon: Printer,
    summary:
      "Xuất PDF/in giấy A4 từng chữ Hán kèm số thứ tự nét KanjiVG, luôn giữ nền trắng mực đen kể cả khi dùng Dark Mode.",
  },
  {
    href: "/kanji/flashcards",
    name: "Flashcard Kanji SM-2",
    icon: Layers,
    summary:
      "Ôn đến hạn SM-2 hoặc ôn tự do; lọc Tất cả / Chỉ chữ Hán / Chỉ từ ghép; hỗ trợ chấm 1–4, Re-queue Khó và Undo Z.",
  },
  {
    href: "/kanji/quiz",
    name: "Trắc nghiệm Kanji",
    icon: ClipboardCheck,
    summary:
      "6 dạng câu hỏi tự sinh, Nối cặp 4×4, Luyện vô hạn, Bộ đề ngữ cảnh Gemini và công tắc Chỉ chữ đã học.",
  },
  {
    href: "/library",
    name: "Thư viện Từ vựng",
    icon: Library,
    summary:
      "Quản lý bộ thẻ theo cây thư mục lồng nhau, nhãn Tag & cấp JLPT; vào chi tiết bộ thẻ /sets/[id] để chạy 6 chế độ học.",
  },
  {
    href: "/calendar",
    name: "Lịch ôn tập SRS",
    icon: Calendar,
    summary:
      "Xem lịch đến hạn chung cho cả Từ vựng & Kanji, lọc theo mảng, xem chi tiết thẻ cho mọi ngày trên lịch.",
  },
  {
    href: "/mistakes",
    name: "Sổ tay lỗi sai",
    icon: BookmarkX,
    summary:
      "Bảng hợp nhất 2 tab (Kanji & Từ ghép / Thẻ Từ vựng), phát âm TTS, đánh dấu nắm chắc MASTERED và luyện khắc phục ngay.",
  },
  {
    href: "/stats",
    name: "Thống kê chuyên sâu",
    icon: BarChart3,
    summary:
      "Heatmap hoạt động 365 ngày, biểu đồ phân tích tách Từ vựng/Kanji, phân bố trạng thái SM-2 và tải báo cáo JSON.",
  },
  {
    href: "/import-export",
    name: "Nhập / Xuất & Sao lưu",
    icon: FileJson,
    summary:
      "Import Kanji AI, Gemini Quiz, CSV/Text/JSON từ vựng; tạo & khôi phục Backup v3 (hỗ trợ cả file cũ từ learn-kanji & NihoMemo).",
  },
  {
    href: "/settings",
    name: "Cài đặt cục bộ",
    icon: Settings,
    summary:
      "4 tab tinh gọn: Giao diện & font chữ cập nhật tức thì, Mục tiêu ngày & TTS, Phím tắt toàn cục và Quản lý cấu hình.",
  },
] as const

export function GuideOverview() {
  return (
    <div className="flex flex-col gap-6">
      {/* Hero & Kiến trúc hợp nhất 2 mảng */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="text-primary size-5" />
            <span>Hướng dẫn sử dụng Nihongo Study</span>
          </CardTitle>
          <CardDescription className="leading-relaxed">
            <strong>Nihongo Study</strong> là ứng dụng học tiếng Nhật cục bộ hợp
            nhất hai triết lý học bổ trợ cho nhau trong cùng một cơ sở dữ liệu
            PostgreSQL và một động cơ lặp lại ngắt quãng SM-2 duy nhất.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Kiến trúc hợp nhất · 2 mảng</Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="border-border/70 bg-muted/30 flex flex-col gap-2 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-foreground text-sm font-semibold">
                1. Phân hệ Kanji Hán Việt thuần
              </span>
              <Badge variant="outline" className="text-[11px]">
                Không lộ Kana
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Tập trung tuyệt đối vào khả năng{" "}
              <strong className="text-foreground">nhận diện mặt chữ Hán</strong>{" "}
              qua Âm Hán Việt, Bộ thủ gốc &amp; biến thể, Câu chuyện chiết tự
              tiếng Việt, Từ ghép Hán Việt và thứ tự nét KanjiVG. Mọi màn hình
              trong phân hệ Kanji chủ đích giữ sạch âm đọc Kana để não bộ phản
              xạ nghĩa trực tiếp từ mặt chữ.
            </p>
          </div>

          <div className="border-border/70 bg-muted/30 flex flex-col gap-2 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-foreground text-sm font-semibold">
                2. Phân hệ Từ vựng &amp; Ngữ pháp
              </span>
              <Badge variant="outline" className="text-[11px]">
                Kana · TTS · WebP
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Quản lý kho từ vựng &amp; mẫu ngữ pháp theo cây thư mục, nhãn Tag
              và cấp độ JLPT (N5–N1). Hỗ trợ đầy đủ cách đọc Kana, phát âm tự
              động Web Speech API (TTS), câu ví dụ, ảnh minh họa WebP tối ưu và
              6 chế độ luyện tập tương tác.
            </p>
          </div>
        </CardContent>

        <CardFooter className="flex-wrap gap-2">
          <Button render={<Link href="/kanji" />} nativeButton={false}>
            <BookOpen data-icon="inline-start" />
            <span>Học Kanji Hán Việt</span>
          </Button>
          <Button
            variant="outline"
            render={<Link href="/library" />}
            nativeButton={false}
          >
            <Library data-icon="inline-start" />
            <span>Mở Thư viện Từ vựng</span>
          </Button>
          <Button
            variant="outline"
            render={<Link href="/import-export" />}
            nativeButton={false}
          >
            <UploadCloud data-icon="inline-start" />
            <span>Nhập / Xuất &amp; Di trú</span>
          </Button>
        </CardFooter>
      </Card>

      {/* Lộ trình bắt đầu nhanh 4 bước */}
      <section className="flex flex-col gap-3" aria-label="Lộ trình 4 bước">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            Lộ trình bắt đầu nhanh (4 bước)
          </h2>
          <p className="text-muted-foreground text-sm">
            Vòng lặp học tập khép kín từ nạp dữ liệu đến ghi nhớ dài hạn bằng
            SM-2.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_START_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <Card key={item.step} className="justify-between">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl [&>svg]:size-4">
                      <Icon />
                    </div>
                    <CardTitle className="text-sm">{item.title}</CardTitle>
                  </div>
                  <CardAction>
                    <Badge variant="outline">{item.step}</Badge>
                  </CardAction>
                  <CardDescription className="text-xs leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardHeader>
                <CardFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                    render={<Link href={item.href} />}
                    nativeButton={false}
                  >
                    <span>{item.cta}</span>
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Bảng tổng hợp các màn hình */}
      <Card>
        <CardHeader>
          <CardTitle>Bản đồ các màn hình trong ứng dụng</CardTitle>
          <CardDescription>
            Tóm tắt nhanh chức năng và lối tắt tới từng khu vực học tập và quản
            lý.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Màn hình</TableHead>
                <TableHead>Chức năng chính</TableHead>
                <TableHead className="text-right">Mở nhanh</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SCREEN_SUMMARY_ROWS.map((row) => {
                const Icon = row.icon
                return (
                  <TableRow key={row.href}>
                    <TableCell className="align-top whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Icon className="text-muted-foreground size-4 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-medium">{row.name}</span>
                          <code className="text-muted-foreground font-mono text-[11px]">
                            {row.href}
                          </code>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground align-top text-xs leading-relaxed whitespace-normal">
                      {row.summary}
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <Button
                        variant="outline"
                        size="xs"
                        render={<Link href={row.href} />}
                        nativeButton={false}
                      >
                        <span>Mở</span>
                        <ArrowRight data-icon="inline-end" />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
