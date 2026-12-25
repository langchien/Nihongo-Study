"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  getCalendarDataAction,
  getDueItemsByDateAction,
} from "@/actions/calendar"
import type {
  CalendarBundleData,
  CalendarDayDetailData,
  CalendarDomainFilter,
} from "@/lib/dal/calendar"
import {
  CalendarHeader,
  CalendarForecastBar,
  CalendarMonthGrid,
  CalendarDayDetailPanel,
  buildCalendarGridCells,
  parseDateKeyParts,
} from "@/components/calendar"

interface CalendarClientProps {
  initialData: CalendarBundleData
}

export function CalendarClient({ initialData }: CalendarClientProps) {
  const [domain, setDomain] = React.useState<CalendarDomainFilter>(
    initialData.monthData.domain
  )
  const [currentYear, setCurrentYear] = React.useState(
    initialData.monthData.year
  )
  const [currentMonth, setCurrentMonth] = React.useState(
    initialData.monthData.month
  )
  const [selectedDateStr, setSelectedDateStr] = React.useState(
    initialData.selectedDay.dateStr
  )

  const [monthData, setMonthData] = React.useState(initialData.monthData)
  const [forecast, setForecast] = React.useState(initialData.forecast)
  const [todaySummary, setTodaySummary] = React.useState(
    initialData.todaySummary
  )
  const [dayDetail, setDayDetail] = React.useState<CalendarDayDetailData>(
    initialData.selectedDay
  )

  const [isMonthLoading, setIsMonthLoading] = React.useState(false)
  const [isDayLoading, setIsDayLoading] = React.useState(false)

  // Chống race condition khi người dùng bấm liên tục giữa các tháng / ngày / bộ lọc
  const calendarReqRef = React.useRef(0)
  const dayReqRef = React.useRef(0)

  const todayStr = todaySummary.todayStr

  const fetchCalendarBundle = React.useCallback(
    async (params: {
      year: number
      month: number
      domain: CalendarDomainFilter
      selectedDateStr: string
    }) => {
      const reqId = ++calendarReqRef.current
      dayReqRef.current += 1
      setIsMonthLoading(true)
      setIsDayLoading(true)

      try {
        const res = await getCalendarDataAction(params)
        if (reqId !== calendarReqRef.current) return

        if (res.ok) {
          setMonthData(res.data.monthData)
          setForecast(res.data.forecast)
          setTodaySummary(res.data.todaySummary)
          setDayDetail(res.data.selectedDay)
        } else {
          toast.error(res.error || "Không thể tải dữ liệu lịch ôn tập.")
        }
      } catch (err) {
        if (reqId !== calendarReqRef.current) return
        console.error(err)
        toast.error("Đã xảy ra lỗi khi tải lịch ôn tập.")
      } finally {
        if (reqId === calendarReqRef.current) {
          setIsMonthLoading(false)
          setIsDayLoading(false)
        }
      }
    },
    []
  )

  const fetchDayDetail = React.useCallback(
    async (dateStr: string, targetDomain: CalendarDomainFilter) => {
      const reqId = ++dayReqRef.current
      setIsDayLoading(true)

      try {
        const res = await getDueItemsByDateAction({
          dateStr,
          domain: targetDomain,
        })
        if (reqId !== dayReqRef.current) return

        if (res.ok) {
          setDayDetail(res.data)
        } else {
          toast.error(
            res.error || "Không thể tải danh sách thẻ của ngày đã chọn."
          )
        }
      } catch (err) {
        if (reqId !== dayReqRef.current) return
        console.error(err)
        toast.error("Đã xảy ra lỗi khi tải danh sách thẻ đến hạn.")
      } finally {
        if (reqId === dayReqRef.current) {
          setIsDayLoading(false)
        }
      }
    },
    []
  )

  const handleChangeDomain = React.useCallback(
    (nextDomain: CalendarDomainFilter) => {
      if (nextDomain === domain) return
      setDomain(nextDomain)
      void fetchCalendarBundle({
        year: currentYear,
        month: currentMonth,
        domain: nextDomain,
        selectedDateStr,
      })
    },
    [domain, currentYear, currentMonth, selectedDateStr, fetchCalendarBundle]
  )

  const handleSelectDate = React.useCallback(
    (dateStr: string) => {
      setSelectedDateStr(dateStr)
      const targetParts = parseDateKeyParts(dateStr)

      // Nếu ngày chọn (VD từ thanh dự báo 7 ngày cuối tháng) thuộc tháng khác → chuyển tháng đồng bộ
      if (
        targetParts.year !== currentYear ||
        targetParts.month !== currentMonth
      ) {
        setCurrentYear(targetParts.year)
        setCurrentMonth(targetParts.month)
        void fetchCalendarBundle({
          year: targetParts.year,
          month: targetParts.month,
          domain,
          selectedDateStr: dateStr,
        })
        return
      }

      void fetchDayDetail(dateStr, domain)
    },
    [currentYear, currentMonth, domain, fetchCalendarBundle, fetchDayDetail]
  )

  const handlePrevMonth = React.useCallback(() => {
    const nextYear = currentMonth === 1 ? currentYear - 1 : currentYear
    const nextMonth = currentMonth === 1 ? 12 : currentMonth - 1
    setCurrentYear(nextYear)
    setCurrentMonth(nextMonth)
    void fetchCalendarBundle({
      year: nextYear,
      month: nextMonth,
      domain,
      selectedDateStr,
    })
  }, [currentYear, currentMonth, domain, selectedDateStr, fetchCalendarBundle])

  const handleNextMonth = React.useCallback(() => {
    const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear
    const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1
    setCurrentYear(nextYear)
    setCurrentMonth(nextMonth)
    void fetchCalendarBundle({
      year: nextYear,
      month: nextMonth,
      domain,
      selectedDateStr,
    })
  }, [currentYear, currentMonth, domain, selectedDateStr, fetchCalendarBundle])

  const handleGoToday = React.useCallback(() => {
    const todayParts = parseDateKeyParts(todayStr)
    const needMonthSwitch =
      todayParts.year !== currentYear || todayParts.month !== currentMonth

    setSelectedDateStr(todayStr)

    if (needMonthSwitch) {
      setCurrentYear(todayParts.year)
      setCurrentMonth(todayParts.month)
      void fetchCalendarBundle({
        year: todayParts.year,
        month: todayParts.month,
        domain,
        selectedDateStr: todayStr,
      })
    } else {
      void fetchDayDetail(todayStr, domain)
    }
  }, [
    todayStr,
    currentYear,
    currentMonth,
    domain,
    fetchCalendarBundle,
    fetchDayDetail,
  ])

  const calendarCells = React.useMemo(
    () =>
      buildCalendarGridCells(currentYear, currentMonth, todayStr, monthData),
    [currentYear, currentMonth, todayStr, monthData]
  )

  return (
    <div className="flex flex-col gap-6 pb-12">
      <CalendarHeader
        todaySummary={todaySummary}
        domain={domain}
        isLoading={isMonthLoading}
        onChangeDomain={handleChangeDomain}
      />

      <CalendarForecastBar
        forecast={forecast}
        todayStr={todayStr}
        domain={domain}
        selectedDateStr={selectedDateStr}
        onSelectDate={handleSelectDate}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <CalendarMonthGrid
          currentYear={currentYear}
          currentMonth={currentMonth}
          domain={domain}
          isPending={isMonthLoading}
          calendarCells={calendarCells}
          selectedDateStr={selectedDateStr}
          monthData={monthData}
          onSelectDate={handleSelectDate}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onGoToday={handleGoToday}
        />

        <CalendarDayDetailPanel
          selectedDateStr={selectedDateStr}
          dayDetail={dayDetail}
          todaySummary={todaySummary}
          isLoading={isDayLoading}
          onGoToday={handleGoToday}
        />
      </div>
    </div>
  )
}
