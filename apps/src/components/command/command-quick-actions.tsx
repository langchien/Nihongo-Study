"use client"

import * as React from "react"
import { FolderPlus, Plus } from "lucide-react"
import {
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import type { QuickNavigationItem } from "./quick-navigation-items"

interface CommandQuickActionsProps {
  items: QuickNavigationItem[]
  showCreateActions?: boolean
  onSelect: (url: string) => void
  onOpenCreateSet?: () => void
  onOpenCreateFolder?: () => void
}

export function CommandQuickActions({
  items,
  showCreateActions = true,
  onSelect,
  onOpenCreateSet,
  onOpenCreateFolder,
}: CommandQuickActionsProps) {
  const hasCreateActions =
    showCreateActions && Boolean(onOpenCreateSet || onOpenCreateFolder)

  if (!hasCreateActions && items.length === 0) return null

  return (
    <>
      {hasCreateActions && (
        <CommandGroup heading="Thao tác nhanh">
          {onOpenCreateSet && (
            <CommandItem
              value="action:create-set"
              onSelect={onOpenCreateSet}
              className="cursor-pointer gap-3 py-2"
            >
              <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-lg">
                <Plus className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-foreground text-xs font-semibold">
                  Tạo bộ thẻ mới
                </span>
                <span className="text-muted-foreground truncate text-[11px]">
                  Thêm bộ thẻ từ vựng hoặc ngữ pháp mới
                </span>
              </div>
              <CommandShortcut className="shrink-0 tracking-normal">
                Tạo mới
              </CommandShortcut>
            </CommandItem>
          )}
          {onOpenCreateFolder && (
            <CommandItem
              value="action:create-folder"
              onSelect={onOpenCreateFolder}
              className="cursor-pointer gap-3 py-2"
            >
              <span className="bg-info/10 text-info flex size-7 shrink-0 items-center justify-center rounded-lg">
                <FolderPlus className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-foreground text-xs font-semibold">
                  Tạo thư mục mới
                </span>
                <span className="text-muted-foreground truncate text-[11px]">
                  Tổ chức bộ thẻ từ vựng theo nhóm thư mục
                </span>
              </div>
              <CommandShortcut className="shrink-0 tracking-normal">
                Tạo mới
              </CommandShortcut>
            </CommandItem>
          )}
        </CommandGroup>
      )}

      {hasCreateActions && items.length > 0 && <CommandSeparator />}

      {items.length > 0 && (
        <CommandGroup heading="Điều hướng nhanh">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <CommandItem
                key={item.href}
                value={`nav:${item.href}`}
                onSelect={() => onSelect(item.href)}
                className="cursor-pointer gap-3 py-2"
              >
                <span className="bg-muted text-foreground/80 flex size-7 shrink-0 items-center justify-center rounded-lg">
                  <Icon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-foreground text-xs font-medium">
                    {item.label}
                  </span>
                  <span className="text-muted-foreground truncate text-[11px]">
                    {item.description}
                  </span>
                </div>
                <CommandShortcut className="shrink-0 font-mono text-[10px] tracking-normal">
                  {item.href}
                </CommandShortcut>
              </CommandItem>
            )
          })}
        </CommandGroup>
      )}
    </>
  )
}
