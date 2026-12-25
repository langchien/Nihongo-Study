"use server"

import {
  actionFailure,
  actionSuccess,
  type ActionResult,
} from "@/lib/action-result"
import {
  detectAndParseBackup,
  MAX_BACKUP_BYTES,
  parseBackupJson,
  type BackupRestoreMode,
  type BackupSource,
  type BackupSummary,
  type BackupValidationIssue,
} from "@/lib/backup/schema"
import {
  restoreBackupInDb,
  type BackupRestoreResult,
} from "@/lib/backup/service"
import { prisma } from "@/lib/prisma"
import {
  revalidateAfterImport,
  revalidateAfterSettingsMutation,
} from "@/lib/revalidate"

const MAX_BACKUP_MB = Math.round(MAX_BACKUP_BYTES / (1024 * 1024))

export type BackupPreviewResult = {
  source: BackupSource
  formatLabel: string
  exportedAt: string
  summary: BackupSummary
}

/**
 * Kiểm tra & xem trước nội dung bản sao lưu JSON (v3 / Learn-Kanji v1, v2 / NihoMemo)
 */
export async function previewBackupAction(
  rawJson: string
): Promise<ActionResult<BackupPreviewResult>> {
  if (Buffer.byteLength(rawJson, "utf8") > MAX_BACKUP_BYTES) {
    return actionFailure(
      `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_MB}MB.`
    )
  }

  const parsed = parseBackupJson(rawJson)
  if (!parsed.ok) {
    return actionFailure(
      parsed.errors[0]?.message ?? "Dữ liệu sao lưu không hợp lệ.",
      issuesToFieldErrors(parsed.errors)
    )
  }

  return actionSuccess({
    source: parsed.source,
    formatLabel: parsed.formatLabel,
    exportedAt: parsed.exportedAt,
    summary: parsed.summary,
  })
}

/**
 * Phục hồi dữ liệu từ bản sao lưu hợp nhất v3 / Learn-Kanji v1, v2 / NihoMemo trong 1 Transaction (60s)
 */
export async function restoreBackupAction(
  input: FormData | { rawJson: string; mode?: BackupRestoreMode } | unknown,
  defaultMode: BackupRestoreMode = "merge"
): Promise<ActionResult<BackupRestoreResult>> {
  try {
    let mode: BackupRestoreMode = defaultMode
    let parsed

    if (input instanceof FormData) {
      const file = input.get("file") as File | null
      const rawMode = input.get("mode")
      if (rawMode === "replace" || rawMode === "merge") {
        mode = rawMode
      }
      if (!file) {
        return actionFailure("Vui lòng đính kèm file sao lưu JSON.")
      }
      if (file.size > MAX_BACKUP_BYTES) {
        return actionFailure(
          `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_MB}MB.`
        )
      }
      const text = await file.text()
      if (Buffer.byteLength(text, "utf8") > MAX_BACKUP_BYTES) {
        return actionFailure(
          `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_MB}MB.`
        )
      }
      parsed = parseBackupJson(text)
    } else if (
      input &&
      typeof input === "object" &&
      "rawJson" in input &&
      typeof (input as { rawJson: unknown }).rawJson === "string"
    ) {
      const payload = input as { rawJson: string; mode?: BackupRestoreMode }
      if (payload.mode === "replace" || payload.mode === "merge") {
        mode = payload.mode
      }
      if (Buffer.byteLength(payload.rawJson, "utf8") > MAX_BACKUP_BYTES) {
        return actionFailure(
          `Dung lượng file sao lưu vượt quá giới hạn ${MAX_BACKUP_MB}MB.`
        )
      }
      parsed = parseBackupJson(payload.rawJson)
    } else {
      parsed = detectAndParseBackup(input)
    }

    if (!parsed.ok) {
      return actionFailure(
        parsed.errors[0]?.message ?? "Dữ liệu sao lưu không hợp lệ.",
        issuesToFieldErrors(parsed.errors)
      )
    }

    const result = await restoreBackupInDb(parsed.document, mode, prisma)
    revalidateAfterImport()
    if (result.settingsRestored || mode === "replace") {
      revalidateAfterSettingsMutation()
    }

    return actionSuccess(result)
  } catch (error) {
    console.error("Lỗi restoreBackupAction:", error)
    return actionFailure(
      error instanceof Error
        ? error.message
        : "Không thể khôi phục dữ liệu từ bản sao lưu. Toàn bộ thay đổi đã được hoàn tác."
    )
  }
}

function issuesToFieldErrors(
  issues: readonly BackupValidationIssue[]
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of issues) {
    ;(fieldErrors[issue.path] ??= []).push(issue.message)
  }
  return fieldErrors
}
