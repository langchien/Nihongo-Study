import { getTags } from "@/lib/dal/tags"
import { TagsClient } from "./tags-client"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Quản lý nhãn",
  description:
    "Gắn nhãn và phân nhóm các thẻ từ vựng tiếng Nhật xuyên suốt tất cả bộ thẻ.",
}

export default async function TagsPage() {
  const tags = await getTags()

  return <TagsClient initialTags={tags} />
}
