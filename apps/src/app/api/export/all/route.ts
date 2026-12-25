import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { mapStudySetForExport } from "@/lib/export-vocab"

export const dynamic = "force-dynamic"

/**
 * GET /api/export/all — Xuất toàn bộ danh sách bộ thẻ ra file JSON
 */
export async function GET() {
  try {
    const sets = await prisma.studySet.findMany({
      orderBy: { createdAt: "asc" },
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

    const exportData = {
      app: "NihongoStudy",
      version: "2.0.0",
      exportedAt: new Date().toISOString(),
      totalSets: sets.length,
      studySets: sets.map(mapStudySetForExport),
    }

    const filename = `nihongo-study-all-sets-${new Date().toISOString().slice(0, 10)}.json`

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("❌ Lỗi GET /api/export/all:", error)
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi xuất toàn bộ bộ thẻ." },
      { status: 500 }
    )
  }
}
