"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useDisplayDate, useLanguage, useText } from "./language";
import { Icon } from "./workspace-icons";
import { createDateFormatter } from "@/lib/sell-room";

type View = "days" | "months" | "years";

const weekdays = Array.from({ length: 7 }, (_, day) =>
  calendarDate(2026, 0, 4 + day),
);
const khmerWeekdays = ["អា", "ច", "អ", "ពុ", "ព្រ", "សុ", "សៅ"];
const businessDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Phnom_Penh",
  dateStyle: "short",
});
const dayOffsets: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

function calendarDate(year: number, month: number, day = 1) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function allowed(value: string, min: string, max: string) {
  return /^\d{4}-/.test(value) && value >= min && value <= max;
}

function initialDay(value: string, today: string, min: string, max: string) {
  const date = value.length === 7 ? value + "-01" : value;
  const start =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
      ? date
      : today;
  return start < min ? min : start > max ? max : start;
}

export function DateFilter({
  label,
  value,
  onChange,
  min = "0001-01-01",
  max = "9999-12-31",
  monthOnly = false,
  clearable = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  monthOnly?: boolean;
  clearable?: boolean;
}) {
  const id = useId();
  const t = useText();
  const language = useLanguage();
  const displayDate = useDisplayDate();
  const shortMonth = createDateFormatter(language, {
    month: "short",
    timeZone: "UTC",
  });
  const longMonth = createDateFormatter(language, {
    month: "long",
    timeZone: "UTC",
  });
  const dayLabel = createDateFormatter(language, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const weekday = createDateFormatter(language, {
    weekday: "long",
    timeZone: "UTC",
  });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);
  const [today, setToday] = useState("");
  const [activeDay, setActiveDay] = useState("2000-01-01");
  const [view, setView] = useState<View>(monthOnly ? "months" : "days");

  const active = new Date(activeDay + "T00:00:00Z");
  const year = active.getUTCFullYear();
  const month = active.getUTCMonth();
  const yearPage = Math.floor((year - 1) / 12) * 12 + 1;
  const first = calendarDate(year, month);
  const dayCount = calendarDate(year, month + 1, 0).getUTCDate();
  const weekCount = Math.ceil((first.getUTCDay() + dayCount) / 7);

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    panel.current
      ?.querySelector<HTMLButtonElement>("[data-calendar-focus]")
      ?.focus({ preventScroll: true });
  });

  function openCalendar() {
    const current = businessDay.format(new Date());
    setToday(current);
    setActiveDay(initialDay(value, current, min, max));
    setView(monthOnly ? "months" : "days");
  }

  function choose(next: string) {
    panel.current?.hidePopover();
    trigger.current?.focus();
    onChange(next);
  }

  function monthAvailable(targetYear: number, targetMonth: number) {
    const start = calendarDate(targetYear, targetMonth);
    const end = calendarDate(targetYear, targetMonth + 1, 0);
    return (
      start.getUTCFullYear() >= 1 &&
      start.getUTCFullYear() <= 9999 &&
      dateKey(start) <= max &&
      dateKey(end) >= min
    );
  }

  function yearAvailable(targetYear: number) {
    return (
      targetYear >= Number(min.slice(0, 4)) &&
      targetYear <= Number(max.slice(0, 4))
    );
  }

  function moveToMonth(targetYear: number, targetMonth: number) {
    const next = dateKey(calendarDate(targetYear, targetMonth));
    setActiveDay(next < min ? min : next > max ? max : next);
  }

  function canNavigate(direction: number) {
    if (view === "days") return monthAvailable(year, month + direction);
    if (view === "months") return yearAvailable(year + direction);
    const nextPage = yearPage + direction * 12;
    return (
      nextPage <= Number(max.slice(0, 4)) &&
      nextPage + 11 >= Number(min.slice(0, 4))
    );
  }

  function navigate(direction: number) {
    if (view === "days") moveToMonth(year, month + direction);
    if (view === "months") moveToMonth(year + direction, month);
    if (view === "years")
      moveToMonth(Math.min(9999, yearPage + direction * 12), 0);
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    const offset = dayOffsets[event.key];
    if (offset === undefined && event.key !== "Home" && event.key !== "End")
      return;
    event.preventDefault();
    const move =
      offset ?? (event.key === "Home" ? -day.getUTCDay() : 6 - day.getUTCDay());
    const next = dateKey(
      calendarDate(
        day.getUTCFullYear(),
        day.getUTCMonth(),
        day.getUTCDate() + move,
      ),
    );
    if (next === activeDay || !allowed(next, min, max)) return;
    pendingFocus.current = true;
    setActiveDay(next);
  }

  const valueLabel =
    value &&
    /^\d{4}-\d{2}(-\d{2})?$/.test(value) &&
    Number.isFinite(Date.parse(value))
      ? displayDate(
          monthOnly ? value + "-01" : value,
          monthOnly
            ? { month: "short", year: "numeric" }
            : { dateStyle: "medium" },
        )
      : monthOnly
        ? t("Select month")
        : clearable
          ? t("Any")
          : t("Select date");
  const period =
    view === "days" ? "month" : view === "months" ? "year" : "12 years";

  return (
    <div
      className={
        clearable ? "field date-field date-field-inline" : "field date-field"
      }
    >
      <span id={id + "-label"}>{t(label)}</span>
      <button
        ref={trigger}
        type="button"
        className="date-trigger"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-labelledby={id + "-label " + id + "-value"}
        onClick={openCalendar}
      >
        <Icon name="calendar" />
        <span id={id + "-value"}>{valueLabel}</span>
      </button>
      <div
        id={id}
        ref={panel}
        className="calendar-popover"
        popover="auto"
        role="dialog"
        aria-label={t("Choose {label}", { label: t(label).toLowerCase() })}
        onToggle={(event) => {
          if (event.newState === "open") {
            panel.current
              ?.querySelector<HTMLButtonElement>("[data-calendar-focus]")
              ?.focus({ preventScroll: true });
          }
        }}
      >
        <div className="calendar-heading">
          <button
            type="button"
            className="calendar-arrow"
            aria-label={t("Previous " + period)}
            disabled={!canNavigate(-1)}
            onClick={() => navigate(-1)}
          >
            <Icon name="chevron-left" />
          </button>
          <div className="calendar-period">
            {!monthOnly && view === "days" && (
              <button
                type="button"
                aria-label={t("Choose month, {month}", {
                  month: longMonth(first),
                })}
                onClick={() => {
                  pendingFocus.current = true;
                  setView("months");
                }}
              >
                {shortMonth(first)} <Icon name="chevron-down" />
              </button>
            )}
            {view === "years" ? (
              <span aria-live="polite">
                {yearPage}–{Math.min(yearPage + 11, 9999)}
              </span>
            ) : (
              <button
                type="button"
                aria-label={t("Choose year, {year}", { year: String(year) })}
                onClick={() => {
                  pendingFocus.current = true;
                  setView("years");
                }}
              >
                {year} <Icon name="chevron-down" />
              </button>
            )}
          </div>
          <button
            type="button"
            className="calendar-arrow"
            aria-label={t("Next " + period)}
            disabled={!canNavigate(1)}
            onClick={() => navigate(1)}
          >
            <Icon name="chevron-right" />
          </button>
        </div>
        {view === "days" && (
          <>
            <span className="visually-hidden" aria-live="polite">
              {longMonth(first)} {year}
            </span>
            <table
              className="calendar-grid"
              role="grid"
              aria-label={longMonth(first) + " " + year}
            >
              <thead>
                <tr>
                  {weekdays.map((day) => (
                    <th
                      key={day.getTime()}
                      scope="col"
                      aria-label={weekday(day)}
                    >
                      {language === "km"
                        ? khmerWeekdays[day.getUTCDay()]
                        : weekday(day).slice(0, 2)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: weekCount }, (_, week) => (
                  <tr key={week}>
                    {weekdays.map((_, index) => {
                      const day = calendarDate(
                        year,
                        month,
                        week * 7 + index - first.getUTCDay() + 1,
                      );
                      const key = dateKey(day);
                      return (
                        <td key={key} aria-selected={key === value}>
                          <button
                            type="button"
                            className="calendar-day"
                            aria-label={dayLabel(day)}
                            aria-current={key === today ? "date" : undefined}
                            data-outside={day.getUTCMonth() !== month}
                            data-calendar-focus={
                              key === activeDay ? "" : undefined
                            }
                            tabIndex={key === activeDay ? 0 : -1}
                            disabled={!allowed(key, min, max)}
                            onKeyDown={(event) => moveDay(event, day)}
                            onClick={() => choose(key)}
                          >
                            {day.getUTCDate()}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {view === "months" && (
          <div
            className="calendar-choices"
            aria-label={t("Months")}
            role="group"
          >
            {Array.from({ length: 12 }, (_, index) => {
              const start = calendarDate(year, index);
              const key = dateKey(start).slice(0, 7);
              return (
                <button
                  type="button"
                  key={key}
                  disabled={!monthAvailable(year, index)}
                  aria-label={longMonth(start)}
                  data-calendar-focus={month === index ? "" : undefined}
                  aria-pressed={monthOnly ? value === key : month === index}
                  onClick={() => {
                    if (monthOnly) choose(key);
                    else {
                      moveToMonth(year, index);
                      pendingFocus.current = true;
                      setView("days");
                    }
                  }}
                >
                  {shortMonth(start)}
                </button>
              );
            })}
          </div>
        )}
        {view === "years" && (
          <div
            className="calendar-choices"
            aria-label={t("Years")}
            role="group"
          >
            {Array.from(
              { length: Math.min(12, 10000 - yearPage) },
              (_, index) => {
                const choice = yearPage + index;
                return (
                  <button
                    type="button"
                    key={choice}
                    disabled={!yearAvailable(choice)}
                    aria-pressed={year === choice}
                    data-calendar-focus={year === choice ? "" : undefined}
                    onClick={() => {
                      moveToMonth(choice, month);
                      pendingFocus.current = true;
                      setView("months");
                    }}
                  >
                    {choice}
                  </button>
                );
              },
            )}
          </div>
        )}
        {clearable && value && (
          <div className="calendar-footer">
            <button type="button" onClick={() => choose("")}>
              {t("Clear date")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
