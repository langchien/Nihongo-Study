import type { z } from "zod"

/** Kiểu trả về chuẩn cho Server Actions trong toàn dự án Nihongo Study. */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

/** Helper tạo kết quả thành công. */
export function actionSuccess<T>(data: T): { ok: true; data: T } {
  return { ok: true, data }
}

/** Helper tạo kết quả thất bại. */
export function actionFailure(
  error: string,
  fieldErrors?: Record<string, string[]>
): { ok: false; error: string; fieldErrors?: Record<string, string[]> } {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error }
}

/** Chuyển lỗi Zod thành thông điệp + lỗi theo từng trường. */
export function zodFailure(error: z.ZodError): {
  ok: false
  error: string
  fieldErrors: Record<string, string[]>
} {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_"
    ;(fieldErrors[key] ??= []).push(issue.message)
  }
  return {
    ok: false,
    error: error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.",
    fieldErrors,
  }
}
