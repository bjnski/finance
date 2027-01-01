import { useState } from 'react';
import { useYear } from '@/hooks/useYear';
import { startingYear } from '@/utils/year';
import { formatMKD, formatMonthLabel } from '@/utils/format';
import { MonthsChart } from '@/components/overview/MonthsChart';
import { Panel } from '@/components/ui/Panel';
import { Spinner } from '@/components/ui/Spinner';
import { WhereItWent } from './WhereItWent';
import { Fact, InOutStats, YearSwitcher } from './yearParts';
import { t, tn } from '@/i18n/t';

const TOP_CATEGORIES = 5;

// The whole year at a glance: money in and spent each month, the year's
// totals, what a usual month looks like, and where most of it went. A month
// picked in the chart shows its own figures. Averages count whole months only
// (not the month under way, nor a first month that started partway).
export function YearOverview({ month, onOpen }: { month: string; onOpen: () => void }) {
  const [year, setYear] = useState(() => startingYear(month));
  const [picked, setPicked] = useState<string | null>(null);
  const { summary, loading } = useYear(year);
  const hasData = summary.income > 0 || summary.spent > 0;
  const pickedMonth = picked ? summary.months.find((m) => m.month === picked) : undefined;
  const chosen = pickedMonth ?? { in: summary.income, out: summary.spent };
  const go = (next: number) => { setYear(next); setPicked(null); };

  return (
    <Panel title={t('The year')} aside={<YearSwitcher year={year} onChange={go} />} onOpen={onOpen} openLabel={t('The year: open the whole year')}>
      {loading ? (
        <Spinner />
      ) : !hasData ? (
        <p className="py-6 text-center text-sm text-fg-muted">{t('Nothing recorded in {year}.', { year })}</p>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs text-fg-muted">
              {pickedMonth ? formatMonthLabel(pickedMonth.month) : t('All of {year}', { year })}
            </p>
            <InOutStats income={chosen.in} spent={chosen.out} />
          </div>

          <MonthsChart data={summary.months} month={picked ?? ''} selected={picked} onSelect={setPicked} />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
            <Fact label={t('A usual month')} value={summary.averageOut === null ? '—' : formatMKD(summary.averageOut)}
              note={summary.wholeMonths ? tn(summary.wholeMonths, 'spent, from {n} whole month', 'spent, from {n} whole months') : t('no whole month yet')} />
            <Fact label={t('Income, usually')} value={summary.averageIn === null ? '—' : formatMKD(summary.averageIn)} note={t('a month')} />
            {summary.highest && <Fact label={t('Most spent')} value={formatMKD(summary.highest.out)} note={formatMonthLabel(summary.highest.month)} />}
            {summary.lowest && <Fact label={t('Least spent')} value={formatMKD(summary.lowest.out)} note={formatMonthLabel(summary.lowest.month)} />}
            {summary.putAside > 0 && <Fact label={t('Put aside')} value={formatMKD(summary.putAside)} note={t('in savings categories')} />}
            {summary.invested > 0 && <Fact label={t('Invested')} value={formatMKD(summary.invested)} note={t('not counted as spending')} />}
          </dl>

          {summary.categories.length > 0 && (
            <div className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-medium text-fg-muted">{t('Where most of it went')}</h3>
              <WhereItWent rows={summary.categories} spending={summary.spending} limit={TOP_CATEGORIES} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

