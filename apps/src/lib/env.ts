import { z } from "zod"

/**
 * Schema xác thực các biến môi trường của ứng dụng (Single-user local)
 */
const envSchema = z.object({
  PORT: z.string().optional().default("30001"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL không được để trống"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:30001"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
})

const parsedEnv = envSchema.safeParse({
  PORT: process.env.PORT,
  DATABASE_URL: process.env.DATABASE_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NODE_ENV: process.env.NODE_ENV,
})

if (!parsedEnv.success) {
  console.error("❌ Lỗi cấu hình biến môi trường:", parsedEnv.error.format())
  throw new Error("Cấu hình biến môi trường không hợp lệ.")
}

export const env = parsedEnv.data
