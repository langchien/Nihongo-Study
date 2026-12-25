import { describe, it, expect } from "vitest"
import {
  buildStudyQueryString,
  parseStudySessionParams,
  resolveStudyExitHref,
} from "@/lib/study/session-params"

describe("study session-params (P2-05 target cards)", () => {
  it("parse đúng ?mode=due, ?mode=mistakes, ?cardIds=... và ?tagId=...", () => {
    const dueParams = parseStudySessionParams(
      new URLSearchParams("mode=due&shuffle=true")
    )
    expect(dueParams.targetMode).toBe("due")
    expect(dueParams.shuffle).toBe(true)
    expect(dueParams.scopeLabel).toBe("Thẻ đến hạn ôn tập SRS")

    const mistakeParams = parseStudySessionParams(
      new URLSearchParams("mode=mistakes&cardIds=c1, c2, c1, &tag=tag-n5")
    )
    expect(mistakeParams.targetMode).toBe("mistakes")
    expect(mistakeParams.cardIds).toEqual(["c1", "c2"])
    expect(mistakeParams.tagId).toBe("tag-n5")
    expect(mistakeParams.scopeLabel).toBe("Tập thẻ chọn lọc (2 thẻ)")
  })

  it("buildStudyQueryString giữ lại đầy đủ tham số mục tiêu", () => {
    const qs = buildStudyQueryString({
      targetMode: "mistakes",
      cardIds: ["a", "b"],
      tagId: "tag-1",
      status: "Review",
      shuffle: true,
      reverse: false,
    })
    expect(qs).toContain("mode=mistakes")
    expect(qs).toContain("cardIds=a%2Cb")
    expect(qs).toContain("tagId=tag-1")
    expect(qs).toContain("status=Review")
    expect(qs).toContain("shuffle=true")
    expect(qs).not.toContain("reverse=")
  })

  it("resolveStudyExitHref trỏ về đúng màn hình nguồn", () => {
    expect(resolveStudyExitHref({ setId: "set-1" })).toBe("/sets/set-1")
    expect(resolveStudyExitHref({ targetMode: "due" })).toBe("/calendar")
    expect(resolveStudyExitHref({ targetMode: "mistakes" })).toBe(
      "/study/mistakes"
    )
    expect(resolveStudyExitHref({ tagId: "tag-1" })).toBe("/tags/tag-1")
    expect(resolveStudyExitHref({})).toBe("/library")
  })
})
