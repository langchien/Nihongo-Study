"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { BookOpenIcon, LanguagesIcon, XIcon } from "lucide-react"

import { useOptionalAppSettings } from "@/components/providers/app-settings-provider"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  japaneseLookupQueryOptions,
  normalizeJapaneseLookupQuery,
} from "@/lib/japanese-lookup-queries"
import { KanjiBreakdownSection } from "./translator-kanji-breakdown"
import {
  getSelectedPageText,
  getSpeechSynthesis,
  speakJapaneseText,
  TranslatorPopoverHeader,
  TranslatorSearchForm,
} from "./translator-popover-header"
import {
  DirectTranslationSection,
  ExamplesSection,
  LocalCompoundBanner,
  LocalVocabCardsSection,
  WordResultCard,
} from "./translator-word-card"

/** Khớp với `OPEN_TRANSLATOR_EVENT` phát ra từ `AppShell` khi nhấn `Alt+J`. */
const OPEN_TRANSLATOR_EVENT = "nihongo:open-translator"

const subscribeNoop = () => () => {}
const getTtsServerSnapshot = () => false
const getTtsClientSnapshot = () => getSpeechSynthesis() !== null

export function KanjiTranslatorFab() {
  const readingsSwitchId = React.useId()
  const settings = useOptionalAppSettings()
  const [open, setOpen] = React.useState(false)
  const [tooltipOpen, setTooltipOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [submittedQuery, setSubmittedQuery] = React.useState("")
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  )
  const [speakingText, setSpeakingText] = React.useState<string | null>(null)
  const [showJapaneseReadings, setShowJapaneseReadings] = React.useState(false)
  const ttsSupported = React.useSyncExternalStore(
    subscribeNoop,
    getTtsClientSnapshot,
    getTtsServerSnapshot
  )

  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const pendingSelectionRef = React.useRef<string>("")

  const lookupQuery = useQuery(japaneseLookupQueryOptions(submittedQuery))
  const loading = lookupQuery.isFetching
  const result = lookupQuery.data ?? null
  const error =
    validationError ??
    (lookupQuery.isError
      ? lookupQuery.error instanceof Error
        ? lookupQuery.error.message
        : "Lỗi kết nối khi tra từ điển. Vui lòng thử lại."
      : null)

  React.useEffect(() => {
    return () => {
      getSpeechSynthesis()?.cancel()
    }
  }, [])

  const runLookup = React.useCallback(
    (rawInput: string) => {
      const cleaned = normalizeJapaneseLookupQuery(rawInput)
      if (!cleaned) {
        setValidationError("Hãy nhập chữ Kanji hoặc từ ghép để tra cứu.")
        return
      }
      setValidationError(null)
      if (cleaned === submittedQuery && lookupQuery.isError) {
        void lookupQuery.refetch()
        return
      }
      setSubmittedQuery(cleaned)
    },
    [submittedQuery, lookupQuery]
  )

  const openWithSelection = React.useCallback(
    (selectedText?: string) => {
      const text = (selectedText ?? getSelectedPageText()).trim()
      setOpen(true)
      if (text) {
        setQuery(text)
        runLookup(text)
      }
      window.requestAnimationFrame(() => {
        inputRef.current?.focus()
        if (!text) inputRef.current?.select()
      })
    },
    [runLookup]
  )

  // Lắng nghe sự kiện từ AppShell để tránh trùng 2 listener Alt+J và chặn fallback CommandPalette.
  const handleOpenTranslatorEvent = React.useEffectEvent((event: Event) => {
    event.preventDefault()
    const detail = (event as CustomEvent<{ text?: string }>).detail
    const selectedText = typeof detail?.text === "string" ? detail.text : ""
    const normalizedSelection = normalizeJapaneseLookupQuery(selectedText)

    if (
      open &&
      (!normalizedSelection || normalizedSelection === submittedQuery)
    ) {
      setOpen(false)
    } else {
      openWithSelection(selectedText)
    }
  })

  React.useEffect(() => {
    const onOpenTranslator = (event: Event) => handleOpenTranslatorEvent(event)
    window.addEventListener(OPEN_TRANSLATOR_EVENT, onOpenTranslator)
    return () =>
      window.removeEventListener(OPEN_TRANSLATOR_EVENT, onOpenTranslator)
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const selected = pendingSelectionRef.current || getSelectedPageText()
      pendingSelectionRef.current = ""
      openWithSelection(selected)
    } else {
      setOpen(false)
    }
  }

  const handleSpeak = React.useCallback(
    (text: string) => {
      speakJapaneseText(
        text,
        () => setSpeakingText(text),
        () => setSpeakingText((curr) => (curr === text ? null : curr)),
        { rate: settings.ttsRate, voiceURI: settings.ttsVoice }
      )
    },
    [settings.ttsRate, settings.ttsVoice]
  )

  const handlePaste = async () => {
    try {
      const clipText = (await navigator.clipboard.readText()).trim()
      if (!clipText) return
      const truncated = clipText.slice(0, 40)
      setQuery(truncated)
      runLookup(truncated)
      inputRef.current?.focus()
    } catch {
      setValidationError("Trình duyệt chưa cấp quyền đọc clipboard.")
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runLookup(query)
  }

  const hasAnyResults =
    result !== null &&
    (result.localCompound !== null ||
      result.localVocabCards.length > 0 ||
      result.words.length > 0 ||
      result.kanjis.length > 0 ||
      result.examples.length > 0 ||
      Boolean(result.directTranslation?.vietnamese))

  return (
    <div className="fixed right-4 bottom-4 z-40 sm:right-5 sm:bottom-5 print:hidden">
      <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
        <Tooltip
          open={open ? false : tooltipOpen}
          onOpenChange={setTooltipOpen}
        >
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    size="lg"
                    onPointerDown={() => {
                      if (!open)
                        pendingSelectionRef.current = getSelectedPageText()
                    }}
                    aria-label="Dịch Kanji sang tiếng Nhật (Alt+J)"
                    className="shadow-primary/20 ring-primary/25 h-11 rounded-full px-3.5 shadow-lg ring-1 transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  />
                }
              />
            }
          >
            {open ? (
              <XIcon data-icon="inline-start" />
            ) : (
              <LanguagesIcon data-icon="inline-start" />
            )}
            <span className="text-xs font-semibold">
              {open ? "Đóng" : "Dịch Nhật"}
            </span>
          </TooltipTrigger>
          <TooltipContent side="left">
            Dịch từ Kanji sang tiếng Nhật <Kbd>Alt + J</Kbd>
          </TooltipContent>
        </Tooltip>

        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          onKeyDown={(event) => {
            if (
              event.key !== "Escape" &&
              !(event.altKey && event.key.toLowerCase() === "j")
            ) {
              event.nativeEvent.stopPropagation()
            }
          }}
          className="border-border bg-popover w-[min(calc(100vw-2rem),420px)] gap-0 overflow-hidden rounded-2xl border p-0 shadow-2xl"
        >
          <TranslatorPopoverHeader onClose={() => setOpen(false)} />
          <TranslatorSearchForm
            inputRef={inputRef}
            query={query}
            loading={loading}
            hasResult={result !== null}
            showJapaneseReadings={showJapaneseReadings}
            readingsSwitchId={readingsSwitchId}
            onQueryChange={setQuery}
            onClear={() => {
              setQuery("")
              setValidationError(null)
              inputRef.current?.focus()
            }}
            onPaste={handlePaste}
            onSubmit={handleSubmit}
            onSelectSample={(sample) => {
              setQuery(sample)
              runLookup(sample)
            }}
            onShowJapaneseReadingsChange={setShowJapaneseReadings}
          />
          <div className="flex max-h-[min(54vh,410px)] flex-col gap-3.5 overflow-y-auto p-3.5">
            {loading && (
              <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 py-8 text-center text-xs">
                <Spinner className="text-primary" />
                <p>Đang tra cứu từ điển Nhật &amp; đối chiếu Hán Việt...</p>
              </div>
            )}
            {!loading && error && (
              <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-3 text-xs">
                <p>{error}</p>
                {query.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => runLookup(query)}
                    className="mt-2"
                  >
                    Thử lại
                  </Button>
                )}
              </div>
            )}
            {!loading && !error && !result && (
              <div className="text-muted-foreground flex flex-col items-center justify-center gap-1.5 py-6 text-center text-xs">
                <BookOpenIcon className="text-primary/70 size-5" />
                <p className="text-foreground font-medium">
                  Mẹo: Bôi đen Kanji trên bài học rồi bấm <Kbd>Alt+J</Kbd>
                </p>
                <p>
                  Khung dịch sẽ tự điền chữ bạn đang chọn để tra nhanh cách đọc
                  tiếng Nhật.
                </p>
              </div>
            )}
            {!loading && !error && result && !hasAnyResults && (
              <div className="border-border bg-muted/30 text-muted-foreground rounded-xl border p-4 text-center text-xs">
                Không tìm thấy kết quả phù hợp cho{" "}
                <span className="text-foreground font-semibold" lang="ja">
                  “{result.query}”
                </span>
                . Hãy thử nhập chữ Kanji hoặc từ ghép ngắn gọn hơn.
              </div>
            )}
            {!loading && !error && result && hasAnyResults && (
              <>
                {result.localCompound && (
                  <LocalCompoundBanner compound={result.localCompound} />
                )}
                {result.localVocabCards.length > 0 && (
                  <LocalVocabCardsSection
                    cards={result.localVocabCards}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                    onNavigate={() => setOpen(false)}
                  />
                )}
                {result.words.length > 0 && (
                  <section className="flex flex-col gap-2">
                    <h3 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
                      Từ vựng &amp; cách đọc tiếng Nhật
                    </h3>
                    <div className="flex flex-col gap-2">
                      {result.words.map((word, index) => (
                        <WordResultCard
                          key={`${word.word}-${word.reading}-${index}`}
                          entry={word}
                          primary={index === 0}
                          speakingText={speakingText}
                          onSpeak={handleSpeak}
                          ttsSupported={ttsSupported}
                          showJapaneseReadings={showJapaneseReadings}
                        />
                      ))}
                    </div>
                  </section>
                )}
                {result.words.length === 0 &&
                  result.directTranslation?.vietnamese && (
                    <DirectTranslationSection
                      query={result.query}
                      directTranslation={result.directTranslation}
                      speakingText={speakingText}
                      onSpeak={handleSpeak}
                      ttsSupported={ttsSupported}
                      showJapaneseReadings={showJapaneseReadings}
                    />
                  )}
                {result.kanjis.length > 0 && (
                  <KanjiBreakdownSection
                    kanjis={result.kanjis}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                  />
                )}
                {result.examples.length > 0 && (
                  <ExamplesSection
                    examples={result.examples}
                    speakingText={speakingText}
                    onSpeak={handleSpeak}
                    ttsSupported={ttsSupported}
                    showJapaneseReadings={showJapaneseReadings}
                  />
                )}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
