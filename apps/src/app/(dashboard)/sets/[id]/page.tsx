import { notFound } from "next/navigation"
import { getSetById } from "@/lib/dal/sets"
import { prisma } from "@/lib/prisma"
import { SetDetailClient, type SetDetailData } from "./set-detail-client"
import type { Metadata } from "next"

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params
  const set = await getSetById(id)
  if (!set) return { title: "Không tìm thấy bộ thẻ" }

  return {
    title: set.name,
    description:
      set.description ||
      `Bộ thẻ học tiếng Nhật ${set.name} với ${set.cardCount} thẻ.`,
  }
}

export default async function SetDetailPage({ params }: PageProps) {
  const { id } = await params
  const [set, availableTags] = await Promise.all([
    getSetById(id),
    prisma.tag.findMany({
      select: {
        id: true,
        name: true,
        color: true,
      },
      orderBy: { name: "asc" },
    }),
  ])

  if (!set) {
    notFound()
  }

  return (
    <SetDetailClient
      initialSet={set as unknown as SetDetailData}
      availableTags={availableTags}
    />
  )
}
