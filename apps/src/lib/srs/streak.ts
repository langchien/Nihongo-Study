export const APP_TIMEZONE = "Asia/Ho_Chi_Minh" as const

const DAY_MS = 24 * 60 * 60 * 1000
const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export interface StreakState {
  currentStreak: number
  longestStreak: number
  lastStudyDate: string | null
}

export interface ComputedStreakResult extends StreakState {
  changed: boolean
}

/**
 * Chuyển đối tượng Date sang chuỗi ngày `YYYY-MM-DD` theo múi giờ chuẩn (mặc định `Asia/Ho_Chi_Minh`).
 */
export function getDateKeyInTimezone(
  date: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const parts = formatter.formatToParts(date)
  const year = parts.find((p) => p.type === "year")?.value
  const month = parts.find((p) => p.type === "month")?.value
  const day = parts.find((p) => p.type === "day")?.value
  if (year && month && day) {
    return `${year}-${month}-${day}`
  }
  return formatter.format(date)
}

function parseDateKeyToUtcMs(dateKey: string): number {
  const match = DATE_KEY_PATTERN.exec(dateKey.trim())
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date key: ${dateKey}`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return Date.UTC(year, month - 1, day)
}

/**
 * Tính khoảng cách số ngày nguyên giữa 2 chuỗi `YYYY-MM-DD` (`toDateKey - fromDateKey`).
 */
export function diffDateKeysInDays(
  fromDateKey: string,
  toDateKey: string
): number {
  const fromMs = parseDateKeyToUtcMs(fromDateKey)
  const toMs = parseDateKeyToUtcMs(toDateKey)
  return Math.round((toMs - fromMs) / DAY_MS)
}

/**
 * Tính chuỗi Streak mới khi phát sinh 1 lượt học trong ngày `todayDateKey`.
 *
 * Quy tắc:
 * - Chưa học lần nào (`lastStudyDate === null`): `currentStreak = 1`
 * - Cùng ngày (`diff === 0`): giữ nguyên streak (nếu đang 0 thì nâng lên 1)
 * - Ngày kế tiếp (`diff === 1`): tăng `currentStreak + 1`
 * - Bỏ cách > 1 ngày (`diff > 1`): reset `currentStreak = 1`
 * - Trường hợp đồng hồ lùi ngày (`diff < 0`): giữ nguyên dữ liệu cũ
 */
export function computeStreakOnStudy(
  current: StreakState,
  todayDateKey: string
): ComputedStreakResult {
  const prevCurrent = Math.max(0, current.currentStreak)
  const prevLongest = Math.max(0, current.longestStreak)
  const prevLast = current.lastStudyDate

  let nextCurrent = prevCurrent
  let nextLongest = prevLongest
  let nextLast: string | null = prevLast

  if (!prevLast) {
    nextCurrent = 1
    nextLongest = Math.max(prevLongest, 1)
    nextLast = todayDateKey
  } else {
    const diff = diffDateKeysInDays(prevLast, todayDateKey)
    if (diff === 0) {
      nextCurrent = Math.max(prevCurrent, 1)
      nextLongest = Math.max(prevLongest, nextCurrent)
      nextLast = todayDateKey
    } else if (diff === 1) {
      nextCurrent = prevCurrent + 1
      nextLongest = Math.max(prevLongest, nextCurrent)
      nextLast = todayDateKey
    } else if (diff > 1) {
      nextCurrent = 1
      nextLongest = Math.max(prevLongest, 1)
      nextLast = todayDateKey
    }
    // diff < 0: đồng hồ lùi quá khứ -> không giảm hay ghi đè lastStudyDate
  }

  const changed =
    nextCurrent !== current.currentStreak ||
    nextLongest !== current.longestStreak ||
    nextLast !== current.lastStudyDate

  return {
    currentStreak: nextCurrent,
    longestStreak: nextLongest,
    lastStudyDate: nextLast,
    changed,
  }
}

/**
 * Tính giá trị Streak hiển thị thực tế tại thời điểm `now`:
 * tự động trả về `0` nếu đã quá > 1 ngày kể từ `lastStudyDate` mà người dùng chưa học,
 * không cần chờ ghi đè vào DB.
 */
export function effectiveCurrentStreak(
  input: Pick<StreakState, "currentStreak" | "lastStudyDate">,
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): number {
  if (input.currentStreak <= 0 || !input.lastStudyDate) {
    return 0
  }

  let diff: number
  try {
    const todayKey = getDateKeyInTimezone(now, timeZone)
    diff = diffDateKeysInDays(input.lastStudyDate, todayKey)
  } catch {
    return 0
  }

  if (diff > 1) {
    return 0
  }

  return input.currentStreak
}
