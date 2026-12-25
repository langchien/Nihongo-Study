"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"
import {
  Command,
  CommandDialog,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  CommandCardsGroup,
  CommandCompoundsGroup,
  CommandEmptyState,
  CommandFoldersGroup,
  CommandFooter,
  CommandHeader,
  CommandKanjiGroup,
  CommandLessonsGroup,
  CommandLoading,
  CommandQuickActions,
  CommandSetsGroup,
  CommandTagsGroup,
  useCommandPalette,
} from "@/components/command"
import type { CommandPaletteProps } from "@/types/command-palette"

export function CommandPalette({
  open,
  onOpenChange,
  onOpenCreateSet,
  onOpenCreateFolder,
}: CommandPaletteProps) {
  const {
    query,
    trimmedQuery,
    hasQuery,
    setQuery,
    clearQuery,
    loading,
    error,
    results,
    matchedNavItems,
    hasDbResults,
    hasAnyResults,
    handleSelect,
    handleCreateSet,
    handleCreateFolder,
  } = useCommandPalette({
    open,
    onOpenChange,
    onOpenCreateSet,
    onOpenCreateFolder,
  })

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Tìm kiếm toàn cục"
      description="Tìm nhanh chữ Hán, từ ghép, bài học Kanji, bộ thẻ từ vựng, thư mục, nhãn và trang điều hướng."
      className="top-[10vh] translate-y-0 sm:top-[14vh]"
    >
      <Command shouldFilter={false} loop className="rounded-xl!">
        <CommandHeader
          query={query}
          onQueryChange={setQuery}
          onClearQuery={clearQuery}
        />

        <CommandList className="max-h-[60vh] p-1">
          {!hasQuery && (
            <CommandQuickActions
              items={matchedNavItems}
              showCreateActions
              onSelect={handleSelect}
              onOpenCreateSet={onOpenCreateSet ? handleCreateSet : undefined}
              onOpenCreateFolder={
                onOpenCreateFolder ? handleCreateFolder : undefined
              }
            />
          )}

          {hasQuery && loading && <CommandLoading />}

          {hasQuery && !loading && error && (
            <div
              role="alert"
              className="text-destructive flex items-center justify-center gap-2 px-4 py-6 text-xs"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {hasQuery && !loading && !error && !hasAnyResults && (
            <CommandEmptyState query={trimmedQuery} />
          )}

          {hasQuery && !loading && !error && hasAnyResults && (
            <>
              {results && (
                <>
                  <CommandKanjiGroup
                    kanjis={results.kanjis}
                    onSelect={handleSelect}
                  />
                  <CommandCompoundsGroup
                    compounds={results.compounds}
                    onSelect={handleSelect}
                  />
                  <CommandLessonsGroup
                    lessons={results.lessons}
                    onSelect={handleSelect}
                  />
                  <CommandSetsGroup
                    sets={results.sets}
                    onSelect={handleSelect}
                  />
                  <CommandCardsGroup
                    cards={results.cards}
                    onSelect={handleSelect}
                  />
                  <CommandFoldersGroup
                    folders={results.folders}
                    lessonFolders={results.lessonFolders}
                    onSelect={handleSelect}
                  />
                  <CommandTagsGroup
                    tags={results.tags}
                    onSelect={handleSelect}
                  />
                </>
              )}

              {hasDbResults && matchedNavItems.length > 0 && (
                <CommandSeparator />
              )}

              {matchedNavItems.length > 0 && (
                <CommandQuickActions
                  items={matchedNavItems}
                  showCreateActions={false}
                  onSelect={handleSelect}
                />
              )}
            </>
          )}
        </CommandList>

        <CommandFooter />
      </Command>
    </CommandDialog>
  )
}
