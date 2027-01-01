import { useState } from 'react';
import { useYear } from '@/hooks/useYear';
import { categoryShares, quartersOf, type YearMonth, type YearQuarter } from '@/utils/year';
import { formatMKD, formatMonthLabel, formatMonthShort } from '@/utils/format';
import { MonthsChart } from '@/components/overview/MonthsChart';
import { CardBoard } from '@/components/arrange/CardBoard';
import { Panel } from '@/components/ui/Panel';
import { Segmented } from '@/components/ui/Segmented';
import { Spinner } from '@/components/ui/Spinner';
import { Icon } from '@/components/ui/Icon';
import { WhereItWent } from './WhereItWent';
import { Fact, InOutStats, YearSwitcher } from './yearParts';
import { t, tn, tx } from '@/i18n/t';

type Mode = 'months' | 'quarters' | 'year';
const MODES: { value: Mode; label: string }[] = [
  { value: 'months', label: tx('Months') },
  { value: 'quarters', label: tx('Quarters') },
  { value: 'year', label: tx('Year') },
];

/** "Q2" from 2026-Q2. */
const quarterTick = (key: string) => t('Q{n}', { n: key.slice(-1) });
/** "Q2 2026 (Apr–Jun)". */
function quarterTitle(key: string): string {
  const year = key.slice(0, 4);
  const first = (Number(key.slice(-1)) - 1) * 3 + 1;
  const month = (n: number) => `${year}-${String(n).padStart(2, '0')}`;
  return t('Q{n} {year} ({months})', { n: key.slice(-1), year, months: `${formatMonthShort(month(first))}–${formatMonthShort(month(first + 2))}` });
}

// A whole year, by month, by quarter, or all of it. Picking a month or a
// quarter (on the chart or in the table) narrows the figures and where the
// money went to it; each category opens to list its entries.
export function YearView({ initialYear }: { initialYear: number }) {
  const [year, setYear] = useState(initialYear);
  const [mode, setMode] = useState<Mode>('months');
  const [picked, setPicked] = useState<string | null>(null);
  const { summary, loading } = useYear(year);

  const quarters = quartersOf(summary);
  const periods: (YearMonth | YearQuarter)[] = mode === 'quarters' ? quarters : summary.months;
  const pickedPeriod = mode === 'year' ? undefined : periods.find((p) => p.month === picked);
  const scopeMonths = new Set(pickedPeriod ? ('months' in pickedPeriod ? pickedPeriod.months : [pickedPeriod.month]) : summary.months.map((m) => m.month));
  const inScope = summary.months.filter((m) => scopeMonths.has(m.month));
  const add = (pick: (m: YearMonth) => number) => inScope.reduce((s, m) => s + pick(m), 0);
  const spending = summary.spending.filter((e) => scopeMonths.has(e.month));
  const titleOf = mode === 'quarters' ? quarterTitle : formatMonthLabel;
  const scopeName = pickedPeriod ? titleOf(pickedPeriod.month) : t('All of {year}', { year });

  const changeYear = (next: number) => { setYear(next); setPicked(null); };
  const changeMode = (next: Mode) => { setMode(next); setPicked(null); };
  const pick = (key: string | null) => setPicked(mode === 'year' || key === picked ? null : key);

  const controls = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <YearSwitcher year={year} onChange={changeYear} />
      <Segmented options={MODES} value={mode} onChange={changeMode} label={t('Show the year by')} className="w-full max-w-xs" />
    </div>
  );

  if (loading) return <>{controls}<Spinner height="h-64" /></>;
  if (summary.income === 0 && summary.spent === 0) {
    return <>{controls}<Panel><p className="py-6 text-center text-sm text-fg-muted">{t('Nothing recorded in {year}.', { year })}</p></Panel></>;
  }

  return (
    <>
      {controls}
      <CardBoard screen="year" layout="columns" cards={[
        {
          id: 'summary', label: t('The year'), node: (
            <Panel
              title={scopeName}
              aside={pickedPeriod && (
                <button type="button" onClick={() => setPicked(null)} className="inline-flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-sm font-medium text-fg hover:bg-hover">
                  {t('All of {year}', { year })} <Icon name="close" className="size-3.5" />
                </button>
              )}
            >
              <InOutStats income={add((m) => m.in)} spent={add((m) => m.out)} />
              <div className="mt-5">
                <MonthsChart
                  data={periods} month={picked ?? ''} selected={pickedPeriod ? picked : null} onSelect={pick}
                  {...(mode === 'quarters' ? { tickLabel: quarterTick, titleOf: quarterTitle } : {})}
                />
              </div>
              {(add((m) => m.putAside) > 0 || add((m) => m.invested) > 0) && (
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
                  {add((m) => m.putAside) > 0 && <Fact label={t('Put aside')} value={formatMKD(add((m) => m.putAside))} note={t('in savings categories')} />}
                  {add((m) => m.invested) > 0 && <Fact label={t('Invested')} value={formatMKD(add((m) => m.invested))} note={t('not counted as spending')} />}
                </dl>
              )}
            </Panel>
          ),
        },
        {
          id: 'usual', label: t('A usual month'), node: (
            <Panel title={t('A usual month')} aside={summary.wholeMonths ? tn(summary.wholeMonths, 'From {n} whole month', 'From {n} whole months') : undefined}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Fact label={t('Spent')} value={summary.averageOut === null ? '—' : formatMKD(summary.averageOut)} note={summary.wholeMonths ? t('a month') : t('no whole month yet')} />
                <Fact label={t('Income, usually')} value={summary.averageIn === null ? '—' : formatMKD(summary.averageIn)} note={t('a month')} />
                {summary.highest && <Fact label={t('Most spent')} value={formatMKD(summary.highest.out)} note={formatMonthLabel(summary.highest.month)} />}
                {summary.lowest && <Fact label={t('Least spent')} value={formatMKD(summary.lowest.out)} note={formatMonthLabel(summary.lowest.month)} />}
              </dl>
            </Panel>
          ),
        },
        {
          id: 'periods', label: t('Month by month'), node: (
            <Panel title={mode === 'quarters' ? t('Quarter by quarter') : t('Month by month')}>
              <PeriodTable periods={mode === 'quarters' ? quarters : summary.months} titleOf={titleOf} picked={pickedPeriod?.month ?? null} onPick={mode === 'year' ? undefined : pick} />
            </Panel>
          ),
        },
        {
          id: 'where', label: t('Where it went'), node: (
            <Panel title={t('Where it went')} subtitle={scopeName}>
              {spending.length === 0
                ? <p className="text-sm text-fg-muted">{t('Nothing spent in this period.')}</p>
                : <WhereItWent key={`${year}-${mode}-${picked}`} rows={categoryShares(spending)} spending={spending} />}
            </Panel>
          ),
        },
      ]} />
    </>
  );
}

/** Each month or quarter: in, spent and what was left; a row picks its period. */
function PeriodTable({ periods, titleOf, picked, onPick }: {
  periods: (YearMonth | YearQuarter)[];
  titleOf: (key: string) => string;
  picked: string | null;
  onPick?: (key: string) => void;
}) {
  const cols = 'grid grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] items-baseline gap-2';
  return (
    <div className="text-sm">
      <div className={`${cols} px-2 pb-2 text-xs text-fg-muted`}>
        <span />
        <span className="text-right">{t('In')}</span>
        <span className="text-right">{t('Spent')}</span>
        <span className="text-right">{t('Left')}</span>
      </div>
      <ul>
        {periods.map((p) => {
          const left = p.in - p.out;
          const row = (
            <>
              <span className="truncate text-fg">{titleOf(p.month)}</span>
              <span className="fig text-right text-fg-muted">{p.in ? formatMKD(p.in) : '—'}</span>
              <span className="fig text-right text-fg">{p.out ? formatMKD(p.out) : '—'}</span>
              <span className={`fig text-right ${left < 0 ? 'text-danger' : 'text-success'}`}>{p.in || p.out ? formatMKD(left) : '—'}</span>
            </>
          );
          return (
            <li key={p.month}>
              {onPick ? (
                <button
                  type="button" onClick={() => onPick(p.month)} aria-pressed={picked === p.month}
                  className={`${cols} w-full rounded-control px-2 py-2 text-left transition-colors hover:bg-hover ${picked === p.month ? 'bg-hover' : ''}`}
                >{row}</button>
              ) : <div className={`${cols} px-2 py-2`}>{row}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
