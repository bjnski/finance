import type { ResolvedOccurrence } from '@/utils/schedule';
import { WEEK_START, calendarWeeks } from '@/utils/schedule';
import { groupBy } from '@/utils/aggregate';
import { formatDayHeading, formatMKD } from '@/utils/format';
import { useItemColor } from './useItemColor';
import { dateLocale } from '@/i18n/t';

/** Dots shown under a day before the rest are summed up as "+n". */
const MAX_DOTS = 3;

// 7 Jan 2024 was a Sunday: day i of the week is 7 + i. Named in the app's language.
const weekdays = () => Array.from({ length: 7 }, (_, i) =>
  new Date(2024, 0, 7 + ((WEEK_START + i) % 7)).toLocaleDateString(dateLocale(), { weekday: 'short' }).slice(0, 2));

// The month as a calendar: today ringed, a dot per payment in its colour, and
// each day a button that shows what falls on it.
export function ScheduleCalendar({ month, occurrences, today, selected, onSelect }: {
  month: string;
  occurrences: ResolvedOccurrence[];
  today: string;
  selected: string | null;
  onSelect: (date: string | null) => void;
}) {
  const byDate = groupBy(occurrences, (o) => o.date);
  const colorOf = useItemColor();

  return (
    <table className="w-full table-fixed border-collapse text-center">
      <thead>
        <tr>{weekdays().map((d) => <th key={d} scope="col" className="pb-2 text-xs font-medium text-fg-muted">{d}</th>)}</tr>
      </thead>
      <tbody>
        {calendarWeeks(month).map((week, i) => (
          <tr key={i} className="border-t border-line">
            {week.map((date, j) => {
              if (!date) return <td key={j} />;
              const list = byDate.get(date) ?? [];
              const isSelected = date === selected;
              const label = [
                formatDayHeading(date, today),
                ...list.map((o) => `${o.item.description} ${formatMKD(o.item.amount)}`),
              ].join(', ');
              return (
                <td key={date} className="p-0.5 sm:p-1">
                  <button
                    type="button" aria-pressed={isSelected} aria-label={label}
                    onClick={() => onSelect(isSelected ? null : date)}
                    className={`flex h-12 w-full flex-col items-center justify-center gap-1 rounded-control transition-colors sm:h-14 ${isSelected ? 'bg-raised' : 'hover:bg-raised/60'}`}
                  >
                    <span className={`fig inline-flex size-7 items-center justify-center rounded-full text-sm ${date === today ? 'font-semibold text-fg ring-2 ring-accent' : 'text-fg'}`}>
                      {Number(date.slice(8))}
                    </span>
                    <span aria-hidden className="flex h-1.5 items-center gap-0.5">
                      {list.slice(0, MAX_DOTS).map((o) => (
                        <span
                          key={o.item.id} className={`size-1.5 rounded-full ${o.status.state === 'recorded' ? 'opacity-40' : ''}`}
                          style={{ backgroundColor: colorOf(o.item) }}
                        />
                      ))}
                      {list.length > MAX_DOTS && <span className="text-3xs leading-none text-fg-muted">+{list.length - MAX_DOTS}</span>}
                    </span>
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
