import { useState } from 'react';
import type { BudgetSetup } from '@/hooks/useMonthBudget';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthLabel, parseDenars, prevMonth } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/MoneyField';
import { t } from '@/i18n/t';
import { useToast } from '@/components/ui/toastContext';

// Shown for a month without a budget yet: each account's pay (or one income,
// before accounts) and the savings goal, filled in from the accounts and from
// last month so a usual month is one tap.
export function MonthSetup({ month, onCreate }: { month: string; onCreate: (setup: BudgetSetup) => Promise<void> }) {
  const { accounts, budgets } = useHouseholdData();
  const last = budgets[prevMonth(month)];
  const [pays, setPays] = useState<Record<string, string>>(() => Object.fromEntries(accounts.map((a) => [a.id!, String(a.pay)])));
  const [income, setIncome] = useState(last && !last.incomes ? String(last.income) : '');
  const [goal, setGoal] = useState(last ? String(last.savingsGoal) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const notify = useToast();

  // Accounts added after the form opened get their usual pay too.
  const payOf = (id: string) => pays[id] ?? String(accounts.find((a) => a.id === id)?.pay ?? '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const savingsGoal = parseDenars(goal);
    let setup: BudgetSetup;
    let total: number;
    if (accounts.length > 0) {
      const incomes: Record<string, number> = {};
      for (const a of accounts) {
        const v = parseDenars(payOf(a.id!));
        if (v === null) { setError(t('Enter {name}’s pay in denars.', { name: a.name })); return; }
        incomes[a.id!] = v;
      }
      total = Object.values(incomes).reduce((s, v) => s + v, 0);
      setup = { incomes, savingsGoal: savingsGoal ?? 0 };
    } else {
      const v = parseDenars(income);
      if (v === null) { setError(t('Enter the income in denars.')); return; }
      total = v;
      setup = { income: v, savingsGoal: savingsGoal ?? 0 };
    }
    if (savingsGoal === null) { setError(t('Enter the savings goal in denars (0 for none).')); return; }
    if (savingsGoal > total) { setError(t('The savings goal can’t be more than the income, {amount}.', { amount: formatMKD(total) })); return; }
    setError('');
    setSaving(true);
    try {
      await onCreate(setup);
    } catch (err) {
      console.error('Failed to set up the month', err);
      // A refused save briefly shows the month and then takes it back, so the
      // form may be new by now: say it in a toast too, with the reason.
      const reason = (err as { code?: string }).code;
      setError(t('Couldn’t save. Check the connection and try again.'));
      notify(reason ? `${t('Couldn’t save. Check the connection and try again.')} (${reason})` : t('Couldn’t save. Check the connection and try again.'), 'danger');
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-card bg-surface p-7 sm:p-8">
        <div className="mb-6">
          <h2 className="text-heading font-semibold text-fg">{t('Set up {month}', { month: formatMonthLabel(month) })}</h2>
          <p className="mt-1 text-sm text-fg-muted">
            {accounts.length > 0
              ? t('Each of you, your pay this month, then how much to put aside together.')
              : t('The month’s income and how much to put aside. You can split the income into an account each later, under Budgets.')}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {accounts.length > 0
            ? accounts.map((a) => (
              <MoneyField key={a.id} label={t('{name}’s pay', { name: a.name })} value={payOf(a.id!)} onChange={(v) => setPays((p) => ({ ...p, [a.id!]: v }))} />
            ))
            : <MoneyField label={t('Monthly income')} value={income} onChange={setIncome} />}
          <MoneyField label={t('Savings goal')} value={goal} onChange={setGoal} />
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" block disabled={saving}>{saving ? t('Saving…') : t('Get started')}</Button>
        </form>
      </div>
    </div>
  );
}
