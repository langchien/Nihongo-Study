# Nihongo Study — Nền tảng Học Tiếng Nhật Hợp Nhất (Local Single-User)

Ứng dụng học tiếng Nhật chạy cục bộ dành cho một người dùng, hợp nhất hai mảng nội dung tách biệt nhưng dùng chung một động cơ **SM-2 SRS**:

- **Kanji Hán Việt** *(chuyển giao từ `learn-kanji`)*: Mặt chữ, âm Hán Việt, chiết tự tiếng Việt, bộ thủ gốc & biến thể, từ ghép, thứ tự nét viết **KanjiVG**, in phiếu luyện tập **A4 PDF**, Flashcard SM-2 có Re-queue/Undo, Trắc nghiệm 6 dạng + Gemini Quiz. **Bất biến tuyệt đối:** không lộ âm đọc Kana ở giao diện phân hệ Kanji.
- **Từ vựng & Ngữ pháp** *(kế thừa từ `NihoMemo`)*: Quản lý Thư mục/Bộ thẻ/Nhãn, ảnh thẻ **WebP (`sharp`)**, phát âm **TTS**, 6 chế độ học (`Flashcard`, `Learn`, `Test`, `Match`, `Write`, `Listen`), so khớp đáp án thông minh, nhập CSV/TSV/Văn bản thô/JSON.
- **Phân hệ dùng chung**: Dashboard tổng hợp `/`, Sổ tay lỗi sai `/mistakes` (TanStack Table v9), Lịch ôn tập SRS `/calendar`, Thống kê 365 ngày `/stats`, Command Palette `⌘K` / `Ctrl+K`, Tra từ điển nổi `Alt+J`, Cài đặt cục bộ `/settings`, Hướng dẫn `/guide`, và Trung tâm Nhập/Xuất/Sao lưu v3 `/import-export`.

## 1. Kiến trúc công nghệ

| Thành phần | Phiên bản / Công nghệ |
| :--- | :--- |
| Framework | Next.js `16.4.6` (`App Router`, `output: "standalone"`), React `19.3.1`, TypeScript strict |
| UI & Styling | Tailwind CSS v4, Shadcn UI (`@base-ui/react`), Lucide Icons, Recharts, TanStack Table v9, `cmdk`, `sonner` |
| Database & ORM | PostgreSQL `16` (Docker port `54322`), Prisma ORM `7.10.1` (`@prisma/adapter-pg`), **22 bảng hợp nhất** |
| Media & Validation | `sharp` (tối ưu ảnh WebP tối đa `800×800`), `zod` v4 |
| Testing | Vitest (Unit) & Playwright Chromium (E2E) |

## 2. Chạy môi trường phát triển (Dev)

```bash
# 1. Khởi động PostgreSQL 16 (port 54322)
docker compose up db -d

# 2. Cài đặt thư viện
cd apps
pnpm install

# 3. Tạo file môi trường nếu chưa có
cp .env.example .env

# 4. Áp dụng migration & sinh Prisma Client
pnpm db:generate
pnpm db:migrate

# 5. Đồng bộ 6.703 file SVG nét viết KanjiVG vào apps/public/kanjivg/
pnpm kanjivg:sync

# 6. (Tùy chọn) Seed dữ liệu mẫu idempotent
pnpm db:seed

# 7. Chạy dev server tại http://localhost:30001
pnpm dev
```

## 3. Chạy Production với Docker Compose

```bash
# Build & khởi chạy cả db + app tại http://localhost:30001
docker compose up -d --build
```

> Khi container `app` khởi động, lệnh mặc định sẽ tự chạy `prisma migrate deploy && node server.js`.
> Nếu đã có sẵn thư mục `apps/public/kanjivg/`, có thể build nhanh hơn với `--build-arg SKIP_KANJIVG_SYNC=1`.

## 4. Di trú dữ liệu từ 2 ứng dụng cũ

Vào trang **`/import-export` → Tab `Sao lưu & Khôi phục`**:

1. **Từ `learn-kanji` (v1 hoặc v2):** Tải file backup JSON từ ứng dụng cũ (`/api/backup/export`), chọn chế độ **`Gộp bổ sung (An toàn)`** để nạp toàn bộ thư mục bài học, 32 bài, chữ Hán (bảo toàn `isLearned`), từ ghép, bộ đề Gemini, lịch SRS và Sổ lỗi sai.
2. **Từ `NihoMemo` (`quizlet`):** Chọn file backup JSON có `"app": "NihoMemo"` ở chế độ **`Gộp bổ sung (An toàn)`**. Hệ thống tự động bỏ 5 cột Kanji cũ trên `Card`, ánh xạ `SRSData` → `SrsProgress`, ánh xạ mục tiêu & cài đặt → `AppSettings` và quy đổi `lastStudyDate` theo múi giờ `Asia/Ho_Chi_Minh`.
3. **Sao lưu hợp nhất v3 (`nihongo-unified-backup`):** Bao phủ đủ 22 bảng bằng Natural Keys, hỗ trợ cả `merge` (an toàn) và `replace` (khôi phục nguyên trạng trong 1 transaction).

## 5. Phím tắt toàn cục

| Phím tắt | Chức năng |
| :--- | :--- |
| `Ctrl+K` / `⌘K` | Mở Command Palette tìm kiếm xuyên suốt 2 mảng |
| `Alt+J` | Mở Tra từ điển Nhật nổi (tự động lấy văn bản đang bôi đen) |
| `D` | Chuyển đổi nhanh giao diện Sáng / Tối |
| `Ctrl+B` | Thu gọn / mở rộng thanh bên (Sidebar) |
| `?` | Mở bảng tra cứu phím tắt |

## 6. Lệnh kiểm thử & cổng chất lượng

Chạy trong thư mục `apps/`:

```bash
pnpm check:prisma   # Xác thực prisma/schema.prisma
pnpm typecheck      # Kiểm tra TypeScript strict (tsc --noEmit)
pnpm lint           # ESLint
pnpm check:rules    # Kiểm soát bất biến không lộ Kana trong phân hệ Kanji
pnpm test           # Chạy toàn bộ Unit Tests (Vitest)
pnpm test:coverage  # Báo cáo độ phủ Unit Tests
pnpm check          # Chạy toàn bộ 5 cổng trên
pnpm test:e2e       # Chạy bộ E2E Tests trên Playwright Chromium
pnpm build          # Build production (output: "standalone")
```
