# Nihongo Study — Web App (`apps/`)

Thư mục này chứa ứng dụng Next.js `16.4.6` (App Router, `output: "standalone"`) của dự án **Nihongo Study**.
Xem hướng dẫn cài đặt, Docker, di trú dữ liệu và kiểm thử đầy đủ tại [../README.md](../README.md).

## Scripts chính

| Script              | Mô tả                                                               |
| :------------------ | :------------------------------------------------------------------ |
| `pnpm dev`          | Chạy Next.js dev server tại `http://localhost:30001`                |
| `pnpm build`        | `prisma generate && next build` (sinh `.next/standalone/server.js`) |
| `pnpm start`        | Chạy production server tại port `30001`                             |
| `pnpm check`        | Chạy `check:prisma`, `typecheck`, `lint`, `check:rules`, `test`     |
| `pnpm test:e2e`     | Chạy E2E tests bằng Playwright Chromium                             |
| `pnpm db:migrate`   | Tạo/áp dụng Prisma migration ở môi trường dev                       |
| `pnpm db:deploy`    | Áp dụng migration ở môi trường production                           |
| `pnpm db:seed`      | Nạp dữ liệu mẫu idempotent (single-user)                            |
| `pnpm kanjivg:sync` | Tải 6.703 file SVG nét viết KanjiVG vào `public/kanjivg/`           |
