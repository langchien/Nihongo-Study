import Link from "next/link"
import {
  ArrowRight,
  BookOpen,
  Brain,
  Flame,
  Library,
  Repeat2,
  Undo2,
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
import { Separator } from "@/components/ui/separator"

const VOCAB_MODES = [
  {
    name: "Flashcard",
    desc: "Lật thẻ kết hợp chấm SM-2 4 mức, tự phát âm TTS, xáo trộn & đảo mặt thẻ.",
  },
  {
    name: "Learn (Học nhanh)",
    desc: "Luyện phản xạ trắc nghiệm kết hợp điền nghĩa thích ứng theo độ nhớ.",
  },
  {
    name: "Write (Luyện gõ)",
    desc: "Gõ chính xác mặt chữ / cách đọc Kana để nhớ sâu chính tả.",
  },
  {
    name: "Listen (Luyện nghe)",
    desc: "Nghe phát âm tiếng Nhật TTS rồi chọn hoặc gõ lại đáp án đúng.",
  },
  {
    name: "Test (Kiểm tra)",
    desc: "Sinh bài kiểm tra tổng hợp chấm điểm phần trăm & lưu nhật ký phiên học.",
  },
  {
    name: "Match (Ghép thẻ)",
    desc: "Trò chơi ghép đôi thuật ngữ — định nghĩa tính giờ rèn tốc độ phản xạ.",
  },
] as const

const SM2_GRADES = [
  {
    key: "1",
    label: "Quên (Again)",
    detail:
      "Đặt lại chu kỳ lặp (lapses +1), lặp lại ngay trong phiên và tự động ghi vào Sổ tay lỗi sai.",
  },
  {
    key: "2",
    label: "Khó (Hard)",
    detail:
      "Rút ngắn hệ số Ease, khoảng cách ôn kế tiếp ngắn hơn; tự đưa về cuối phiên nếu bật Re-queue Khó.",
  },
  {
    key: "3",
    label: "Được (Good)",
    detail:
      "Tăng chu kỳ ôn chuẩn theo thuật toán SuperMemo-2, duy trì nhịp ghi nhớ tự nhiên.",
  },
  {
    key: "4",
    label: "Dễ (Easy)",
    detail:
      "Tăng mạnh hệ số Ease và đẩy lịch ôn xa hơn để tiết kiệm thời gian cho các thẻ khó.",
  },
] as const

export function GuideWorkflows() {
  return (
    <section
      className="flex flex-col gap-6"
      aria-label="Hướng dẫn chi tiết 2 phân hệ và động cơ SM-2"
    >
      {/* Hai phân hệ học song song */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Luồng Kanji Hán Việt */}
        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-xl">
                <BookOpen className="size-4" />
              </div>
              <CardTitle>Luồng học Kanji Hán Việt</CardTitle>
            </div>
            <CardAction>
              <Badge variant="outline">Thuần Hán Việt</Badge>
            </CardAction>
            <CardDescription>
              Học sâu từng mặt chữ Hán qua chiết tự, nét viết chuẩn vector và bộ
              đề trắc nghiệm chuyên biệt.
            </CardDescription>
          </CardHeader>

          <CardContent className="text-muted-foreground flex flex-col gap-3 text-xs leading-relaxed">
            <ul className="flex list-disc flex-col gap-2 pl-4">
              <li>
                <strong className="text-foreground">
                  Học chữ mới (<code>/kanji</code>):
                </strong>{" "}
                Duyệt theo 3 tab <em>Bài học</em> (cây thư mục 4 cấp),{" "}
                <em>Bộ thủ</em> (gộp biến thể về bộ gốc) và <em>Chủ đề</em>. Xem
                nét viết động <strong>KanjiVG</strong>, câu chuyện chiết tự, chữ
                dễ nhầm, Sửa nhanh inline và bấm <em>Đánh dấu đã học</em>.
              </li>
              <li>
                <strong className="text-foreground">
                  In phiếu luyện viết A4 (<code>/kanji/print</code>):
                </strong>{" "}
                Xuất phiếu in A4 hoặc lưu PDF cho cả bài học, mỗi chữ một khung
                nét viết rõ ràng, luôn là giấy trắng mực đen bất kể giao diện
                Sáng hay Tối.
              </li>
              <li>
                <strong className="text-foreground">
                  Flashcard Kanji (<code>/kanji/flashcards</code>):
                </strong>{" "}
                Ôn theo lịch <em>Đến hạn (SM-2)</em> hoặc <em>Ôn tự do</em>; lọc
                linh hoạt <strong>Tất cả / Chỉ chữ Hán / Chỉ từ ghép</strong>.
              </li>
              <li>
                <strong className="text-foreground">
                  Trắc nghiệm Kanji (<code>/kanji/quiz</code>):
                </strong>{" "}
                Hỗ trợ <strong>6 dạng đề tự sinh</strong> (gồm cả Nối cặp 4×4),{" "}
                <strong>Luyện vô hạn</strong>,{" "}
                <strong>Bộ đề ngữ cảnh Gemini</strong> và công tắc{" "}
                <em>Chỉ chữ đã học</em>.
              </li>
            </ul>
          </CardContent>

          <CardFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/kanji" />}
              nativeButton={false}
            >
              <span>Học chữ mới</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/kanji/flashcards" />}
              nativeButton={false}
            >
              <span>Flashcard Kanji</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/kanji/quiz" />}
              nativeButton={false}
            >
              <span>Trắc nghiệm</span>
            </Button>
          </CardFooter>
        </Card>

        {/* Luồng Từ vựng & Ngữ pháp */}
        <Card className="justify-between">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-xl">
                <Library className="size-4" />
              </div>
              <CardTitle>Luồng học Từ vựng &amp; Ngữ pháp</CardTitle>
            </div>
            <CardAction>
              <Badge variant="outline">6 chế độ học</Badge>
            </CardAction>
            <CardDescription>
              Tổ chức bộ thẻ linh hoạt kèm âm đọc Kana, giọng đọc TTS, ảnh WebP
              và nhập liệu đa định dạng.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            <p className="text-muted-foreground text-xs leading-relaxed">
              Tạo thư mục và bộ thẻ trong{" "}
              <Link
                href="/library"
                className="text-foreground hover:text-primary font-medium underline underline-offset-4"
              >
                Thư viện (<code>/library</code>)
              </Link>
              , mở chi tiết bộ thẻ (<code>/sets/[id]</code>) để thêm thẻ thủ
              công, đính kèm ảnh WebP hoặc nhập hàng loạt từ{" "}
              <strong className="text-foreground">
                CSV/TSV, Văn bản thô, JSON
              </strong>{" "}
              tại <code>/import-export</code>.
            </p>

            <div className="grid gap-2 sm:grid-cols-2">
              {VOCAB_MODES.map((mode) => (
                <div
                  key={mode.name}
                  className="bg-muted/30 border-border/60 rounded-xl border p-2.5"
                >
                  <p className="text-foreground text-xs font-semibold">
                    {mode.name}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-[11px] leading-relaxed">
                    {mode.desc}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/library" />}
              nativeButton={false}
            >
              <span>Mở Thư viện</span>
              <ArrowRight data-icon="inline-end" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/tags" />}
              nativeButton={false}
            >
              <span>Nhãn phân loại</span>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Động cơ SM-2 dùng chung & Theo dõi tiến độ */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-xl">
              <Brain className="size-4" />
            </div>
            <CardTitle>
              Động cơ lặp lại ngắt quãng SM-2 dùng chung &amp; Theo dõi tiến độ
            </CardTitle>
          </div>
          <CardAction>
            <Badge variant="secondary">CARD · KANJI · COMPOUND</Badge>
          </CardAction>
          <CardDescription>
            Mọi lượt chấm Flashcard ở cả hai mảng đều cập nhật đồng bộ trong một
            giao dịch duy nhất: tiến độ SRS, nhật ký học hằng ngày, chuỗi Streak
            và Sổ tay lỗi sai.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SM2_GRADES.map((grade) => (
              <div
                key={grade.key}
                className="bg-muted/30 border-border/70 flex flex-col gap-1.5 rounded-xl border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground text-xs font-semibold">
                    {grade.label}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Phím {grade.key}
                  </Badge>
                </div>
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  {grade.detail}
                </p>
              </div>
            ))}
          </div>

          <Separator />

          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <Repeat2 className="text-primary mt-0.5 size-4 shrink-0" />
              <div className="flex flex-col gap-0.5 text-xs">
                <span className="text-foreground font-semibold">
                  Re-queue thẻ Khó cuối phiên
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  Bật/tắt tại{" "}
                  <Link
                    href="/settings"
                    className="text-foreground hover:text-primary font-medium underline underline-offset-4"
                  >
                    Cài đặt
                  </Link>
                  . Khi bật, thẻ chấm mức 2 (Khó) sẽ quay lại cuối hàng đợi của
                  phiên hiện tại cho cả Từ vựng lẫn Kanji.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Undo2 className="text-primary mt-0.5 size-4 shrink-0" />
              <div className="flex flex-col gap-0.5 text-xs">
                <span className="text-foreground font-semibold">
                  Hoàn tác tức thì (Undo · Phím Z)
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  Chấm nhầm thẻ? Nhấn phím <strong>Z</strong> để khôi phục chính
                  xác trạng thái <code>SrsProgress</code> trước đó và đưa thẻ
                  quay lại màn hình ngay lập tức.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Flame className="text-warning mt-0.5 size-4 shrink-0" />
              <div className="flex flex-col gap-0.5 text-xs">
                <span className="text-foreground font-semibold">
                  Streak, Lịch, Lỗi sai &amp; Thống kê
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  Chuỗi Streak tính theo ngày Việt Nam; theo dõi thẻ đến hạn tại{" "}
                  <Link
                    href="/calendar"
                    className="text-foreground hover:text-primary font-medium underline underline-offset-4"
                  >
                    /calendar
                  </Link>
                  , luyện điểm yếu tại{" "}
                  <Link
                    href="/mistakes"
                    className="text-foreground hover:text-primary font-medium underline underline-offset-4"
                  >
                    /mistakes
                  </Link>{" "}
                  và xem Heatmap 365 ngày tại{" "}
                  <Link
                    href="/stats"
                    className="text-foreground hover:text-primary font-medium underline underline-offset-4"
                  >
                    /stats
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
