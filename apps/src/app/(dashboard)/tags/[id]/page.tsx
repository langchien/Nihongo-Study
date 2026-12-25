import { notFound } from "next/navigation"
import { getTagWithCards } from "@/lib/dal/tags"
import { TagDetailClient } from "./tag-detail-client"

interface TagPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: TagPageProps) {
  const { id } = await params
  const result = await getTagWithCards(id)
  if (!result) return { title: "Không tìm thấy nhãn" }

  return {
    title: `Nhãn "${result.tag.name}"`,
    description: `Danh sách các thẻ từ vựng được gắn nhãn ${result.tag.name}.`,
  }
}

export default async function TagCardsPage({ params }: TagPageProps) {
  const { id } = await params
  const data = await getTagWithCards(id)

  if (!data) {
    notFound()
  }

  return <TagDetailClient tag={data.tag} initialCards={data.cards} />
}
