# AGENTS.md — Quy Tắc Kiến Trúc `Nihongo Study`

## 1. Bối cảnh dự án
- **Đường dẫn app Next.js:** `apps/` (Next.js `16.4.6`, React `19.3.1`, Tailwind CSS v4, Shadcn UI Base UI, PostgreSQL `16` port `54322`, Prisma `7.10.1` với `@prisma/adapter-pg`).
- **Tài liệu nguồn:** `docs/TASK-LIST.md`. Không chỉnh sửa mã nguồn hay dữ liệu của 2 dự án cũ (`p:\Nodejs\learn-kanji`, `p:\Nodejs\quizlet`).

## 2. Bất biến kiến trúc bắt buộc
1. **Mô hình Single-user cục bộ:** Không có Auth/Login/Register/JWT/`User`/`userId`. Cấu hình người dùng, mục tiêu ngày và Streak lưu ở singleton `AppSettings` (`id: "default"`).
2. **Tách biệt mảng Kanji và Từ vựng (không lộ Kana ở Kanji):**
   - Trong `apps/src/app/kanji/` và `apps/src/components/kanji/`, chỉ hiển thị mặt chữ Hán, âm Hán Việt, bộ thủ, chiết tự và nghĩa tiếng Việt. Không hiển thị Hiragana/Katakana.
   - Bắt buộc chạy `pnpm check:rules` mỗi khi sửa phân hệ Kanji.
3. **Động cơ SM-2 duy nhất & đồng bộ nguyên tử 4 bảng:**
   - Toàn bộ chấm điểm Flashcard / luyện tập của cả `CARD`, `KANJI`, `COMPOUND` đi qua `apps/src/lib/srs/sm2.ts` và `recordSrsReviewTx()` trong `apps/src/lib/srs/service.ts` (cập nhật nguyên tử `SrsProgress`, `MistakeBank`, `DailyStats`, `AppSettings`).
   - Múi giờ chuẩn cho ngày học & Streak: `Asia/Ho_Chi_Minh`.
4. **Backup / Restore v3 (22 bảng, Natural Keys):**
   - Schema chính: `nihongo-unified-backup` (`schemaVersion: 3`) tại `apps/src/lib/backup/`.
   - Phải giữ tương thích ngược khi khôi phục `learn-kanji-backup` (v1/v2) và `NihoMemo`.
   - Khi `merge`, không được hạ `isLearned: true` xuống `false` và không ghi đè bản SRS mới hơn bằng bản cũ hơn.
5. **Chế độ in A4 (`/kanji/print`):**
   - `AppShell` phải tự động ẩn Sidebar/Header/FAB khi `pathname.startsWith("/kanji/print")`.
   - Trang in luôn ép nền trắng mực đen kể cả khi ở Dark Mode.

## 3. Quy trình kiểm chứng trước khi hoàn tất thay đổi
Chạy trong `apps/`:
- `pnpm check` (`check:prisma`, `typecheck`, `lint`, `check:rules`, `test`)
- `pnpm build` (khi đổi route, config, server components hoặc Prisma schema)
- `pnpm test:e2e` (khi đổi luồng UI/navigation/API quan trọng)
- Lưu ý: tuân thủ thêm hướng dẫn trong `apps/AGENTS.md` về Next.js 16 (không xóa block `nextjs-agent-rules`).
