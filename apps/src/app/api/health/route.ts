import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export const dynamic = "force-dynamic"

const startTime = Date.now()

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
}

/**
 * Endpoint kiểm tra tình trạng máy chủ và kết nối cơ sở dữ liệu PostgreSQL
 * GET /api/health
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`

    return NextResponse.json(
      {
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: Math.floor((Date.now() - startTime) / 1000),
        database: "connected",
        environment: process.env.NODE_ENV || "development",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error("[health] Lỗi kiểm tra kết nối PostgreSQL:", error)
    return NextResponse.json(
      {
        status: "error",
        timestamp: new Date().toISOString(),
        uptime: Math.floor((Date.now() - startTime) / 1000),
        database: "disconnected",
        environment: process.env.NODE_ENV || "development",
        error:
          error instanceof Error ? error.message : "Database connection failed",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }
}
