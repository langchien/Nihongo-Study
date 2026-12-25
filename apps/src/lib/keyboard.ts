/**
 * Kiểm tra phần tử hiện tại có phải vùng nhập liệu hay không để tránh phím tắt toàn cục
 * xung đột khi người dùng đang gõ văn bản.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") {
    return false
  }

  const el = target as {
    tagName?: string
    isContentEditable?: boolean
    getAttribute?: (name: string) => string | null
    closest?: (selector: string) => unknown
  }

  if (el.isContentEditable) {
    return true
  }

  const tag = el.tagName?.toUpperCase()
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true
  }

  if (el.getAttribute?.("role") === "textbox") {
    return true
  }

  if (
    typeof el.closest === "function" &&
    el.closest('[contenteditable="true"], [role="textbox"]')
  ) {
    return true
  }

  return false
}
