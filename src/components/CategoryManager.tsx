import { useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { ConfirmDialog } from './ConfirmDialog';
import { LimitEditor } from './budgets/LimitEditor';
import { useCategories } from '@/hooks/useCategories';
import { useHouseholdData } from '@/context/householdDataContext';
import { limitSetting } from '@/utils/budget';
import { formatMKD } from '@/utils/format';
import type { Category } from '@/db/types';
import { FALLBACK_CATEGORY } from '@/config/categories';
import { Button, IconButton } from './ui/Button';
import { CategoryIcon } from './ui/CategoryIcon';
import { Switch } from './ui/Switch';
import { inputClass } from './ui/field';

const MAX_NAME = 50;

// Add, rename and delete categories, and set each one's monthly limit.
export function CategoryManager({ month }: { month: string }) {
  const { categories, addCategory, renameCategory, setCategoryKind, deleteCategory } = useCategories();
  const { limitFor, spendableIn } = useHouseholdData();
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState('');
  const [editSavings, setEditSavings] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [limitTarget, setLimitTarget] = useState<Category | null>(null);

  const taken = (name: string, exceptId?: string) =>
    categories.some((c) => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) { setAddError('Enter a name.'); return; }
    if (taken(trimmed)) { setAddError('Category already exists.'); return; }
    await addCategory(trimmed);
    setNewName('');
    setAddError('');
  }

  function startRename(cat: Category) {
    setEditingId(cat.id!);
    setEditName(cat.name);
    setEditSavings(cat.kind === 'savings');
    setEditError('');
  }

  async function saveRename(cat: Category) {
    const trimmed = editName.trim();
    if (!trimmed) { setEditError('Name cannot be empty.'); return; }
    if (taken(trimmed, cat.id)) { setEditError('Name already taken.'); return; }
    if (trimmed !== cat.name) await renameCategory(cat.id!, trimmed);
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

  const isFallback = (c: Category) => c.name === FALLBACK_CATEGORY;

  return (
    <>
      <ToolPage title="Categories" width="max-w-xl">
        <div className="space-y-5 px-5 pb-6 sm:px-6">
          <form onSubmit={handleAdd}>
            <div className="flex gap-2">
              <input
                type="text" value={newName} onChange={(e) => setNewName(e.target.value)}
                placeholder="New category name…" maxLength={MAX_NAME} aria-label="New category name" className={inputClass}
              />
              <Button type="submit" icon="plus">Add</Button>
            </div>
            {addError && <p className="mt-2 text-xs text-danger">{addError}</p>}
          </form>

          <ul className="-mx-2">
            {categories.map((cat) => (
              <li key={cat.id} className="rounded-control px-2 py-2 hover:bg-raised/60">
                {editingId === cat.id ? (
                  <div className="space-y-2">
                    <input
                      type="text" value={editName} onChange={(e) => setEditName(e.target.value)}
                      autoFocus maxLength={MAX_NAME} aria-label="Category name" className={inputClass}
                      onKeyDown={(e) => { if (e.key === 'Enter') saveRename(cat); if (e.key === 'Escape') setEditingId(null); }}
                    />
                    <Switch checked={editSavings} onChange={setEditSavings} label="Counts as savings: money put aside, not spent" />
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
                        {cat.kind === 'savings' && <span className="ml-1.5 rounded-full bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-success">savings</span>}
                        {cat.isDefault && <span className="ml-1.5 text-xs font-normal text-fg-muted">default</span>}
                      </p>
                      <button type="button" onClick={() => setLimitTarget(cat)} className="money text-xs text-fg-muted hover:text-accent">
                        {limitLabel(cat) ?? 'Set a monthly limit'}
                      </button>
                    </div>
                    <IconButton icon="pencil" label={`Edit ${cat.name}`} onClick={() => startRename(cat)} className="size-8" />
                    <IconButton
                      icon="trash" label={isFallback(cat) ? `"${FALLBACK_CATEGORY}" can’t be deleted` : `Delete ${cat.name}`}
                      disabled={isFallback(cat)} onClick={() => setDeleteTarget(cat)}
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
          message={`Delete "${deleteTarget.name}"? Any expenses in this category will be moved to "${FALLBACK_CATEGORY}".`}
          confirmLabel="Delete"
          onConfirm={async () => { await deleteCategory(deleteTarget.id!); setDeleteTarget(null); }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
