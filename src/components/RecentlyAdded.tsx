import { Spinner } from './ui/Spinner';
import { ToolPage } from '@/components/layout/ToolPage';
import { useCategories } from '@/hooks/useCategories';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { formatMKD, formatRelativeTime, UNCATEGORISED } from '@/utils/format';
import type { Expense } from '@/db/types';

interface RecentlyAddedProps {
  recent: Expense[] | undefined;
  currentUid: string;
  seenThreshold: number; // items from others newer than this were unseen when opened
}

export function RecentlyAdded({ recent, currentUid, seenThreshold }: RecentlyAddedProps) {
  const { getCategoryById } = useCategories();

  return (
    <ToolPage title="Recently added" width="max-w-xl">
      <div className="p-5">
        {recent === undefined ? (
          <Spinner height="h-32" />
        ) : recent.length === 0 ? (
          <p className="text-sm text-fg-muted text-center py-8">
            Nothing added yet. Newly added expenses will show up here.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((exp) => {
              const when = createdAtToDate(exp.createdAt);
              const category = getCategoryById(exp.categoryId);
              const isNew =
                exp.createdBy !== currentUid &&
                !!when &&
                when.getTime() > seenThreshold;
              return (
                <li key={exp.id} className="flex items-start gap-3 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-fg flex items-center gap-2">
                      <span>
                        {exp.description || (category?.name ?? UNCATEGORISED)}
                        {exp.description && (
                          <span className="text-fg-muted">, {category?.name ?? UNCATEGORISED}</span>
                        )}
                      </span>
                      {isNew && (
                        <span className="shrink-0 rounded-full bg-danger/15 px-1.5 text-[11px] font-medium leading-[18px] text-danger">
                          New
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Added by {exp.createdByName ?? 'someone'}
                      {when && <>, {formatRelativeTime(when)}</>}
                    </p>
                  </div>
                  <span className="fig whitespace-nowrap text-sm font-semibold text-fg">
                    {formatMKD(exp.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ToolPage>
  );
}
