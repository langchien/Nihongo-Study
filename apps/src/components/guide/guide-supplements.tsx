"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  BookmarkX,
  Check,
  Copy,
  DatabaseBackup,
  FileJson,
  OctagonX,
  PencilLine,
  Play,
  Sparkles,
  Terminal,
} from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

function CommandCopyBlock({
  label,
  command,
  note,
}: {
  label: string
  command: string
  note?: string
}) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      toast.success(`Đã sao chép lệnh: ${command}`)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error("Không thể sao chép vào clipboard.")
    }
  }

  return (
    <div className="bg-muted/30 border-border/70 flex flex-col gap-1.5 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-foreground text-xs font-medium">{label}</span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={handleCopy}
          aria-label={`Sao chép lệnh ${command}`}
        >
          {copied ? (
            <>
              <Check data-icon="inline-start" />
              <span>Đã chép</span>
            </>
          ) : (
            <>
              <Copy data-icon="inline-start" />
              <span>Sao chép</span>
            </>
          )}
        </Button>
      </div>
      <code className="bg-background text-foreground overflow-x-auto rounded-lg px-3 py-2 font-mono text-xs">
        {command}
      </code>
      {note ? (
        <p className="text-muted-foreground text-xs leading-relaxed">{note}</p>
      ) : null}
    </div>
  )
}

export function GuideSupplements() {
  return (
    <Tabs defaultValue="migration" className="flex flex-col gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
        <TabsTrigger value="migration" className="gap-1.5 px-3 py-1.5 text-xs">
          <DatabaseBackup className="size-4" />
          <span>Sao lưu, Di trú &amp; Import</span>
        </TabsTrigger>
        <TabsTrigger value="tips" className="gap-1.5 px-3 py-1.5 text-xs">
          <PencilLine className="size-4" />
          <span>Mẹo học &amp; Sổ lỗi sai</span>
        </TabsTrigger>
        <TabsTrigger value="local" className="gap-1.5 px-3 py-1.5 text-xs">
          <Terminal className="size-4" />
          <span>Lệnh phát triển &amp; KanjiVG</span>
        </TabsTrigger>
      </TabsList>

      {/* Tab 1: Sao lưu, Di trú dữ liệu cũ & Import AI */}
      <TabsContent value="migration" className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-xl">
                <DatabaseBackup className="size-4" />
              </div>
              <CardTitle>
                Di trú dữ liệu từ ứng dụng cũ (learn-kanji &amp; NihoMemo)
              </CardTitle>
            </div>
            <CardAction>
              <Badge variant="secondary">Backup v3 · 22 bảng</Badge>
            </CardAction>
            <CardDescription>
              Động cơ khôi phục tại{" "}
              <Link
                href="/import-export"
                className="text-foreground hover:text-primary font-medium underline underline-offset-4"
              >
                /import-export
              </Link>{" "}
              tự nhận diện 3 định dạng JSON và hợp nhất an toàn trong một giao
              dịch duy nhất.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="bg-muted/30 border-border/60 rounded-xl border p-3">
              <p className="text-foreground font-semibold">
                1. Từ learn-kanji (v1 / v2)
              </p>
              <p className="text-muted-foreground mt-1 leading-relaxed">
                Xuất file <code>learn-kanji-backup.json</code> từ app cũ rồi
                chọn chế độ <strong>Gộp an toàn (Merge)</strong> để giữ nguyên
                cây thư mục bài học, trạng thái <em>Đã học</em>, tiến độ SM-2,
                Bộ đề Gemini và Sổ lỗi sai.
              </p>
            </div>
            <div className="bg-muted/30 border-border/60 rounded-xl border p-3">
              <p className="text-foreground font-semibold">
                2. Từ NihoMemo Backup JSON
              </p>
              <p className="text-muted-foreground mt-1 leading-relaxed">
                Chọn file backup JSON của NihoMemo. Hệ thống tự chuyển đổi bộ
                thẻ, thư mục, nhãn Tag, <code>SRSData</code> →{" "}
                <code>SrsProgress</code> và mục tiêu học sang{" "}
                <code>AppSettings</code>.
              </p>
            </div>
            <div className="bg-muted/30 border-border/60 rounded-xl border p-3">
              <p className="text-foreground font-semibold">
                3. Backup hợp nhất (v3)
              </p>
              <p className="text-muted-foreground mt-1 leading-relaxed">
                Tạo bản sao lưu định kỳ toàn bộ 22 bảng theo khóa tự nhiên
                (Natural Keys). Dùng chế độ <strong>Merge</strong> để gộp thêm
                hoặc <strong>Replace</strong> để khôi phục nguyên trạng.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                  <FileJson className="size-4" />
                </div>
                <CardTitle className="text-base">
                  Import Bài học Kanji &amp; Bộ đề Gemini
                </CardTitle>
              </div>
              <CardAction>
                <Badge variant="outline">Zod 2 mức</Badge>
              </CardAction>
              <CardDescription className="text-xs">
                Copy Prompt mẫu ngay trên trang <code>/import-export</code>, dán
                JSON từ AI để xem trước MỚI / CẬP NHẬT trước khi lưu.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
              <ol className="flex list-decimal flex-col gap-1.5 pl-4">
                <li>
                  Bấm{" "}
                  <strong className="text-foreground">Copy Prompt mẫu</strong>{" "}
                  (Bài học 8–10 chữ Hán hoặc Bộ đề 4 phương án từ Gemini Web).
                </li>
                <li>
                  Dán JSON vào khung kiểm tra để đối chiếu bộ thủ, chiết tự và
                  từ ghép liên quan.
                </li>
                <li>
                  Khi nhập lại bài đã có, tiến độ <em>Đã học</em> và{" "}
                  <em>Sổ lỗi sai</em> luôn được bảo toàn nguyên vẹn.
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                  <Sparkles className="size-4" />
                </div>
                <CardTitle className="text-base">
                  Import &amp; Export Từ vựng đa định dạng
                </CardTitle>
              </div>
              <CardAction>
                <Badge variant="outline">CSV · Text · JSON</Badge>
              </CardAction>
              <CardDescription className="text-xs">
                Nhập nhanh danh sách từ vựng từ bảng tính, ghi chú nhanh hoặc
                file JSON xuất từ bộ thẻ.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
              <ul className="flex list-disc flex-col gap-1.5 pl-4">
                <li>
                  <strong className="text-foreground">CSV / TSV:</strong> Hỗ trợ
                  UTF-8 BOM mở trực tiếp trên Excel không lỗi tiếng Việt &amp;
                  tiếng Nhật.
                </li>
                <li>
                  <strong className="text-foreground">Văn bản thô:</strong> Dán
                  nhanh từng dòng phân tách bằng Tab, dấu phẩy hoặc dấu gạch
                  đứng.
                </li>
                <li>
                  <strong className="text-foreground">JSON bộ thẻ:</strong> Xuất
                  từ <code>/sets/[id]</code> rồi nhập lại nguyên vẹn kể cả nhãn
                  Tag &amp; cấp JLPT.
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Alert variant="destructive">
            <OctagonX />
            <AlertTitle>Lỗi đỏ (Chặn Import — cần sửa JSON)</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-4 text-xs">
                <li>
                  <code>character</code> không phải đúng 1 ký tự chữ Hán hoặc
                  thiếu đúng 1 bộ thủ chính (<code>is_primary = true</code>).
                </li>
                <li>
                  Từ ghép không chứa chữ Hán cha đang khai báo, hoặc{" "}
                  <code>variant_of</code> trỏ về chính bộ thủ đó.
                </li>
                <li>
                  Bộ đề Quiz không có đủ 4 phương án, không có đúng 1 đáp án
                  đúng hoặc thiếu lời giải thích <code>rationale</code>.
                </li>
              </ul>
            </AlertDescription>
          </Alert>

          <Alert className="border-warning/40 bg-warning-subtle text-warning-foreground">
            <AlertTriangle />
            <AlertTitle>
              Cảnh báo vàng (Tự chuẩn hóa — vẫn cho Import)
            </AlertTitle>
            <AlertDescription className="text-foreground/85">
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-4 text-xs">
                <li>
                  Tự động viết hoa <code>han_viet</code>, cắt khoảng trắng thừa
                  và loại phần tử trùng trong <code>similar_kanjis</code> /{" "}
                  <code>topics</code>.
                </li>
                <li>
                  Với Bộ đề Gemini: nhắc kiểm tra nếu có ký tự Kana trong đề
                  Kanji hoặc chữ mục tiêu chưa có trong kho.
                </li>
              </ul>
            </AlertDescription>
          </Alert>
        </div>
      </TabsContent>

      {/* Tab 2: Mẹo học & Sổ lỗi sai */}
      <TabsContent value="tips" className="grid gap-4 md:grid-cols-3">
        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                <PencilLine className="size-4" />
              </div>
              <CardTitle className="text-base">Sửa nhanh Inline</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Chỉnh sửa trực tiếp nội dung chữ Hán hoặc từ ghép ngay khi đang
              học mà không cần import lại file.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
            <p>
              Trên trang{" "}
              <Link
                href="/kanji"
                className="text-foreground hover:text-primary font-medium underline underline-offset-4"
              >
                Học chữ mới
              </Link>
              , bấm nút <strong className="text-foreground">Sửa nhanh</strong>{" "}
              để cập nhật Âm Hán Việt, Nghĩa tiếng Việt, Câu chuyện chiết tự và
              Chữ dễ nhìn nhầm.
            </p>
            <p>
              Bấm trực tiếp vào các chip <em>Chữ dễ nhìn nhầm</em> đã có trong
              kho để nhảy ngay tới thẻ đối chiếu.
            </p>
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                <Play className="size-4" />
              </div>
              <CardTitle className="text-base">
                Trình phát nét KanjiVG
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Quan sát thứ tự từng nét vẽ chuẩn vector giúp ghi nhớ cấu trúc chữ
              Hán bền vững hơn.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Phát / Tạm dừng / Phát lại linh hoạt và đổi tốc độ vẽ giữa{" "}
                <Badge variant="outline">0.5x</Badge>{" "}
                <Badge variant="outline">1x</Badge>{" "}
                <Badge variant="outline">2x</Badge>.
              </li>
              <li>
                Bật hoặc tắt số thứ tự nét tùy mức độ thuộc chữ. Nếu chưa chạy{" "}
                <code>pnpm kanjivg:sync</code>, khung tự hiển thị chữ Hán tĩnh
                cỡ lớn.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                <BookmarkX className="size-4" />
              </div>
              <CardTitle className="text-base">
                Sổ tay lỗi sai hợp nhất
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Gom mọi điểm yếu ở cả hai phân hệ vào một nơi duy nhất để xử lý
              dứt điểm.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>
                Tự ghi nhận khi chấm <strong>Quên (1)</strong> trên Flashcard,
                trả lời sai ở Trắc nghiệm/Learn/Write hoặc nối sai cặp 4×4.
              </li>
              <li>
                Tại{" "}
                <Link
                  href="/mistakes"
                  className="text-foreground hover:text-primary font-medium underline underline-offset-4"
                >
                  /mistakes
                </Link>
                , chọn nhiều mục để tạo phiên luyện khắc phục nhanh hoặc bấm{" "}
                <strong className="text-foreground">Đã nắm chắc</strong> để đánh
                dấu <code>MASTERED</code>.
              </li>
            </ul>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Tab 3: Lệnh phát triển & Chạy cục bộ */}
      <TabsContent value="local" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Chạy phát triển cục bộ (Dev Mode)</CardTitle>
            <CardDescription>
              PostgreSQL 16 chạy trong Docker (cổng <code>54322</code>), Next.js
              chạy trực tiếp bằng pnpm trên cổng <code>30001</code>.
            </CardDescription>
            <CardAction>
              <Badge variant="secondary">Khuyên dùng</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <CommandCopyBlock
              label="1. Khởi động Database PostgreSQL (tại thư mục gốc dự án)"
              command="docker compose up db -d"
              note="Mở PostgreSQL 16 ở cổng 54322 với volume bền vững nihongo_study_pgdata."
            />
            <CommandCopyBlock
              label="2. Đồng bộ nét viết KanjiVG (chạy 1 lần trong thư mục apps/)"
              command="pnpm kanjivg:sync"
              note="Tải file SVG thứ tự nét chuẩn từ KanjiVG về apps/public/kanjivg/."
            />
            <CommandCopyBlock
              label="3. Khởi chạy ứng dụng web (trong thư mục apps/)"
              command="pnpm dev"
              note="Mở trình duyệt tại http://localhost:30001 sau khi Next.js sẵn sàng."
            />
          </CardContent>
        </Card>

        <Card className="justify-between">
          <CardHeader>
            <CardTitle>Cơ sở dữ liệu &amp; Docker Production</CardTitle>
            <CardDescription>
              Các lệnh quản trị Prisma và chạy trọn bộ đóng gói production bằng
              Docker Compose.
            </CardDescription>
            <CardAction>
              <Badge variant="outline">Production Local</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <CommandCopyBlock
              label="Chạy trọn bộ db + app bằng Docker (tại thư mục gốc dự án)"
              command="docker compose up -d --build"
              note="Container tự áp dụng migration Prisma và phục vụ tại http://localhost:30001."
            />
            <CommandCopyBlock
              label="Đồng bộ Prisma Client & Migration (trong thư mục apps/)"
              command="pnpm db:generate && pnpm db:migrate"
              note="Dùng khi cập nhật schema.prisma; thêm pnpm db:seed nếu muốn nạp dữ liệu mẫu."
            />
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Kiểm tra chất lượng mã nguồn:
              </span>
              <div className="flex items-center gap-2">
                <code className="bg-muted rounded px-2 py-0.5 font-mono text-[11px]">
                  pnpm check
                </code>
                <Button
                  variant="outline"
                  size="xs"
                  render={<Link href="/" />}
                  nativeButton={false}
                >
                  <span>Về Tổng quan</span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
