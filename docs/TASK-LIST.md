# Danh Sách Công Việc Hợp Nhất Dự Án (`Nihongo Study`) — Chia Theo Phase & Phân Bổ Model

> **Dự án đích:** `p:\Nodejs\Nihongo-Study`  
> **Nguồn mã nguồn tái sử dụng:**
> - **Nền tảng (Base):** `p:\Nodejs\quizlet\apps` (NihoMemo — kiến trúc `apps/src/*`, Shadcn UI Base UI, Recharts, 6 chế độ học Từ vựng, TTS, Sharp)
> - **Nguồn chuyển giao (Port):** `p:\Nodejs\learn-kanji\next-app` (Kanji Hán Việt, Chiết tự, Bộ thủ, KanjiVG, In A4, SM-2 chuẩn có Re-queue/Undo, Quiz 6 dạng + Gemini, TanStack Table v9, Backup Natural Keys)
> - **Tài liệu tham khảo cục bộ (đã gitignore):** `.ref-docs/QUIZLET-FEATURES.md`, `.ref-docs/LEAR-KANJI-FEATURES.md`, `.ref-docs/SETUP_LIBRARIES.md`

---

## 1. Kiến Trúc Đã Chốt (Tóm Tắt Nhanh)

- **Mô hình vận hành:** Single-user cục bộ (bỏ hoàn toàn Login/Register/JWT/`User`/`proxy.ts`/`axios`).
- **Cơ sở dữ liệu:** PostgreSQL 16 (`docker-compose.yml`, port `54322`), Prisma ORM `7.10.1` (`@prisma/adapter-pg`), **22 bảng hợp nhất**.
- **Chức năng loại bỏ:** Auth đa tài khoản, Trang Landing tĩnh `/` (thay bằng Dashboard tổng hợp), 5 cột Kanji rời trên `Card`, Import Anki `.apkg` (`better-sqlite3`, `jszip`), trang `/review` riêng của `learn-kanji`, 2 thuật toán SRS chồng chéo (`auto`/`simple`).
- **Chức năng giữ & mở rộng:** Tách 2 mảng nội dung rõ ràng (**Kanji Hán Việt thuần không lộ Kana** + **Từ vựng/Ngữ pháp có Kana, TTS, ảnh WebP `sharp`**), dùng chung **1 động cơ SM-2 chuẩn**, Dashboard tổng hợp `/`, Sổ tay lỗi sai `/mistakes`, Lịch ôn tập `/calendar`, Thống kê 365 ngày `/stats`, Command Palette `⌘K`, Tra từ điển nổi `Alt+J`, Cài đặt cục bộ `/settings` và Backup/Restore v3 (tương thích ngược `learn-kanji` v1/v2 & `NihoMemo`).

---

## 2. Thang Đánh Giá Độ Khó, Tài Nguyên & Khuyến Nghị Chọn Model

| Cấp độ | Ký hiệu | Đặc trưng kỹ thuật | Mức tài nguyên (Ngữ cảnh / File đọc-ghi) | Model khuyến nghị |
| :--- | :---: | :--- | :--- | :--- |
| **Thấp** | `L1 - Thấp` | Copy/xóa file, dọn dependency, chuyển trang tĩnh, sửa config đơn giản, không có logic giao dịch phức tạp. | **Nhẹ** (1–5 file, context `< 15k` tokens) | **Flash / Flash Lite** *(hoặc Low tier)* |
| **Trung bình** | `L2 - Trung bình` | Port nguyên module đã ổn định (đổi đường dẫn, bỏ `userId`, nối lại API), CRUD/DAL/UI tiêu chuẩn, sửa bug rõ nguyên nhân. | **Vừa** (5–15 file, context `15k–45k` tokens) | **Flash / Neon Low–Medium** *(hoặc Medium tier)* |
| **Cao** | `L3 - Cao` | Hợp nhất đa nguồn dữ liệu, nâng cấp state/player học tập phức tạp, viết bộ test E2E/integration, refactor liên tầng nhiều file. | **Lớn** (15–35 file, context `45k–100k` tokens) | **Neon Medium–High / Pro** |
| **Rất cao** | `L4 - Rất cao` | Thiết kế Schema 22 bảng + SQL partial unique index, động cơ SM-2 + DailyStats + Streak nguyên tử 1 transaction, Backup/Restore v3 đa định dạng tương thích ngược. | **Rất lớn** (25+ file, yêu cầu suy luận chặt chẽ chống bug dữ liệu) | **Neon High / Pro (High)** |

---

## 3. Bảng Tổng Quan Tiến Độ & Phân Bổ Tài Nguyên Theo Phase

| Phase | Tên Phase | Số Task | Phân bố độ khó (`L1 / L2 / L3 / L4`) | Phụ thuộc | Có thể chạy song song? |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **Phase 0** | Khởi tạo dự án đích, dọn dependencies & dựng Schema 22 bảng | 6 | `3 / 2 / 0 / 1` | Không | `P0-04`, `P0-05` sau `P0-01` |
| **Phase 1** | Nền tảng lõi (Shell, Design Tokens, AppSettings, SM-2 Engine) | 5 | `1 / 1 / 2 / 1` | Phase 0 | `P1-01` // `P1-04` |
| **Phase 2** | Tái cấu trúc & làm sạch phân hệ Từ vựng (từ NihoMemo) | 6 | `0 / 4 / 2 / 0` | Phase 1 | `P2-03` // `P2-04` sau `P2-01` |
| **Phase 3** | Chuyển giao trọn vẹn phân hệ Kanji Hán Việt (từ Learn-Kanji) | 6 | `1 / 2 / 3 / 0` | Phase 1 | Có thể chạy **song song với Phase 2** |
| **Phase 4** | Hợp nhất phân hệ dùng chung (Dashboard, Mistakes, Calendar, Stats, ⌘K, Settings) | 7 | `1 / 3 / 3 / 0` | Phase 2 & 3 | `P4-02` // `P4-03` // `P4-04` // `P4-05` // `P4-06` |
| **Phase 5** | Trung tâm Nhập / Xuất & Sao lưu / Khôi phục v3 tương thích ngược | 4 | `0 / 2 / 1 / 1` | Phase 2 & 3 | `P5-01` // `P5-02` |
| **Phase 6** | Kiểm thử toàn diện (Unit, Integration, E2E), Docker & Nghiệm thu | 5 | `1 / 2 / 2 / 0` | Phase 4 & 5 | `P6-01` // `P6-02` // `P6-04` |
| **Tổng** | **7 Phases (0 → 6)** | **39 tasks** | **`7 L1 / 16 L2 / 13 L3 / 3 L4`** | — | **Tiết kiệm ~45% thời gian & chi phí model** |

---

## 4. Chi Tiết Danh Sách Công Việc Theo Từng Phase

### Phase 0: Khởi Tạo Dự Án Đích, Dọn Dependencies & Dựng Schema Hợp Nhất

- [x] **P0-01** — **Khởi tạo khung `apps/` từ NihoMemo & dọn sạch module loại bỏ**
  - **Chi tiết:** Copy mã nguồn nền từ `p:\Nodejs\quizlet\apps` sang `p:\Nodejs\Nihongo-Study\apps`; copy dữ liệu mẫu vào `data/vocab-sets/` (từ `quizlet/data/cards`) và `data/kanji-lessons/` (từ `learn-kanji/data`). Xóa toàn bộ Auth (`src/proxy.ts`, `src/lib/auth.ts`, `src/lib/api.ts`, `src/stores/useAuthStore.ts`, `src/stores/useAppStore.ts`, `src/app/(auth)/*`, `src/app/api/auth/*`, `src/components/auth/*`, `src/hooks/auth/*`), Landing (`src/components/landing/*`, `src/hooks/landing/*`), Anki (`src/lib/parsers/anki.ts`, `src/actions/import/import-anki.ts`) và các UI component thừa không dùng trong `src/components/ui/`.
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (thao tác file hệ thống) | **Model khuyến nghị:** `Flash Lite / Flash`
  - **Hoàn thành khi:** Thư mục `apps/` sạch hoàn toàn không còn file Auth, Landing, Anki.

- [x] **P0-02** — **Đồng bộ `package.json`, `next.config.ts`, `pnpm-workspace.yaml`, `.env.example`**
  - **Chi tiết:** Gỡ bỏ `bcryptjs`, `jose`, `axios`, `better-sqlite3`, `jszip`, `input-otp`, `embla-carousel-react`, `react-resizable-panels` và `@types/*` tương ứng. Nâng đồng bộ lên `next@16.4.6`, `react@19.3.1`, `@base-ui/react@^1.9.0`, `@prisma/*@^7.10.1`, `@tanstack/react-table@^9.3.7`, `zod@^4.6.7`. Cấu hình `next.config.ts` (`output: "standalone"`, `serverExternalPackages: ["sharp"]`, `bodySizeLimit: "100mb"`), `pnpm-workspace.yaml` và thêm scripts `typecheck`, `check:prisma`, `check:rules`, `kanjivg:sync`. Cài đặt `pnpm install`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (5 file cấu hình + resolve lockfile) | **Model khuyến nghị:** `Flash / Neon Low`
  - **Hoàn thành khi:** `pnpm install` thành công không lỗi build native trên Windows.

- [x] **P0-03** — **Thiết kế `prisma/schema.prisma` (22 bảng hợp nhất) & Migration đầu tiên**
  - **Chi tiết:** Xây dựng schema hợp nhất gồm: `AppSettings` (singleton), `DailyStats`, `StudySession` (mở rộng `StudyDomain` & `StudyMode`), 5 bảng Từ vựng (`Folder`, `StudySet`, `Card` đã bỏ 5 cột Kanji, `Tag`, `CardTag`), 12 bảng Kanji nguyên vẹn từ `learn-kanji` (`LessonFolder`, `Lesson`, `LessonKanji`, `Kanji`, `Radical`, `KanjiRadical`, `Topic`, `KanjiTopic`, `Compound`, `CompoundKanji`, `QuizSet`, `QuizQuestion`), và 2 bảng lõi hợp nhất (`SrsProgress`, `MistakeBank` dùng chung `LearningItemType { CARD, KANJI, COMPOUND }`). Tạo migration kèm 2 partial unique index SQL mức PostgreSQL cho `lesson_folders`.
  - **Độ khó:** `L4 - Rất cao` | **Tài nguyên:** Rất lớn (đối chiếu 2 schema, index, khóa ngoại, cascade/setNull) | **Model khuyến nghị:** `Neon High / Pro (High)`
  - **Hoàn thành khi:** `pnpm check:prisma`, `pnpm db:generate` và `pnpm db:migrate` pass sạch trên PostgreSQL 16.

- [x] **P0-04** — **Cấu hình `docker-compose.yml` (PostgreSQL 16, port `54322`) & `Dockerfile` standalone**
  - **Chi tiết:** Tạo `docker-compose.yml` ở root dùng `postgres:16-alpine` port `54322:5432`, healthcheck chuẩn. Port `Dockerfile` multi-stage standalone + Prisma 7 từ `learn-kanji` (hỗ trợ `sharp` & `SKIP_KANJIVG_SYNC`).
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (2 file) | **Model khuyến nghị:** `Flash Lite / Flash`
  - **Hoàn thành khi:** `docker compose up db -d` lên trạng thái `healthy` và `/api/health` trả `200 OK`.

- [x] **P0-05** — **Port scripts hệ thống (`sync-kanjivg.mjs`, `check-rules.mjs`, `reset-and-import-kanji.ts`) & đồng bộ KanjiVG**
  - **Chi tiết:** Chuyển các script từ `learn-kanji/next-app/scripts/` sang `apps/scripts/`, cập nhật đường dẫn trong `check-rules.mjs` để kiểm soát bất biến không lộ Kana trong `src/components/kanji/` và `src/app/kanji/`. Chạy `pnpm kanjivg:sync` tải 6.703 file SVG vào `apps/public/kanjivg/`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (4 file script + chạy tải SVG) | **Model khuyến nghị:** `Flash / Neon Low`
  - **Hoàn thành khi:** Tồn tại `apps/public/kanjivg/096fb.svg` và `pnpm check:rules` chạy thành công.

- [x] **P0-06** — **Cập nhật `prisma/seed.ts` cho mô hình Single-user**
  - **Chi tiết:** Viết lại seed tạo bản ghi `AppSettings` (`id: "default"`), tùy chọn nạp mẫu 1–2 bài Minna no Nihongo và bài Kanji mẫu `N5-01` để kiểm thử nhanh (không tạo `User` admin).
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (1–2 file) | **Model khuyến nghị:** `Flash`
  - **Hoàn thành khi:** `pnpm db:seed` chạy idempotent không lỗi.

---

### Phase 1: Nền Tảng Lõi (Shell, Design Tokens, AppSettings & SM-2 Engine)

- [x] **P1-01** — **Hợp nhất `globals.css` & `app/layout.tsx` (Design Tokens, Fonts, Print A4, Dynamic Font Settings)**
  - **Chi tiết:** Gộp semantic tokens `--success`, `--warning`, `--info`, `.bg-dot-grid`, `.print-sheet-scope` và `@media print` A4 từ `learn-kanji` vào `globals.css` (giữ sẵn 3D flip utilities). Thêm CSS rules đọc `data-font-size="sm|md|lg"` & `data-jp-font="noto|gothic|maru"` trên `<html>` (sửa nợ kỹ thuật của NihoMemo). Nạp `Inter` + `Noto_Sans` (`vietnamese`) + `Noto_Sans_JP` trong `layout.tsx`, đọc `AppSettings` từ server để render không bị nháy giao diện.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (3–4 file) | **Model khuyến nghị:** `Flash / Neon Medium`
  - **Hoàn thành khi:** Chuyển Light/Dark/Font Size/JP Font có hiệu lực thật; trang in ép nền trắng mực đen.

- [x] **P1-02** — **Xây dựng `AppShell`, `AppSidebar` (4 nhóm) & `SiteHeader` hợp nhất**
  - **Chi tiết:** Bỏ `NavUser` và mọi check Auth trong layout. Tự động bypass toàn bộ Shell + FAB khi `pathname.startsWith("/kanji/print")`. Tổ chức Sidebar 4 nhóm (Tổng quan, Kanji Hán Việt, Từ vựng & Cây thư mục `NavFolders`, Dữ liệu & Hệ thống) có badge đếm thẻ đến hạn SRS và lỗi sai `ACTIVE`. Tích hợp phím tắt toàn cục: `D` (đổi Theme), `⌘K` (Command Palette), `Ctrl+B` (Sidebar), `?` (Cheatsheet hợp nhất), `Alt+J` (Tra từ điển).
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (10–15 file layout/navigation/modals) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** Điều hướng mượt trên desktop/mobile, phím tắt hoạt động không xung đột với ô input.

- [x] **P1-03** — **Chuẩn hóa `src/lib/action-result.ts`, `src/lib/revalidate.ts` & `src/lib/dal/settings.ts`**
  - **Chi tiết:** Mang chuẩn `ActionResult<T>` + `zodFailure()` từ `learn-kanji` sang dùng thống nhất cho toàn dự án mới. Tạo nhóm hàm `revalidateAfter*` bao phủ cả route Từ vựng lẫn Kanji. Viết DAL đọc/ghi singleton `AppSettings` (`getAppSettings`, `updateAppSettingsAction`, `updateDailyGoalAction` thống nhất biên `1–500` thẻ và `1–720` phút).
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (4 file) | **Model khuyến nghị:** `Flash`
  - **Hoàn thành khi:** Có thể đọc/cập nhật cài đặt và mục tiêu ngày từ Server Component/Action.

- [x] **P1-04** — **Xây dựng Động cơ SM-2 Duy Nhất + Đồng bộ `MistakeBank`, `DailyStats` & Streak**
  - **Chi tiết:** Port nguyên `computeNext`, `previewIntervals`, `formatInterval` từ `learn-kanji/lib/flashcard/srs.ts` sang `src/lib/srs/sm2.ts` và bổ sung `deriveCardStatus()`. Xây dựng `src/lib/srs/service.ts` với `recordSrsReviewTx()` cập nhật nguyên tử 4 bảng (`SrsProgress`, `MistakeBank` khi `AGAIN`, `DailyStats` tách `vocabStudied`/`kanjiStudied`, `AppSettings` cập nhật Streak chuẩn múi giờ `Asia/Ho_Chi_Minh`) và `undoSrsReviewAction()` hoàn tác chính xác. Bổ sung hàm tính `effectiveCurrentStreak` (tự về `0` khi hiển thị nếu quá >1 ngày chưa học).
  - **Độ khó:** `L4 - Rất cao` | **Tài nguyên:** Rất lớn (lõi nghiệp vụ ảnh hưởng toàn app + viết unit test phủ 100%) | **Model khuyến nghị:** `Neon High / Pro (High)`
  - **Hoàn thành khi:** Toàn bộ unit test cho SM-2, status derivation, Streak rollover, Undo và transaction pass 100%.

- [x] **P1-05** — **Chuyển `GET /api/health` & cấu trúc Error/Loading Boundaries chuẩn**
  - **Chi tiết:** Kiểm tra lại `GET /api/health`, port `RouteLoadingSkeleton` và `RouteErrorView` từ `learn-kanji` để áp dụng đồng đều cho mọi route chính.
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (3–4 file) | **Model khuyến nghị:** `Flash Lite / Flash`
  - **Hoàn thành khi:** `/api/health` trả JSON chuẩn; các route có loading/error boundary sạch sẽ.

---

### Phase 2: Tái Cấu Trúc & Làm Sạch Phân Hệ Từ Vựng / Bộ Thẻ (Từ NihoMemo)

- [x] **P2-01** — **Tước bỏ `userId` & 5 cột Kanji thừa khỏi DAL, Schemas & Server Actions Từ vựng**
  - **Chi tiết:** Refactor `src/lib/dal/{folders,sets,cards,tags,study}.ts`, `src/schemas/{folder,set,card,tag,study}.ts`, và `src/actions/vocab/*`. Gỡ mọi `getCurrentUser()` và bộ lọc `userId`; xóa 5 cột Kanji rời khỏi CRUD/Duplicate/Merge thẻ; trỏ truy vấn trạng thái SRS sang `SrsProgress` (`itemType: CARD`). Giữ nguyên `uploadCardImageAction` (`sharp` WebP max `800×800`, 5MB, xóa ảnh cũ).
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Lớn (15–20 file nhưng mẫu biến đổi lặp lại rõ ràng) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** `pnpm typecheck` không còn lỗi liên quan đến `userId` hay 5 cột Kanji cũ trong mảng Từ vựng.

- [x] **P2-02** — **Refactor UI Thư viện (`/library`), Bộ thẻ (`/sets/[id]`), Nhãn (`/tags`, `/tags/[id]`) & Sửa bug form**
  - **Chi tiết:** Xóa Tab 3 Hán tự trong `CreateCardModal`. Sửa bug `useCardForm.ts` (`defaultValues.studySetId`) và `NavFolders` (truyền sẵn `parentId` khi sửa thư mục). Thêm thanh lọc theo `JLPTLevel`, `WordType`, `Tag`, `CardStatus` trên `/sets/[id]` và nút **"Học nhãn này"** trên `/tags/[id]`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (10–15 file UI/hooks) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Tạo/sửa/nhân bản/gộp bộ thẻ, tải ảnh WebP, quản lý thư mục & nhãn hoạt động trơn tru.

- [x] **P2-03** — **Nâng cấp Chế độ Flashcard Từ vựng (`/study/[setId]/flashcard`) lên SM-2 4 nút + Re-queue + Undo**
  - **Chi tiết:** Tái sử dụng kiến trúc hàng đợi `queue-reducer` + `mutationChainRef` chống race condition từ `learn-kanji` kết hợp giao diện thẻ lật 3D, Auto-play, Reverse, Shuffle, TTS, Fullscreen của NihoMemo. Thay 2 nút `Chưa biết/Đã biết` bằng 4 nút SM-2 (`1-4`: Quên / Khó / Được / Dễ kèm nhãn dự báo chu kỳ), nút hoàn tác (`Z`), công tắc lặp lại thẻ Khó và lưu `StudySession` cuối phiên.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (kết hợp state machine của 2 codebase) | **Model khuyến nghị:** `Neon High`
  - **Hoàn thành khi:** Lật thẻ, chấm 1–4, Re-queue, Undo `Z`, TTS, Auto-play đều khớp 100% với DB.

- [x] **P2-04** — **Đấu nối 5 chế độ còn lại (`Learn`, `Test`, `Match`, `Write`, `Listen`) vào lõi SM-2 & `MistakeBank`**
  - **Chi tiết:** Cập nhật `Learn`, `Write`, `Listen` gọi `recordSrsReviewTx` (Đúng → `GOOD`/`EASY`; Sai → `AGAIN` + tự ghi `MistakeBank` `CARD`), giữ nguyên `study-matcher.ts`, gợi ý đa cấp, Override ở Write, chọn tốc độ 0.5x–1.2x ở Listen. Cập nhật `Test` & `Match` lưu `StudySession` (`domain: VOCAB`) và cộng `timeSpent` vào `DailyStats`.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (15–20 file chế độ học) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** Cả 6 chế độ học Từ vựng chạy hoàn chỉnh, ghi nhận đúng thống kê và lỗi sai.

- [x] **P2-05** — **Hỗ trợ học theo tập thẻ mục tiêu (`?mode=due`, `?mode=mistakes`, `?cardIds=...`)**
  - **Chi tiết:** Nâng cấp màn hình chọn chế độ `/study/[setId]` và các trang chế độ học (hoặc thêm route `/study/session/[mode]` dùng chung khi ôn thẻ xuyên suốt nhiều bộ thẻ từ Lịch ôn tập `/calendar` hoặc Sổ lỗi sai `/mistakes`) để nạp đúng danh sách thẻ đến hạn / thẻ sai thay vì khởi tạo lại toàn bộ bộ thẻ như lỗi cũ.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (5–8 file) | **Model khuyến nghị:** `Neon Medium`
  - **Hoàn thành khi:** Bấm ôn tập từ `/calendar` hoặc `/mistakes` mở đúng chính xác các thẻ cần ôn.

- [x] **P2-06** — **Rà soát & tinh chỉnh Hooks TTS (`useTTS`, `useAudioPronounce`) đọc từ `AppSettings`**
  - **Chi tiết:** Đọc mặc định `ttsRate`, `ttsVoice`, `autoPlayAudio`, `keyboardShortcuts` từ `AppSettings` (thay vì `useAuthStore.user.settings`), cung cấp context dùng chung nhẹ phía client.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Nhẹ–Vừa (4–6 file) | **Model khuyến nghị:** `Flash / Neon Low`
  - **Hoàn thành khi:** Thay đổi cấu hình TTS / phím tắt ở `/settings` áp dụng tức thì cho các màn hình học.

---

### Phase 3: Chuyển Giao Trọn Vẹn Phân Hệ Kanji Hán Việt (Từ Learn-Kanji)

> *Lưu ý: Toàn bộ Phase 3 có thể thực hiện **song song** với Phase 2 sau khi Phase 1 hoàn tất.*

- [x] **P3-01** — **Port lõi `ScopePicker` dùng chung & Quản lý Cây thư mục Bài học 4 cấp (`lesson-folders`)**
  - **Chi tiết:** Chuyển `lib/lesson-folders/*`, `lib/quiz/scope.ts` và `features/scope/*` sang `src/lib/kanji/lesson-folders/`, `src/components/kanji/scope/` và `src/actions/kanji/lesson-folders.ts`. Kiểm tra tương thích Base UI `Select`/`Collapsible`/`Checkbox` với `src/components/ui/`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (10–12 file) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Tạo/đổi tên/di chuyển/sắp xếp/tự gom JLPT/xóa thư mục đẩy bài lên cha chạy sạch, chống trùng tên 2 lớp.

- [x] **P3-02** — **Port màn hình Học chữ mới (`/kanji`) + `KanjiStrokePlayer` (KanjiVG) + Sửa nhanh Inline**
  - **Chi tiết:** Chuyển toàn bộ `features/learn/*`, `lib/learn/*`, `lib/kanjivg/*`, `components/kanji-stroke-player.tsx` sang `/kanji`. Giữ trọn vẹn 3 tab Bài học / Bộ thủ gốc & biến thể / Chủ đề, tìm kiếm bỏ dấu tiếng Việt, lưới 4 cột, Hán Việt Recall Dialog, đánh dấu đã học đơn & hàng loạt có Hoàn tác, sửa nhanh inline cấm Kana, nhảy chữ dễ nhầm.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (20–25 file) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** `/kanji` hiển thị đầy đủ nét viết KanjiVG, chuyển tab/nhóm mượt, `check:rules` pass 100%.

- [x] **P3-03** — **Port màn hình In phiếu luyện tập A4 / Xuất PDF (`/kanji/print`)**
  - **Chi tiết:** Chuyển `app/learn/print/page.tsx`, `lib/learn/print-data.ts`, `features/learn/kanji-print-sheet.tsx`, `print-controls.tsx` sang `/kanji/print`. Đọc SVG trực tiếp trên server từ `apps/public/kanjivg/`, cập nhật liên kết quay lại `/kanji?tab=...&group=...`.
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (5–6 file, logic độc lập) | **Model khuyến nghị:** `Flash`
  - **Hoàn thành khi:** Mở `/kanji/print` khi Dark Mode vẫn hiển thị nền trắng mực đen, mỗi chữ đúng 1 trang A4 có số nét.

- [x] **P3-04** — **Port & mở rộng Flashcard Kanji SM-2 (`/kanji/flashcards`) tích hợp tùy chọn của `/review`**
  - **Chi tiết:** Chuyển `features/flashcards/*` sang `/kanji/flashcards`. Nối `loadFlashcardDeck`, `gradeFlashcard`, `undoFlashcardGrade` vào lõi `SrsProgress` (`KANJI`/`COMPOUND`) + `recordSrsReviewTx` (tự động ghi `DailyStats.kanjiStudied`, Streak, `MistakeBank` và lưu `StudySession` `KanjiFlashcard`). Bổ sung bộ lọc loại thẻ **`Tất cả | Chỉ chữ Hán | Chỉ từ ghép`** (gộp từ `/review` đã bỏ) cùng 2 chế độ `Đến hạn (SRS)` và `Tất cả (Ôn tự do)`.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (15–20 file + nối vào lõi SRS/Stats mới) | **Model khuyến nghị:** `Neon High`
  - **Hoàn thành khi:** Lật thẻ, chấm 1–4, Re-queue, Undo `Z`, lọc loại thẻ hoạt động chuẩn và cộng ngay vào Dashboard/Calendar/Heatmap.

- [x] **P3-05** — **Port & mở rộng Trắc nghiệm Kanji (`/kanji/quiz`) — 6 dạng tự sinh + Gemini Quiz + Công tắc `Chỉ chữ đã học`**
  - **Chi tiết:** Chuyển `features/quiz/*` (6 generators, `MatchingQuestionCard`, `GeminiQuizPanel`, `QuizPlayer`, Luyện vô hạn) sang `/kanji/quiz`. Bổ sung công tắc **`Chỉ chữ đã học`** và cây chọn nhiều bài (gộp nốt phần còn lại của `/review`). Đấu nối ghi lỗi vào `MistakeBank` hợp nhất và lưu `StudySession` (`KanjiQuiz` / `GeminiQuiz`) + `DailyStats` (`timeSpent`, `kanjiStudied`) + Streak khi kết thúc phiên.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (20–25 file) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** Đủ 6 dạng câu hỏi, Nối cặp 4×4, Luyện vô hạn, Bộ đề Gemini và query params `?source=...` hoạt động hoàn hảo.

- [x] **P3-06** — **Port & mở rộng Công cụ Tra từ điển Nhật nổi (`KanjiTranslatorFab` `Alt+J` + `/api/japanese-lookup`)**
  - **Chi tiết:** Chuyển `features/translator/*`, `lib/japanese-lookup*.ts`, `lib/rate-limit.ts`, `app/api/japanese-lookup/route.ts`. Mở rộng truy vấn DB local tìm đồng thời trong `Compound`, `Kanji` **và `Card` từ vựng** (hiển thị badge bộ thẻ chứa từ đó). Cập nhật danh sách route tự ẩn FAB: `/study/*`, `/kanji/flashcards`, `/kanji/quiz`, `/kanji/print`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (8–10 file) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Bôi đen chữ + `Alt+J` trả kết quả cả 3 bảng local + API ngoài, công tắc âm đọc Nhật mặc định tắt.

---

### Phase 4: Hợp Nhất Các Phân Hệ Dùng Chung

- [x] **P4-01** — **Xây dựng Trang chủ `/` — Dashboard Tổng Hợp (và redirect `/dashboard` → `/`)**
  - **Chi tiết:** Viết `src/lib/dal/dashboard.ts` chạy `Promise.all` tổng hợp chỉ số của cả 2 mảng. Xây dựng `/` gồm: Welcome Banner + Streak thực tế + Hộp thoại Mục tiêu ngày, 4 KPI hợp nhất (Hôm nay tách Từ vựng/Kanji, Cần ôn SRS hôm nay, Tiến độ kho Kanji, Sổ lỗi sai `ACTIVE`), 2 biểu đồ Recharts (7 ngày tách 2 mảng + Hiệu suất 9 `StudyMode`), Cây tiến độ bài học Kanji (thu gọn được) + 6 Bộ thẻ Từ vựng gần đây + 5 Phiên học gần nhất + Top 5 mục hay sai.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (15–20 file DAL + UI Dashboard + Recharts) | **Model khuyến nghị:** `Neon High`
  - **Hoàn thành khi:** Mở `/` tải nhanh, biểu đồ và số liệu khớp tuyệt đối với DB ở cả 2 mảng.

- [x] **P4-02** — **Hợp nhất Sổ tay lỗi sai (`/mistakes`) bằng TanStack Table v9 cho cả 3 loại mục**
  - **Chi tiết:** Xây dựng `/mistakes` với 2 tab rõ ràng: **Tab 1 — Kanji & Từ ghép** (kế thừa nguyên bảng TanStack Table v9, lọc Chữ đơn/Từ ghép, đánh dấu nắm chắc, luyện Quiz drill tại chỗ) và **Tab 2 — Từ vựng (`CARD`)** (lọc theo Bộ thẻ/JLPT, nút loa TTS, đánh dấu nắm chắc `MASTERED`, nút ôn nhanh mở đúng tập thẻ đã chọn theo Flashcard/Learn/Write).
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (12–15 file) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** Đánh dấu nắm chắc & luyện khắc phục hoạt động cho cả Kanji, Từ ghép và Thẻ từ vựng.

- [x] **P4-03** — **Hợp nhất Lịch ôn tập SRS (`/calendar`) cho cả Từ vựng & Kanji**
  - **Chi tiết:** Viết lại `src/lib/dal/calendar.ts` đọc từ `SrsProgress` chung, hỗ trợ bộ lọc **`Tất cả | Từ vựng | Kanji & Từ ghép`**. Sửa giới hạn cũ: hiển thị chi tiết danh sách thẻ đến hạn cho **mọi ngày được chọn trên lịch** (không chỉ riêng hôm nay). Gắn 2 nút hành động thực tế: **"Ôn X thẻ Từ vựng đến hạn"** và **"Ôn Y thẻ Kanji đến hạn"**.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (6–8 file) | **Model khuyến nghị:** `Neon Medium`
  - **Hoàn thành khi:** Lịch tháng, thanh dự báo 7 ngày và bảng chi tiết hiển thị chính xác thẻ quá hạn & sắp đến hạn của cả 2 mảng.

- [x] **P4-04** — **Hợp nhất Thống kê chuyên sâu (`/stats` & `GET /api/stats/export`) + Sửa 2 bug cũ**
  - **Chi tiết:** Cập nhật 3 tab của `/stats`: (1) Tổng quan 365 ngày + **sửa bug Tooltip Heatmap chia `timeSpent` cho 60 hai lần**; (2) Phân tích chi tiết + **sửa bug bộ lọc `Tất cả` (`all`) bị fallback 30 ngày** + biểu đồ tách Từ vựng/Kanji + PieChart `SrsProgress` lọc theo mảng + Top 5 Bộ thẻ & Top 5 Bài học Kanji; (3) Lịch sử phiên học lọc theo `domain` & `mode`. Cập nhật JSON xuất tại `/api/stats/export`.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (10–14 file DAL + Recharts + Export) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** Heatmap, bộ lọc `all`, biểu đồ tách mảng và file export JSON chính xác 100%.

- [x] **P4-05** — **Mở rộng Tìm kiếm toàn cục Command Palette (`⌘K`) xuyên suốt 2 mảng + Điều hướng bàn phím**
  - **Chi tiết:** Mở rộng `src/lib/dal/search.ts` truy vấn song song 6 nhóm (`Kanji` có tìm bỏ dấu Hán Việt/nghĩa, `Compound`, `Lesson`, `StudySet`, `Card`, `Folder & Tag`). Sửa thiếu sót cũ: dùng `cmdk` chuẩn để hỗ trợ điều hướng đầy đủ bằng mũi tên `↑`/`↓` và `Enter`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (4–5 file) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Nhấn `⌘K` gõ từ tiếng Việt, Kanji hay Hiragana tìm ra ngay kết quả của cả 2 mảng và mở được bằng phím `Enter`.

- [x] **P4-06** — **Tinh gọn Trang Cài đặt cục bộ (`/settings` — 4 Tabs)**
  - **Chi tiết:** Xóa Tab Hồ sơ / Đổi mật khẩu. Chuyển 4 tab còn lại (**Giao diện**, **Học tập & TTS**, **Phím tắt**, **Dữ liệu**) sang đọc/lưu qua `AppSettings`. Bảo đảm đổi `fontSize` & `japaneseFont` cập nhật tức thì trên `<html>`, đổi `requeueHardEnabled` có hiệu lực ở cả Flashcard Từ vựng và Kanji.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (6–8 file) | **Model khuyến nghị:** `Flash / Neon Low`
  - **Hoàn thành khi:** Toàn bộ thiết lập lưu bền vững vào `app_settings` và có tác dụng thật trên giao diện.

- [x] **P4-07** — **Xây dựng Trang Hướng dẫn sử dụng hợp nhất (`/guide`)**
  - **Chi tiết:** Port `features/guide/*` từ `learn-kanji`, bổ sung hướng dẫn mảng Từ vựng (6 chế độ học, CSV/Text/JSON import), giải thích SM-2 dùng chung, hướng dẫn migrate dữ liệu cũ và bảng phím tắt toàn ứng dụng.
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (4–5 file nội dung tĩnh) | **Model khuyến nghị:** `Flash Lite / Flash`
  - **Hoàn thành khi:** `/guide` render tĩnh không query DB, trình bày rõ ràng, đủ lệnh copy 1 chạm.

---

### Phase 5: Trung Tâm Nhập / Xuất & Sao Lưu / Khôi Phục v3 Hợp Nhất (`/import-export`)

- [ ] **P5-01** — **Port 2 Tab Import Kanji AI (Bài học Kanji 6 bước + Bộ đề Quiz Gemini)**
  - **Chi tiết:** Chuyển nguyên `features/import/pipeline/*`, `lib/import/{lesson-schema,quiz-set-schema,prompts,03-import-contract.json}` và UI `LessonImportPanel` + `QuizImportPanel` sang Tab 1 & Tab 2 của `/import-export`. Đảm bảo transaction 30s, bất biến giữ `isLearned`, backfill chéo `CompoundKanji` & `QuizQuestion`, và gọi `revalidateAfterImport()`.
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (15–18 file pipeline + schema) | **Model khuyến nghị:** `Neon High`
  - **Hoàn thành khi:** Nạp mẫu `N5-01` và 1 bộ đề Gemini thành công, re-import không làm mất `isLearned`.

- [ ] **P5-02** — **Giữ & sửa lỗi 3 Tab Import Từ vựng (CSV/TSV, Văn bản thô, JSON) + Export Bộ thẻ**
  - **Chi tiết:** Giữ nguyên parser CSV, Text, JSON và API `/api/export/set/[id]` (JSON/CSV UTF-8 BOM RFC 5987), `/api/export/all` (đã bỏ `userId`). **Sửa bug lệch schema JSON:** cập nhật `ImportJSONSchema` chấp nhận cả `name` lẫn `setName`, và bọc `createImportedStudySet` vào `prisma.$transaction`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (8–10 file) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Export 1 bộ thẻ JSON rồi Import lại trực tiếp không cần sửa file; CSV mở Excel không lỗi font.

- [ ] **P5-03** — **Xây dựng Động cơ Backup & Restore v3 (22 bảng Natural Keys, 1 Transaction, Tương thích ngược 3 định dạng)**
  - **Chi tiết:** Mở rộng kiến trúc `learn-kanji/lib/backup/*` lên `schemaVersion: 3` (`format: "nihongo-unified-backup"`) bao phủ đủ **22 bảng** bằng Natural Keys (giới hạn 50MB, 1 `$transaction(60s)`, 2 chế độ `merge` an toàn & `replace` xóa sạch theo thứ tự khóa ngoại). Hỗ trợ `z.discriminatedUnion` tự nhận diện & khôi phục chuẩn cả:
    1. `nihongo-unified-backup` (v3)
    2. `learn-kanji-backup` (v1 & v2 — giữ nguyên `isLearned`, SM-2, Sổ lỗi sai, Gemini Quiz)
    3. `NihoMemo` backup JSON (tự map `SRSData` → `SrsProgress`, `UserGoal` + `settings` → `AppSettings`, bỏ 5 cột Kanji thừa).
  - **Độ khó:** `L4 - Rất cao` | **Tài nguyên:** Rất lớn (schema phức tạp, thứ tự FK 22 bảng, merge conflict rules, chống mất dữ liệu) | **Model khuyến nghị:** `Neon High / Pro (High)`
  - **Hoàn thành khi:** Export/Restore v3 round-trip không mất 1 trường; import thử file backup thật từ cả 2 app cũ thành công ở chế độ `merge`.

- [ ] **P5-04** — **Hoàn thiện giao diện Trung tâm `/import-export` (6 Tabs) & Hộp thoại xác nhận khôi phục**
  - **Chi tiết:** Lắp ráp 6 tab gọn gàng, hiển thị `BackupPreviewCard` (thống kê 22 bảng + nhận diện phiên bản file v1/v2/NihoMemo/v3) và `AlertDialog` xác nhận chặt khi chọn chế độ `replace`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (5–6 file UI) | **Model khuyến nghị:** `Flash / Neon Low`
  - **Hoàn thành khi:** Luồng preview → confirm → thông báo kết quả rõ ràng cho cả 6 tab.

---

### Phase 6: Kiểm Thử Toàn Diện, Đóng Gói Docker & Nghiệm Thu

- [ ] **P6-01** — **Chuyển & mở rộng bộ Unit Tests (Vitest) cho toàn bộ lõi nghiệp vụ**
  - **Chi tiết:** Gom toàn bộ unit test của cả 2 dự án về Vitest (`tests/unit/`): `sm2.test.ts`, `study-matcher.test.ts`, `parsers.test.ts`, `kanji-import.test.ts`, `folder-tree.test.ts`, `quiz-generator.test.ts`, `radical-group.test.ts`, `inline-edit.test.ts`, `backup-v3.test.ts` (gồm test tương thích ngược `learn-kanji` v2 & `NihoMemo`).
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (10–14 file test) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** `pnpm test` pass 100% không skip test quan trọng.

- [ ] **P6-02** — **Viết mới bộ E2E Tests (Playwright Chromium) cho các luồng hợp nhất**
  - **Chi tiết:** Viết lại `tests/e2e/` (bỏ toàn bộ test Auth cũ): (1) Dashboard `/` + Theme `D` + Settings; (2) Luồng Từ vựng (CRUD Set/Card + Flashcard SM-2 + Undo); (3) Luồng Kanji (Import `N5-01` → `/kanji` → `/kanji/print` A4 → `/kanji/flashcards` → `/kanji/quiz`); (4) Luồng Hợp nhất (`/mistakes`, `/calendar`, `/stats`, `⌘K`, `Alt+J`, Backup/Restore v3).
  - **Độ khó:** `L3 - Cao` | **Tài nguyên:** Lớn (5–6 spec files + cấu hình Playwright) | **Model khuyến nghị:** `Neon Medium–High`
  - **Hoàn thành khi:** `pnpm test:e2e` pass 100% trên Chromium headless.

- [ ] **P6-03** — **Chạy toàn bộ cổng chất lượng (`check:prisma`, `typecheck`, `lint`, `check:rules`, `build`) & sửa tồn đọng**
  - **Chi tiết:** Rà soát và xử lý dứt điểm mọi cảnh báo TypeScript strict, ESLint, Prettier, quy tắc cấm Kana ở mảng Kanji và kiểm tra build production `output: 'standalone'`.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (tùy số lỗi phát sinh khi tích hợp) | **Model khuyến nghị:** `Neon Medium`
  - **Hoàn thành khi:** `pnpm check && pnpm build` trả exit code `0`.

- [ ] **P6-04** — **Kiểm chứng Build Docker Production & Viết `README.md` dự án mới**
  - **Chi tiết:** Chạy thử `docker compose build` / `docker build --build-arg SKIP_KANJIVG_SYNC=1`, cập nhật `README.md` và `AGENTS.md` hướng dẫn chạy dev/prod, sync KanjiVG, migrate dữ liệu cũ.
  - **Độ khó:** `L1 - Thấp` | **Tài nguyên:** Nhẹ (2–3 file tài liệu & test build) | **Model khuyến nghị:** `Flash`
  - **Hoàn thành khi:** Docker image build thành công và chạy được `prisma migrate deploy && node server.js`.

- [ ] **P6-05** — **Nghiệm thu thực tế (UAT) & Di trú dữ liệu thật từ 2 ứng dụng cũ**
  - **Chi tiết:** Export backup từ `learn-kanji` và `NihoMemo` đang dùng thật → Restore `merge` vào ứng dụng mới → kiểm tra chéo dữ liệu Kanji, Từ vựng, ảnh thẻ, lịch SRS, Sổ từ sai, Heatmap và in thử 1 bài A4 PDF.
  - **Độ khó:** `L2 - Trung bình` | **Tài nguyên:** Vừa (kiểm thử thực tế end-to-end) | **Model khuyến nghị:** `Neon Low–Medium`
  - **Hoàn thành khi:** Dữ liệu thật chuyển sang đủ 100%, không lỗi console, sẵn sàng thay thế hoàn toàn 2 app cũ.

---

## 5. Gợi Ý Quy Trình Phân Bổ Model Khi Thực Thi Để Tối Ưu Chi Phí & Chất Lượng

1. **Chỉ dùng Model mạnh nhất (`L4`: Neon High / Pro High) cho đúng 3 điểm nút kiến trúc:**
   - `P0-03` (Schema 22 bảng + migration SQL)
   - `P1-04` (Động cơ SM-2 duy nhất + giao dịch đồng bộ 4 bảng + Streak + Undo)
   - `P5-03` (Backup/Restore v3 Natural Keys tương thích ngược 3 định dạng)
2. **Dùng Model cân bằng (`L2–L3`: Flash / Neon Medium) cho phần lớn công việc chuyển giao & hợp nhất UI/DAL** (chiếm 29/39 tasks), tận dụng tối đa mã nguồn đã chạy ổn định từ 2 dự án cũ thay vì viết mới từ đầu.
3. **Dùng Model nhẹ nhất (`L1`: Flash Lite / Flash) cho 7 task dọn file, cấu hình Docker, trang in A4, seed và tài liệu `/guide` / `README.md`.**
4. **Song song hóa:** Ngay sau khi hoàn tất **Phase 1**, có thể giao **Phase 2 (Từ vựng)** và **Phase 3 (Kanji)** cho 2 luồng/agent làm song song vì hai phân hệ nằm ở 2 namespace thư mục và route tách biệt nhau hoàn toàn.
