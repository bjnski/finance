import { CardBoard } from '@/components/arrange/CardBoard';
import { useMemo, useState } from 'react';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { useHouseholdData } from '@/context/householdDataContext';
import { useScheduled, type ScheduledInput } from '@/hooks/useScheduled';
import { addExpense } from '@/db/expenses';
import type { ScheduledItem } from '@/db/types';
import { findRecurring, type Recurring } from '@/utils/analysis';
import { formatDayHeading, formatMKD, formatMonthHeading, formatMonthLabel, isCurrentMonth, nextMonth, prevMonth, todayISO } from '@/utils/format';
import { resolveOccurrences, summarise, unscheduled, type ResolvedOccurrence } from '@/utils/schedule';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/toastContext';
import { MonthSchedule } from './MonthSchedule';
import { ScheduleCalendar } from './ScheduleCalendar';
import { OccurrenceList } from './OccurrenceList';
import { ScheduleForm } from './ScheduleForm';
import { Suggestions } from './Suggestions';
import { t } from '@/i18n/t';

/** The form's state: a new item (maybe from a suggestion) or one being edited. */
type FormState = { item?: ScheduledItem; initial: Partial<ScheduledInput> & Pick<ScheduledInput, 'startMonth'> };

// Recurring payments and income on a calendar: what's coming this month, what's
// already recorded, and a tap to record what's due. Nothing is recorded by
// itself, so a bank import can't count the same payment twice.
export function ScheduledView({ month, onAddIncome, creating = false, onCreatingDone }: {
  /** The app's main add button asked for a new recurring payment. */
  creating?: boolean;
  onCreatingDone?: () => void;
  month: string;
  /** Adds income to the month; absent while the month isn't set up. */
  onAddIncome?: MonthBudget['addExtra'];
}) {
  const { items, addItem, updateItem, removeItem } = useScheduled();
  const { forMonth, budgets, expenses, graph, savingsCategories, categoryById } = useHouseholdData();
  const notify = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const shownForm: FormState | null = form ?? (creating ? { initial: { startMonth: month } } : null);
  const closeForm = () => { setForm(null); onCreatingDone?.(); };
  const today = todayISO();

  // A payment can be recorded a few days either side of its date, across a month boundary.
  const nearby = useMemo(
    () => [prevMonth(month), month, nextMonth(month)].flatMap((m) => forMonth(m).all),
    [forMonth, month],
  );
  const extras = budgets[month]?.extras;
  const resolved = useMemo(
    () => resolveOccurrences(items ?? [], month, nearby, extras ?? [], today),
    [items, month, nearby, extras, today],
  );
  const suggestions = useMemo(
    () => unscheduled(findRecurring(expenses, graph, month, { savingsCategories }), items ?? []),
    [expenses, graph, month, savingsCategories, items],
  );

  if (items === undefined) return <Spinner height="h-64" />;

  const shown = selected ? resolved.filter((o) => o.date === selected) : resolved;

  function record(o: ResolvedOccurrence) {
    const { item } = o;
    // Optimistic, like adding an entry: offline the write is queued and only
    // resolves once the server has it, so confirm now and report a failure later.
    if (item.kind === 'expense') {
      if (!item.categoryId || !categoryById.has(item.categoryId)) {
        notify(t('Pick a category for it first'), 'danger');
        setForm({ item, initial: item });
        return;
      }
      addExpense({ amount: item.amount, categoryId: item.categoryId, description: item.description, date: o.date, ...(item.accountId ? { accountId: item.accountId } : {}) })
        .catch((err) => { console.error('Failed to record scheduled payment', err); notify(t('Couldn’t record {description}', { description: item.description }), 'danger'); });
    } else {
      if (!onAddIncome) { notify(t('Set up this month’s budget first, then record the income.'), 'danger'); return; }
      onAddIncome({ amount: item.amount, note: item.description, accountId: item.accountId, date: o.date })
        .catch((err) => { console.error('Failed to record scheduled income', err); notify(t('Couldn’t add {description} to the income', { description: item.description }), 'danger'); });
    }
    notify(t('Recorded {description}, {amount}', { description: item.description, amount: formatMKD(item.amount) }));
  }

  const fromSuggestion = (r: Recurring) => setForm({
    initial: { kind: 'expense', amount: r.monthly, description: r.label, categoryId: r.categoryId, dayOfMonth: r.day, startMonth: month },
  });

  const addButton = <Button icon="plus" onClick={() => setForm({ initial: { startMonth: month } })}>{t('Add a recurring payment')}</Button>;

  return (
    <div>
      <CardBoard screen="scheduled" cards={[
        {
          id: 'calendar', label: t('Calendar'), node: (
      <section className="grid gap-4 rounded-card bg-surface p-5 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <MonthSchedule summary={summarise(resolved)} title={formatMonthHeading(month)} />
        <ScheduleCalendar month={month} occurrences={resolved} today={today} selected={selected} onSelect={setSelected} />
      </section>
          ),
        },
        {
          id: 'due', label: t('Due this month'), node: items.length === 0 ? (
        <Panel title={t('Nothing scheduled yet')}>
          <p className="mb-4 text-sm text-fg-muted">
            {t('Add what comes back every month, like rent, subscriptions or pay. It shows on the calendar, and when it’s due you can record it with one tap.')}
          </p>
          {addButton}
        </Panel>
      ) : (
        <Panel
          title={selected ? formatDayHeading(selected, today) : isCurrentMonth(month) ? t('Due this month') : t('Due in {month}', { month: formatMonthLabel(month) })}
          aside={selected && <button type="button" onClick={() => setSelected(null)} className="hover:text-fg">{t('Whole month')}</button>}
        >
          {shown.length === 0
            ? <p className="text-sm text-fg-muted">{selected ? t('Nothing scheduled on this day.') : t('Nothing scheduled this month.')}</p>
            : <OccurrenceList occurrences={shown} onRecord={record} onOpen={(o) => setForm({ item: o.item, initial: o.item })} />}
        </Panel>
          ),
        },
        {
          id: 'suggestions', label: t('Suggestions'), node: suggestions.length > 0 && (
        <Panel title={t('Suggestions')} aside={t('Paid every month, not scheduled yet')}>
          <Suggestions recurring={suggestions} onSchedule={fromSuggestion} />
        </Panel>
          ),
        },
      ]} />


      {shownForm && (
        <ScheduleForm
          initial={shownForm.initial}
          isNew={!shownForm.item}
          onClose={closeForm}
          onSave={async (input) => {
            if (shownForm.item?.id) await updateItem(shownForm.item.id, input);
            else await addItem(input);
            notify(shownForm.item ? t('Saved') : t('Scheduled {description}', { description: input.description }));
          }}
          onDelete={shownForm.item?.id ? () => removeItem(shownForm.item!.id!) : undefined}
        />
      )}
    </div>
  );
}
