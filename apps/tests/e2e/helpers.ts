import { expect, type Page } from "@playwright/test"

export interface RuntimeErrorTracker {
  pageErrors: string[]
  consoleErrors: string[]
}

/**
 * Theo dõi lỗi JavaScript runtime (`pageerror`) và `console.error` trong trang.
 * Loại trừ duy nhất cảnh báo tải font/API ngoài bị offline (nếu có),
 * giữ nguyên mọi lỗi ứng dụng, React hydration và Next.js runtime.
 */
export function trackRuntimeErrors(page: Page): RuntimeErrorTracker {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []

  page.on("pageerror", (error) => {
    pageErrors.push(error.message)
  })

  page.on("console", (message) => {
    if (message.type() !== "error") return
    const text = message.text()
    if (
      text.includes("fonts.googleapis.com") ||
      text.includes("fonts.gstatic.com")
    ) {
      return
    }
    consoleErrors.push(text)
  })

  return { pageErrors, consoleErrors }
}

/**
 * Đảm bảo route không rơi vào error boundary của Next.js.
 */
export async function assertNoRouteErrorView(page: Page) {
  await expect(page.getByText(/Đã xảy ra lỗi/i)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Thử lại" })).toHaveCount(0)
}

/**
 * Gắn theme trước khi trang tải để tránh flash.
 */
export async function applyThemeBeforeLoad(
  page: Page,
  theme: "light" | "dark"
) {
  await page.addInitScript((selectedTheme) => {
    window.localStorage.setItem("theme", selectedTheme)
  }, theme)
}

/**
 * Xóa bỏ thông báo lỗi kỳ vọng 0 lỗi runtime.
 */
export function assertNoRuntimeErrors(
  tracker: RuntimeErrorTracker,
  contextLabel: string
) {
  expect(
    tracker.pageErrors,
    `Phát hiện pageerror tại ${contextLabel}`
  ).toEqual([])
  expect(
    tracker.consoleErrors,
    `Phát hiện console.error tại ${contextLabel}`
  ).toEqual([])
}
