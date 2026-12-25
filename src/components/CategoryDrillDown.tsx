import { useState } from 'react';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { ProgressBar } from './ui/ProgressBar';
import { sumAmounts } from '@/utils/aggregate';
import { isSpending } from '@/utils/spending';
import { useCategories } from '@/hooks/useCategories';
import { useHouseholdData } from '@/context/householdDataContext';
import { deleteExpense, updateExpense } from '@/db/expenses';
import { formatMKD, formatShortDate, formatMonthLabel } from '@/utils/format';
import type { Category, Expense } from '@/db/types';

type SortField = 'date' | 'description' | 'amount';
type SortDir = 'asc' | 'desc';

interface CategoryDrillDownProps {
  categoryId: string;
  month: string;
  onClose: () => void;
}

interface EditState {
  amount: string;
  description: string;
  date: string;
  categoryId: string;
}

export function CategoryDrillDown({ categoryId, month, onClose }: CategoryDrillDownProps) {
  const { forMonth, graph } = useHouseholdData();
  const expenses = forMonth(month).all;
  const { categories, getCategoryById } = useCategories();

  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState>({ amount: '', description: '', date: '', categoryId: '' });
  const [editError, setEditError] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const category = getCategoryById(categoryId);
  const categoryExpenses = expenses.filter((e) => e.categoryId === categoryId);

  const sorted = [...categoryExpenses].sort((a, b) => {
    let cmp = 0;
    if (sortField === 'date') cmp = a.date.localeCompare(b.date);
    else if (sortField === 'description') cmp = a.description.localeCompare(b.description);
    else cmp = a.amount - b.amount;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  // Payments to "not spending" shops are listed (so they can be edited) but not totalled.
  const total = sumAmounts(categoryExpenses.filter((e) => isSpending(e, graph)));
  const limit = category?.monthlyLimit;
  const hasLimit = typeof limit === 'number' && limit > 0;
  const remaining = hasLimit ? limit - total : 0;
  const isOver = hasLimit && remaining < 0;
  const spentPct = hasLimit ? Math.min(100, Math.round((total / limit) * 100)) : 0;

  function toggleSort(field: SortField) {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDir('desc'); }
  }

  function startEdit(exp: Expense) {
    setEditingId(exp.id!);
    setEditState({ amount: String(exp.amount), description: exp.description, date: exp.date, categoryId: exp.categoryId });
    setEditError('');
  }

  async function saveEdit(id: string) {
    const num = parseFloat(editState.amount);
    if (isNaN(num) || num <= 0) { setEditError('Enter a positive amount.'); return; }
    if (!editState.categoryId) { setEditError('Select a category.'); return; }
    await updateExpense(id, {
      amount: Math.round(num),
      description: editState.description.trim(),
      date: editState.date,
      categoryId: editState.categoryId,
    });
    setEditingId(null);
    setEditError('');
  }

  const SortIcon = ({ field }: { field: SortField }) =>
    sortField !== field ? <span className="text-rule-bold">↕</span> : <span className="text-ink">{sortDir === 'asc' ? '↑' : '↓'}</span>;

  return (
    <>
      <Modal title={category?.name ?? 'Category'} onClose={onClose} maxWidth="max-w-2xl">
        <div className="px-5 sm:px-6 py-5 space-y-6">
          {/* The category's month at a glance: what's spent, against the limit if there is one. */}
          <section>
            <p className="text-[13px] text-ink-soft">Spent in {formatMonthLabel(month)}</p>
            <p className="mt-0.5 flex items-baseline gap-2 flex-wrap">
              <span className={`fig text-[40px] leading-none font-medium ${isOver ? 'text-debit' : 'text-ink'}`}>{Math.round(total).toLocaleString('de-DE')}</span>
              <span className="fig text-lg text-ink-soft">{hasLimit ? `of ${Math.round(limit).toLocaleString('de-DE')} ден` : 'ден'}</span>
            </p>
            {hasLimit && (
              <>
                <ProgressBar pct={spentPct} tone={isOver ? 'debit' : spentPct >= 80 ? 'caution' : 'ink'} className="mt-3" />
                <p className={`mt-2 text-sm ${isOver ? 'text-debit' : 'text-ink-soft'}`}>
                  {isOver
                    ? `${formatMKD(-remaining)} over the limit, ${Math.round((total / limit) * 100)}% of it.`
                    : `${formatMKD(remaining)} left, ${spentPct}% of the limit used.`}
                </p>
              </>
            )}
          </section>

          {categoryExpenses.length === 0 ? (
            <p className="text-sm text-ink-soft text-center py-8">No expenses in this category.</p>
          ) : (
            <div>
              <div className="eyebrow mb-2">Entries</div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-rule-bold">
                      <th className="text-left py-2 pr-4 text-xs font-normal text-ink-soft cursor-pointer hover:text-ink select-none whitespace-nowrap" onClick={() => toggleSort('date')}>
                        Date <SortIcon field="date" />
                      </th>
                      <th className="text-left py-2 pr-4 text-xs font-normal text-ink-soft cursor-pointer hover:text-ink select-none whitespace-nowrap w-full" onClick={() => toggleSort('description')}>
                        Description <SortIcon field="description" />
                      </th>
                      <th className="text-left py-2 pr-4 text-xs font-normal text-ink-soft cursor-pointer hover:text-ink select-none whitespace-nowrap" onClick={() => toggleSort('amount')}>
                        Amount <SortIcon field="amount" />
                      </th>
                      <th className="py-2 w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((exp) =>
                      editingId === exp.id ? (
                        <EditRow key={exp.id} state={editState} error={editError} categories={categories} onChange={setEditState}
                          onSave={() => saveEdit(exp.id!)} onCancel={() => { setEditingId(null); setEditError(''); }} />
                      ) : (
                        <tr key={exp.id} className="border-b border-ledgerbar hover:bg-ledgerbar group">
                          <td className="py-2.5 pr-4 text-ink-soft whitespace-nowrap fig text-sm">{formatShortDate(exp.date)}</td>
                          <td className="py-2.5 pr-4 text-ink truncate max-w-[200px]">
                            {exp.description || <span className="text-rule-bold italic">—</span>}
                            {!isSpending(exp, graph) && <span className="ml-1.5 eyebrow">not counted</span>}
                          </td>
                          <td className="py-2.5 pr-4 text-left fig font-medium text-ink whitespace-nowrap">{formatMKD(exp.amount)}</td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => startEdit(exp)} title="Edit"
                                className="w-6 h-6 flex items-center justify-center rounded text-ink-soft hover:text-ink hover:bg-white transition-colors">
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                              <button onClick={() => setDeleteTargetId(exp.id!)} title="Delete"
                                className="w-6 h-6 flex items-center justify-center rounded text-ink-soft hover:text-debit hover:bg-debit/10 transition-colors">
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-double border-ink">
                      <td colSpan={2} className="pt-3 text-xs text-ink-soft">
                        {categoryExpenses.length} entr{categoryExpenses.length !== 1 ? 'ies' : 'y'}
                      </td>
                      <td className="pt-3 pr-4 text-left fig font-semibold text-ink whitespace-nowrap">{formatMKD(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {deleteTargetId !== null && (
        <ConfirmDialog message="Delete this expense? This cannot be undone." confirmLabel="Delete"
          onConfirm={() => { deleteExpense(deleteTargetId).catch((err) => console.error('Failed to delete expense', err)); setDeleteTargetId(null); }}
          onCancel={() => setDeleteTargetId(null)} />
      )}
    </>
  );
}

function EditRow({ state, error, categories, onChange, onSave, onCancel }: {
  state: EditState; error: string; categories: Category[];
  onChange: (s: EditState) => void; onSave: () => void; onCancel: () => void;
}) {
  return (
    <tr className="border-b border-rule bg-ledgerbar/50">
      <td className="py-1.5 pr-3 align-top">
        <input type="date" value={state.date} onChange={(e) => onChange({ ...state, date: e.target.value })}
          className="w-full px-2 py-1 text-xs border border-rule rounded-md focus:outline-none focus:ring-1 focus:ring-ink" />
      </td>
      <td className="py-1.5 pr-3 align-top">
        <div className="space-y-1.5">
          <select value={state.categoryId} onChange={(e) => onChange({ ...state, categoryId: e.target.value })}
            className="w-full px-2 py-1 text-xs border border-rule rounded-md bg-panel focus:outline-none focus:ring-1 focus:ring-ink"
            title="Move to category">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="text" value={state.description} onChange={(e) => onChange({ ...state, description: e.target.value })} placeholder="Description"
            className="w-full px-2 py-1 text-xs border border-rule rounded-md focus:outline-none focus:ring-1 focus:ring-ink" />
        </div>
        {error && <p className="text-xs text-debit mt-0.5">{error}</p>}
      </td>
      <td className="py-1.5 pr-3 align-top">
        <input type="number" min="1" step="1" value={state.amount} onChange={(e) => onChange({ ...state, amount: e.target.value })}
          className="w-full px-2 py-1 text-xs text-right border border-rule rounded-md focus:outline-none focus:ring-1 focus:ring-ink" />
      </td>
      <td className="py-1.5 align-top">
        <div className="flex items-center gap-1">
          <button onClick={onSave} title="Save" className="w-6 h-6 flex items-center justify-center rounded text-credit hover:bg-ledgerbar transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </button>
          <button onClick={onCancel} title="Cancel" className="w-6 h-6 flex items-center justify-center rounded text-ink-soft hover:bg-rule transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </td>
    </tr>
  );
}
