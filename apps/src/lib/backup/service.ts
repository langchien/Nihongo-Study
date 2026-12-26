import type { Prisma, PrismaClient } from "@/generated/prisma/client"
import type {
  BackupRestoreMode,
  ParsedBackupDocument,
} from "@/lib/backup/schema"
import { prisma } from "@/lib/prisma"
import { exportFullBackupFromDb } from "./export-v3"
import { getBackupOverviewCounts } from "./overview"
import { restoreLearnKanjiLegacyTx } from "./restore-learn-kanji"
import { restoreNihoMemoLegacyTx } from "./restore-nihomemo"
import { restoreUnifiedV3Tx } from "./restore-v3"
import {
  wipeAllTablesTx,
  type BackupOverviewCounts,
  type BackupRestoreResult,
} from "./service-helpers"

export {
  exportFullBackupFromDb,
  getBackupOverviewCounts,
  type BackupOverviewCounts,
  type BackupRestoreResult,
}

export async function runRestoreBackupTx(
  tx: Prisma.TransactionClient,
  document: ParsedBackupDocument,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  if (mode === "replace") {
    await wipeAllTablesTx(tx)
  }

  if (document.source === "nihongo-v3") {
    return restoreUnifiedV3Tx(tx, document.payload, mode)
  }
  if (
    document.source === "learn-kanji-v2" ||
    document.source === "learn-kanji-v1"
  ) {
    return restoreLearnKanjiLegacyTx(tx, document, mode)
  }
  return restoreNihoMemoLegacyTx(tx, document.payload, mode)
}

export async function restoreBackupInDb(
  document: ParsedBackupDocument,
  mode: BackupRestoreMode,
  db: PrismaClient = prisma
): Promise<BackupRestoreResult> {
  return db.$transaction((tx) => runRestoreBackupTx(tx, document, mode), {
    timeout: 60000,
  })
}
