import Link from "next/link"
import { ArrowLeftIcon, BookOpenIcon, FileJsonIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function PrintEmptyState() {
  return (
    <main className="print-sheet-scope bg-muted text-foreground flex min-h-screen items-center justify-center p-6">
      <div className="border-border bg-background w-full max-w-md rounded-2xl border p-6 text-center shadow-sm">
        <div className="border-border bg-muted text-muted-foreground mx-auto mb-3 flex size-12 items-center justify-center rounded-full border">
          <BookOpenIcon className="size-5" />
        </div>
        <h1 className="text-foreground text-lg font-semibold">
          Chưa có dữ liệu để in PDF
        </h1>
        <p className="text-muted-foreground mt-1.5 text-sm">
          Kho chữ Hán hiện chưa có nhóm bài học, bộ thủ hoặc chủ đề nào có chữ
          để xuất bản in.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            variant="outline"
            render={<Link href="/kanji" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Quay lại Học chữ mới
          </Button>
          <Button render={<Link href="/import-export" />} nativeButton={false}>
            <FileJsonIcon data-icon="inline-start" />
            Import dữ liệu AI
          </Button>
        </div>
      </div>
    </main>
  )
}
