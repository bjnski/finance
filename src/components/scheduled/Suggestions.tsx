import type { Recurring } from '@/utils/analysis';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, ordinal } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';

/** The day number with its English ending: 1st, 2nd, 23rd. */
// Payments that came back month after month but aren't scheduled yet.
export function Suggestions({ recurring, onSchedule }: { recurring: Recurring[]; onSchedule: (r: Recurring) => void }) {
  const { categoryName } = useHouseholdData();
  return (
    <ul className="-mx-2">
      {recurring.map((r) => (
        <li key={r.key} className="flex items-center gap-3 rounded-control px-2 py-2.5">
          <CategoryIcon name={categoryName(r.categoryId)} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-fg">{r.label}</span>
            <span className="money block truncate text-xs text-fg-muted">
              About {formatMKD(r.monthly)} around the {ordinal(r.day)}, seen in {r.monthsSeen} months
            </span>
          </span>
          <Button size="sm" variant="secondary" icon="plus" onClick={() => onSchedule(r)}>Schedule it</Button>
        </li>
      ))}
    </ul>
  );
}
