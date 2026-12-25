import { describe, expect, it } from "vitest"

import { createRateLimiter } from "@/lib/rate-limit"

describe("createRateLimiter", () => {
  it("allows requests up to the limit and tracks remaining quota", () => {
    const limiter = createRateLimiter({
      limit: 3,
      windowMs: 10_000,
      maxBuckets: 10,
    })

    expect(limiter.check("ip-1", 1_000)).toEqual({
      allowed: true,
      remaining: 2,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
    expect(limiter.check("ip-1", 2_000)).toEqual({
      allowed: true,
      remaining: 1,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
    expect(limiter.check("ip-1", 3_000)).toEqual({
      allowed: true,
      remaining: 0,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
  })

  it("blocks requests exceeding the limit and computes retryAfterSeconds", () => {
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 5_000,
      maxBuckets: 10,
    })

    expect(limiter.check("ip-1", 1_000).allowed).toBe(true)
    expect(limiter.check("ip-1", 1_500).allowed).toBe(true)

    expect(limiter.check("ip-1", 2_100)).toEqual({
      allowed: false,
      remaining: 0,
      resetAtMs: 6_000,
      retryAfterSeconds: 4,
    })
    expect(limiter.check("ip-1", 5_900)).toEqual({
      allowed: false,
      remaining: 0,
      resetAtMs: 6_000,
      retryAfterSeconds: 1,
    })
  })

  it("resets quota once the window expires", () => {
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 5_000,
      maxBuckets: 10,
    })

    expect(limiter.check("ip-1", 1_000).allowed).toBe(true)
    expect(limiter.check("ip-1", 2_000).allowed).toBe(true)
    expect(limiter.check("ip-1", 3_000).allowed).toBe(false)

    expect(limiter.check("ip-1", 6_000)).toEqual({
      allowed: true,
      remaining: 1,
      resetAtMs: 11_000,
      retryAfterSeconds: 0,
    })
  })

  it("isolates rate limits per key", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 10_000,
      maxBuckets: 10,
    })

    expect(limiter.check("client-a", 1_000).allowed).toBe(true)
    expect(limiter.check("client-a", 1_500).allowed).toBe(false)

    expect(limiter.check("client-b", 1_500)).toEqual({
      allowed: true,
      remaining: 0,
      resetAtMs: 11_500,
      retryAfterSeconds: 0,
    })
    expect(limiter.check("client-b", 2_000).allowed).toBe(false)
  })

  it("evicts expired buckets before evicting the oldest active bucket when reaching maxBuckets", () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 10_000,
      maxBuckets: 2,
    })

    // Fill maxBuckets with client-a (expires at 11_000) and client-b (expires at 15_000).
    expect(limiter.check("client-a", 1_000).allowed).toBe(true)
    expect(limiter.check("client-b", 5_000).allowed).toBe(true)

    // At 11_000, client-a is expired and purged, so client-b stays active and blocked.
    expect(limiter.check("client-c", 11_000).allowed).toBe(true)
    expect(limiter.check("client-b", 11_500).allowed).toBe(false)

    // At 12_000, both client-b and client-c are still active (size === maxBuckets).
    // Inserting client-d must evict the oldest active bucket (client-b).
    expect(limiter.check("client-d", 12_000).allowed).toBe(true)
    expect(limiter.check("client-c", 12_500).allowed).toBe(false)
    // client-b was evicted, so it gets a fresh bucket.
    expect(limiter.check("client-b", 12_500).allowed).toBe(true)
  })
})
