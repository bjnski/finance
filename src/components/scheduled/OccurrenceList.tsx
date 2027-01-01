import type { ResolvedOccurrence } from '@/utils/schedule';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatShortDate } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { OccurrenceIcon } from './OccurrenceIcon';
import { t } from '@/i18n/t';

// The month's scheduled payments and income, each with where it stands. One
// still to record and due (or nearly) can be recorded with a tap.
export function OccurrenceList({ occurrences, onRecord, onOpen }: {
  occurrences: ResolvedOccurrence[];
  onRecord: (o: ResolvedOccurrence) => void;
  onOpen: (o: ResolvedOccurrence) => void;
}) {
  const { categoryName, accounts } = useHouseholdData();

  const detail = (o: ResolvedOccurrence) => {
    const when = o.status.state === 'recorded'
      ? o.status.date ? t('Recorded {date}', { date: formatShortDate(o.status.date) }) : t('Recorded')
      : t('Due {date}', { date: formatShortDate(o.date) });
    const where = o.item.kind === 'expense'
      ? categoryName(o.item.categoryId ?? '')
      : accounts.find((a) => a.id === o.item.accountId)?.name ?? t('Shared income');
    return `${when}, ${where}`;
  };

  return (
    <ul className="-mx-2">
      {occurrences.map((o) => {
        const income = o.item.kind === 'income';
        const recorded = o.status.state === 'recorded';
        return (
          <li key={`${o.item.id}-${o.date}`} className="flex items-center gap-2 rounded-control pr-2 transition-colors hover:bg-raised">
            <button type="button" onClick={() => onOpen(o)} className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left">
              <OccurrenceIcon item={o.item} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{o.item.description || categoryName(o.item.categoryId ?? '')}</span>
                <span className={`block truncate text-xs ${o.status.state === 'due' ? 'text-warning' : 'text-fg-muted'}`}>{detail(o)}</span>
              </span>
              <span className={`fig whitespace-nowrap font-semibold ${recorded ? 'text-fg-muted' : income ? 'text-success' : 'text-fg'}`}>
                {income ? '+' : '−'}{formatMKD(o.item.amount)}
              </span>
            </button>
            {o.status.state === 'due' && (
              <Button size="sm" variant="secondary" onClick={() => onRecord(o)} aria-label={t('Record {description}', { description: o.item.description })}>{t('Record')}</Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
