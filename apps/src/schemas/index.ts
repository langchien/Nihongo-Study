import { z } from "zod"

/**
 * Re-export Enums schema
 */
export * from "./enums"

/**
 * Schema phản hồi Health Check endpoint
 */
export const HealthCheckResponseSchema = z.object({
  status: z.enum(["ok", "error"]),
  timestamp: z.string(),
  uptime: z.number(),
  database: z.enum(["connected", "disconnected"]),
  environment: z.string(),
})

export type HealthCheckResponseDTO = z.infer<typeof HealthCheckResponseSchema>

// Export toàn bộ schemas từ các modules
export * from "./settings"
export * from "./card"
export * from "./set"
export * from "./folder"
export * from "./tag"
export * from "./srs"
export * from "./session"
export * from "./stats"
export * from "./goals"
export * from "./calendar"
export * from "./import-export"
