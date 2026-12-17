import { DateFilter } from "./date-filter";
import type { useFilters } from "./use-resource";

export function SalesFilters({
  filters,
  period,
  monthLabel,
}: {
  filters: ReturnType<typeof useFilters>;
  period?: { date: string; month: string };
  monthLabel: string;
}) {
  const date = filters.get("date") || period?.date || "";
  const month = filters.get("month") || period?.month || "";

  return (
    <div className="filter-row sales-filters">
      <DateFilter
        label="Sales date"
        value={date}
        onChange={(value) => filters.set({ date: value, month })}
      />
      <DateFilter
        label={monthLabel}
        monthOnly
        value={month}
        onChange={(value) => filters.set({ date, month: value })}
      />
    </div>
  );
}
