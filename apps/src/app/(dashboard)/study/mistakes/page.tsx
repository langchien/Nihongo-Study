import { getMistakeCards } from "@/lib/dal/study"
import { MistakesClient, type MistakeCard } from "./mistakes-client"

export default async function ReviewMistakesPage() {
  // Nạp danh sách lỗi sai ban đầu trực tiếp từ MistakeBank (itemType = CARD, status = ACTIVE)
  const items = await getMistakeCards()

  return <MistakesClient initialItems={items as unknown as MistakeCard[]} />
}
