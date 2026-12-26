"use client"

import * as React from "react"
import { Brain } from "lucide-react"
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import { Button } from "@/components/ui/button"
import type { SrsDistributionByDomain, SrsDomainFilter } from "@/lib/dal/stats"

const SRS_DOMAIN_OPTIONS: { label: string; val: SrsDomainFilter }[] = [
  { label: "Tất cả", val: "all" },
  { label: "Từ vựng", val: "vocab" },
  { label: "Kanji & Từ ghép", val: "kanji" },
]

export interface StatsSrsDonutCardProps {
  srsByDomain: SrsDistributionByDomain
}

export function StatsSrsDonutCard({ srsByDomain }: StatsSrsDonutCardProps) {
  const [domainFilter, setDomainFilter] = React.useState<SrsDomainFilter>("all")

  const current = srsByDomain[domainFilter]
  const hasData = current.distribution.some((item) => item.value > 0)

  return (
    <div className="border-border bg-card flex flex-col justify-between gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
              <Brain className="size-4 text-purple-500" />
              <span>Phân bố trạng thái SRS</span>
            </h4>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Tổng {current.totalItems.toLocaleString("vi-VN")} mục · Thuần thục{" "}
              <strong className="text-emerald-500">
                {current.masteredRate}%
              </strong>{" "}
              · Đến hạn:{" "}
              <strong className="text-foreground">
                {current.dueCount.toLocaleString("vi-VN")}
              </strong>
            </p>
          </div>
        </div>

        <div className="bg-muted/50 border-border flex w-fit items-center gap-1 rounded-xl border p-1">
          {SRS_DOMAIN_OPTIONS.map((opt) => (
            <Button
              key={opt.val}
              variant={domainFilter === opt.val ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setDomainFilter(opt.val)}
              className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="h-56 w-full">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={current.distribution}
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={84}
                paddingAngle={3}
                dataKey="value"
              >
                {current.distribution.map((entry) => (
                  <Cell key={entry.status} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  borderColor: "var(--border)",
                  color: "var(--popover-foreground)",
                  borderRadius: "0.75rem",
                  fontSize: "12px",
                }}
                formatter={(val: unknown, name: unknown) => [
                  `${Number(val ?? 0).toLocaleString("vi-VN")} mục`,
                  String(name ?? ""),
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-muted-foreground flex h-full items-center justify-center text-xs">
            Chưa có học liệu nào trong mảng này.
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {current.distribution.map((item) => {
          const pct =
            current.totalItems > 0
              ? Math.round((item.value / current.totalItems) * 100)
              : 0
          return (
            <div
              key={item.status}
              className="border-border/60 bg-muted/25 flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </span>
              <span className="text-muted-foreground font-mono text-[11px]">
                <strong className="text-foreground">
                  {item.value.toLocaleString("vi-VN")}
                </strong>{" "}
                ({pct}%)
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
