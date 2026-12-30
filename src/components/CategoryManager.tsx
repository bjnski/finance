import { useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { ConfirmDialog } from './ConfirmDialog';
import { LimitEditor } from './budgets/LimitEditor';
import { useCategories } from '@/hooks/useCategories';
import { useHouseholdData } from '@/context/householdDataContext';
import { limitSetting } from '@/utils/budget';
import { formatMKD } from '@/utils/format';
import type { Category, CategoryKind } from '@/db/types';
import { FALLBACK_CATEGORY, LOCKED_INCOME_CATEGORIES } from '@/config/categories';
import { Segmented } from './ui/Segmented';
import { LookPicker } from './categories/LookPicker';
import { lookOf, type Look } from '@/theme/categoryStyle';
import { Button, IconButton } from './ui/Button';
import { CategoryIcon } from './ui/CategoryIcon';
import { Switch } from './ui/Switch';
import { inputClass } from './ui/field';

const MAX_NAME = 50;

const TABS: { value: CategoryKind; label: string }[] = [
  { value: 'spending', label: 'Expenses' },
  { value: 'income', label: 'Income' },
  { value: 'savings', label: 'Savings' },
];

/** What each tab is for, and the placeholder of its "new" field. */
const ABOUT: Record<CategoryKind, { hint: string; placeholder: string }> = {
  spending: { hint: 'What money is spent on. Each can have a monthly limit.', placeholder: 'New expense category…' },
  income: { hint: 'Where money comes from: pay counts as Salary, and anything else you add picks one of these.', placeholder: 'New income category…' },
  savings: { hint: 'Money put aside: counted as saved, not spent.', placeholder: 'New savings category…' },
};

const kindOfCategory = (c: Category): CategoryKind => c.kind ?? 'spending';

// Add, rename and delete categories (expenses, income and savings, each on its
// own tab), and set each expense or savings category's monthly limit.
export function CategoryManager({ month }: { month: string }) {
  const { categories, incomeCategories, addCategory, renameCategory, setCategoryLook, setCategoryKind, deleteCategory } = useCategories();
  const { limitFor, spendableIn } = useHouseholdData();
  const [tab, setTab] = useState<CategoryKind>('spending');
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState('');
  const [editSavings, setEditSavings] = useState(false);
  const [editLook, setEditLook] = useState<Look>({});
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [limitTarget, setLimitTarget] = useState<Category | null>(null);

  const shown = tab === 'income' ? incomeCategories : categories.filter((c) => kindOfCategory(c) === tab);
  // Names only need to differ within expenses and savings, or within income.
  const sameSide = tab === 'income' ? incomeCategories : categories;
  const taken = (name: string, exceptId?: string) =>
    sameSide.some((c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());

  function switchTab(next: CategoryKind) {
    setTab(next);
    setEditingId(null);
    setAddError('');
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) { setAddError('Enter a name.'); return; }
    if (taken(trimmed)) { setAddError('Category already exists.'); return; }
    await addCategory(trimmed, tab);
    setNewName('');
    setAddError('');
  }

  function startRename(cat: Category) {
    setEditingId(cat.id!);
    setEditName(cat.name);
    setEditSavings(cat.kind === 'savings');
    setEditLook(lookOf(cat));
    setEditError('');
  }

  async function saveRename(cat: Category) {
    const trimmed = editName.trim();
    if (!trimmed) { setEditError('Name cannot be empty.'); return; }
    if (taken(trimmed, cat.id)) { setEditError('Name already taken.'); return; }
    if (trimmed !== cat.name) await renameCategory(cat.id!, trimmed);
    const before = lookOf(cat);
    if (editLook.icon !== before.icon || editLook.colorSlot !== before.colorSlot) await setCategoryLook(cat.id!, editLook);
    if (editSavings !== (cat.kind === 'savings')) await setCategoryKind(cat.id!, editSavings ? 'savings' : 'spending');
    setEditingId(null);
    setEditError('');
  }

  function limitLabel(cat: Category): string | null {
    const setting = limitSetting(cat);
    if (!setting) return null;
    const amount = limitFor(cat.id!, month);
    if (setting.kind === 'amount') return `Limit ${formatMKD(setting.amount)}`;
    return `Limit ${setting.percent}% of the budget${amount ? `, ${formatMKD(amount)} this month` : ''}`;
  }

  /** Why a category can't be deleted, if it can't: what other entries fall back to, or pay. */
  const locked = (c: Category): string | null => {
    if (tab === 'income') {
      if (!LOCKED_INCOME_CATEGORIES.includes(c.id!)) return null;
      return c.id === LOCKED_INCOME_CATEGORIES[0] ? 'Monthly pay counts as this' : 'Income from deleted categories counts as this';
    }
    return c.name === FALLBACK_CATEGORY ? `"${FALLBACK_CATEGORY}" can’t be deleted` : null;
  };
  const fallbackIncome = incomeCategories.find((c) => c.id === LOCKED_INCOME_CATEGORIES[1])?.name ?? 'Other';

  return (
    <>
      <ToolPage title="Categories" width="max-w-xl">
        <div className="space-y-5 px-5 pb-6 sm:px-6">
          <div>
            <Segmented options={TABS} value={tab} onChange={switchTab} label="Kind of category" />
            <p className="mt-2 text-xs text-fg-muted">{ABOUT[tab].hint}</p>
          </div>

          <form onSubmit={handleAdd}>
            <div className="flex gap-2">
              <input
                type="text" value={newName} onChange={(e) => setNewName(e.target.value)}
                placeholder={ABOUT[tab].placeholder} maxLength={MAX_NAME} aria-label={ABOUT[tab].placeholder.replace('…', '')} className={inputClass}
              />
              <Button type="submit" icon="plus">Add</Button>
            </div>
            {addError && <p className="mt-2 text-xs text-danger">{addError}</p>}
          </form>

          <ul className="-mx-2">
            {shown.length === 0 && <li className="px-2 py-3 text-sm text-fg-muted">None yet.</li>}
            {shown.map((cat) => (
              <li key={cat.id} className="rounded-control px-2 py-2 hover:bg-raised/60">
                {editingId === cat.id ? (
                  <div className="space-y-2">
                    <input
                      type="text" value={editName} onChange={(e) => setEditName(e.target.value)}
                      autoFocus maxLength={MAX_NAME} aria-label="Category name" className={inputClass}
                      onKeyDown={(e) => { if (e.key === 'Enter') saveRename(cat); if (e.key === 'Escape') setEditingId(null); }}
                    />
                    <LookPicker name={editName} look={editLook} onChange={setEditLook} />
                    {tab !== 'income' && (
                      <Switch checked={editSavings} onChange={setEditSavings} label="Counts as savings: money put aside, not spent" />
                    )}
                    {editError && <p className="text-xs text-danger">{editError}</p>}
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => saveRename(cat)}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setEditError(''); }}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <CategoryIcon name={cat.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">
                        {cat.name}
                        {cat.isDefault && <span className="ml-1.5 text-xs font-normal text-fg-muted">default</span>}
                      </p>
                      {tab !== 'income' && (
                        <button type="button" onClick={() => setLimitTarget(cat)} className="money text-xs text-fg-muted hover:text-accent">
                          {limitLabel(cat) ?? 'Set a monthly limit'}
                        </button>
                      )}
                    </div>
                    <IconButton icon="pencil" label={`Edit ${cat.name}`} onClick={() => startRename(cat)} className="size-8" />
                    <IconButton
                      icon="trash" label={locked(cat) ?? `Delete ${cat.name}`}
                      disabled={locked(cat) !== null} onClick={() => setDeleteTarget(cat)}
                      className="size-8 hover:text-danger disabled:opacity-30 disabled:hover:bg-transparent"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </ToolPage>

      {limitTarget && (
        <LimitEditor category={limitTarget} month={month} spendable={spendableIn(month)} onClose={() => setLimitTarget(null)} />
      )}

      {deleteTarget && (
        <ConfirmDialog
          message={tab === 'income'
            ? `Delete "${deleteTarget.name}"? Income filed under it will count as "${fallbackIncome}".`
            : `Delete "${deleteTarget.name}"? Any entries in this category will be moved to "${FALLBACK_CATEGORY}".`}
          confirmLabel="Delete"
          onConfirm={async () => { await deleteCategory(deleteTarget.id!); setDeleteTarget(null); }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
