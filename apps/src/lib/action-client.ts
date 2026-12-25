import type { z } from "zod"

export type ActionResponse<T = unknown> =
  | { success: true; data: T; error?: never }
  | { success: false; error: string; data?: never }

/**
 * Tiện ích Safe Action Wrapper cho mô hình single-user kèm Zod validation.
 */
export function createValidatedAction<TInput, TOutput>(
  schema: z.ZodType<TInput>,
  handler: (params: { input: TInput }) => Promise<TOutput>
) {
  return async (rawInput: unknown): Promise<ActionResponse<TOutput>> => {
    try {
      const validation = schema.safeParse(rawInput)
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.issues[0]?.message || "Dữ liệu không hợp lệ.",
        }
      }

      const data = await handler({ input: validation.data })
      return { success: true, data }
    } catch (error) {
      console.error("Action error:", error)
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Đã xảy ra lỗi máy chủ khi xử lý yêu cầu.",
      }
    }
  }
}

/**
 * Tiện ích Safe Action Wrapper cho các action đơn giản (ID, FormData...).
 */
export function createSimpleAction<TInput, TOutput>(
  handler: (params: { input: TInput }) => Promise<TOutput>
) {
  return async (input: TInput): Promise<ActionResponse<TOutput>> => {
    try {
      const data = await handler({ input })
      return { success: true, data }
    } catch (error) {
      console.error("Action error:", error)
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Đã xảy ra lỗi máy chủ khi xử lý yêu cầu.",
      }
    }
  }
}
