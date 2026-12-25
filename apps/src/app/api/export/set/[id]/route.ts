import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  buildExportContentDisposition,
  serializeStudySetToCsv,
  serializeStudySetToJson,
} from "@/lib/export-vocab"

export const dynamic = "force-dynamic"

/**
 * GET /api/export/set/[id] — Xuất dữ liệu của một bộ thẻ ra JSON hoặc CSV
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { searchParams } = new URL(req.url)
    const format = searchParams.get("format") || "json"

    const studySet = await prisma.studySet.findUnique({
      where: { id },
      include: {
        folder: {
          select: { id: true, name: true },
        },
        cards: {
          orderBy: { order: "asc" },
          include: {
            cardTags: {
              include: { tag: true },
            },
            srsProgress: true,
          },
        },
      },
    })

    if (!studySet) {
      return NextResponse.json(
        { error: "Bộ thẻ không tồn tại." },
        { status: 404 }
      )
    }

    // 1. Xuất định dạng CSV
    if (format === "csv") {
      const csvContent = serializeStudySetToCsv(studySet.cards)

      return new NextResponse(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": buildExportContentDisposition(
            studySet.name,
            "csv"
          ),
          "Cache-Control": "no-store",
        },
      })
    }

    // 2. Xuất định dạng JSON chuẩn Nihongo Study v2.0.0
    const exportData = serializeStudySetToJson(studySet)

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": buildExportContentDisposition(
          studySet.name,
          "json"
        ),
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("❌ Lỗi GET /api/export/set/[id]:", error)
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi xuất dữ liệu bộ thẻ." },
      { status: 500 }
    )
  }
}
