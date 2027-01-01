import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { useHouseholdData } from '@/context/householdDataContext';
import { addExpense } from '@/db/expenses';
import { DuplicateCheckDialog } from '@/components/DuplicateCheckDialog';
import { CURRENCY, defaultDateForMonth, formatDotDate, formatMonthLabel, monthDateBounds, formatMKD, parseDecimal, prevMonth, nextMonth, todayISO } from '@/utils/format';
import { findLikelyDuplicate, type Candidate } from '@/utils/reconcile';
import type { Expense, ForeignAmount } from '@/db/types';
import { sumAmounts } from '@/utils/aggregate';
import { learnCategories, type CategoryGuess } from '@/utils/categoryGuess';
import { auth } from '@/db/firebase';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Segmented } from '@/components/ui/Segmented';
import { Switch } from '@/components/ui/Switch';
import { DateButton } from '@/components/ui/DateButton';
import { AccountChoice } from '@/components/ui/AccountChoice';
import { amountInputClass, memoRowClass } from '@/components/ui/field';
import { useToast } from '@/components/ui/toastContext';
import { CategoryGrid } from '@/components/entries/CategoryGrid';
import { FieldRow } from '@/components/entries/FieldRow';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { RowSelect } from '@/components/entries/RowSelect';
import { useAccounts } from '@/hooks/useAccounts';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { BASE_CURRENCY, CURRENCIES } from '@/config/currencies';
import { convert, formatForeign } from '@/utils/currency';
import { CurrencyRows } from '@/components/entries/CurrencyRows';
import { AutofillList } from '@/components/entries/AutofillList';
import { autofillFor, type Autofill } from '@/utils/autofill';
import { DEFAULT_INCOME_CATEGORY, SAVINGS_CATEGORY } from '@/config/categories';
import { t, tx } from '@/i18n/t';

interface QuickAddFormProps {
  month: string;
  /** A category picked up front, e.g. when adding from a category's panel. */
  initialCategoryId?: string;
  /** Adds income to the month's budget; absent while the month has no budget. */
  onAddIncome?: MonthBudget['addExtra'];
  /** Moves money between two accounts ('' for shared); absent while the month has no budget. */
  onAddTransfer?: MonthBudget['addTransfer'];
  /** The colour of what's being added, for the sheet around the form: the category's, or none for a transfer. */
  onAccentChange?: (color: string | undefined) => void;
  /** Told whether anything has been typed or picked, so closing can ask before throwing it away. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Called once an entry is recorded (queued, when offline), unless "Keep open" is on. */
  onRecorded?: () => void;
}

/** What is being added: spending, money in, money put aside, or money moved between accounts. */
type EntryMode = 'expense' | 'income' | 'savings' | 'transfer';

const MODES: { value: EntryMode; label: string }[] = [
  { value: 'expense', label: tx('Expense') },
  { value: 'income', label: tx('Income') },
  { value: 'savings', label: tx('Savings') },
  { value: 'transfer', label: tx('Transfer') },
];

// In English; shown with t().
const SUBMIT_LABEL: Record<EntryMode, string> = { expense: tx('Add'), income: tx('Add income'), savings: tx('Save'), transfer: tx('Move money') };
const MEMO_HINT: Record<EntryMode, string> = {
  expense: tx('Describe it, e.g. Ramstore'),
  income: tx('What is it? e.g. Bonus'),
  savings: tx('What for? e.g. Holiday fund'),
  transfer: tx('What for? e.g. Share of the rent'),
};

/** Remembers the "Keep open" switch on this device. */
const KEEP_OPEN_KEY = 'addEntry.keepOpen';

// The new-entry form, in three modes. An expense: amount, category, account,
// date and memo, with a category suggested from past entries. Income: a bonus or other money in, into an
// account. Savings: money put aside, filed under a savings category.
// Transfer: money moved from one account to another, which isn't spending.
export function QuickAddForm({ month, initialCategoryId, onAddIncome, onAddTransfer, onAccentChange, onDirtyChange, onRecorded }: QuickAddFormProps) {
  const { categories: allCategories, getCategoryById, addCategory } = useCategories();
  const { accounts, mine } = useAccounts();
  const initialCategory = initialCategoryId ? getCategoryById(initialCategoryId) : undefined;
  const [mode, setMode] = useState<EntryMode>(initialCategory?.kind === 'savings' ? 'savings' : 'expense');
  // Paid from (or into): your own account until another is picked, even if the accounts arrive after the form opens.
  const [accountChoice, setAccountId] = useState<string | null>(null);
  const accountId = accountChoice ?? mine?.id ?? '';
  // A transfer's other end: by default the first account that isn't the one it comes from.
  const [toChoice, setToChoice] = useState<string | null>(null);
  const toAccountId = toChoice ?? accounts.find((a) => a.id !== accountId)?.id ?? '';
  // Savings: the savings account it goes into; asked each time ('' until picked, NO_ACCOUNT for none).
  const [savingsAccountId, setSavingsAccountId] = useState('');
  const [incomeCategoryId, setIncomeCategoryId] = useState(DEFAULT_INCOME_CATEGORY);
  // The currency the amount is typed in, and the rate it's counted at (today's, unless typed over).
  const { rates, date: ratesDate } = useExchangeRates();
  const [currency, setCurrency] = useState(BASE_CURRENCY);
  const [typedRate, setTypedRate] = useState<string | null>(null);
  const typedRateValue = typedRate === null ? null : parseDecimal(typedRate);
  const rate = typedRateValue !== null && typedRateValue > 0 ? typedRateValue : rates[currency] ?? 1;
  const [keepOpen, setKeepOpen] = useState(() => localStorage.getItem(KEEP_OPEN_KEY) === '1');
  const [pickingCategory, setPickingCategory] = useState(!initialCategoryId);
  // Expenses pick from spending categories; savings from savings ones.
  const categories = useMemo(
    () => allCategories.filter((c) => (c.kind === 'savings') === (mode === 'savings')),
    [allCategories, mode],
  );
  const { graph } = useKnowledgeGraph();
  const { forMonth, expenses: allLoaded, limitFor, incomeCategories, incomeCategoryOf, incomeCategoryName, savingsAccounts } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const notify = useToast();
  const expenses = forMonth(month).all;
  // Neighbouring months too: a duplicate can sit a few days across a month boundary.
  const nearbyExpenses = useMemo(
    () => [prevMonth(month), month, nextMonth(month)].flatMap((m) => forMonth(m).all),
    [forMonth, month],
  );

  const uid = auth.currentUser?.uid ?? null;
  const learner = useMemo(() => learnCategories(allLoaded, graph), [allLoaded, graph]);
  const known = useCallback((id: string) => !!getCategoryById(id), [getCategoryById]);

  const [amount, setAmount] = useState('');
  const typedAmount = parseDecimal(amount) ?? NaN;
  /** The amount in denars, as it will be saved; NaN until an amount is typed. */
  const denars = currency === BASE_CURRENCY ? typedAmount : typedAmount * rate;
  const [chosenId, setChosenId] = useState(initialCategoryId ?? ''); // the category tapped
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDateForMonth(month));
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [pendingDuplicate, setPendingDuplicate] = useState<{ entry: NewEntry; match: Candidate } | null>(null);

  const dateBounds = monthDateBounds(month);

  // Autofill: past entries of this kind whose memo matches what's typed,
  // listed while the memo field is in use.
  const memoField = useRef<HTMLTextAreaElement>(null);
  const [memoActive, setMemoActive] = useState(false);
  const modeCategoryIds = useMemo(() => new Set(categories.map((c) => c.id!)), [categories]);
  const fills = useMemo(
    () => (mode === 'expense' || mode === 'savings' ? autofillFor(allLoaded, description, modeCategoryIds) : []),
    [mode, allLoaded, description, modeCategoryIds],
  );

  function applyFill(fill: Autofill) {
    setDescription(fill.description);
    setChosenId(fill.categoryId);
    setPickingCategory(false);
    if (fill.accountId && accounts.some((a) => a.id === fill.accountId)) setAccountId(fill.accountId);
    // A fixed price fills the amount, but never over one already typed.
    if (fill.amount !== undefined && amount === '') {
      setAmount(String(fill.amount));
      setCurrency(BASE_CURRENCY);
      setTypedRate(null);
    }
    memoField.current?.focus();
  }

  // A category suggested from how you file things: the memo's words, who is
  // entering, the amount, and for today's entries whether it's working hours.
  const memoShop = graph.resolve(description)?.shop;
  const suggestion = useMemo(() => learner.suggest(description, {
    who: uid,
    amount: isNaN(denars) ? undefined : denars,
    paidAt: date === todayISO() ? new Date() : null,
  }, known), [learner, description, denars, date, uid, known]);
  const pick = suggestion.pick;
  const likely = suggestion.likely.map((id) => getCategoryById(id)).filter((c): c is NonNullable<typeof c> => !!c);
  // A category you tapped wins; otherwise the suggestion, when it's sure (and
  // of this mode's kind); a lone savings category is picked for you.
  const suggested = pick && categories.some((c) => c.id === pick.categoryId) ? pick.categoryId : '';
  const onlyChoice = mode === 'savings' && categories.length === 1 ? categories[0].id! : '';
  const categoryId = mode === 'income' || mode === 'transfer' ? '' : (chosenId && getCategoryById(chosenId) && categories.some((c) => c.id === chosenId) ? chosenId : '') || suggested || onlyChoice;
  const isSuggested = !chosenId && !!suggested;

  // Warn if the entered amount would push the chosen category over its monthly limit.
  const selectedCat = categoryId ? getCategoryById(categoryId) : undefined;
  const selectedLimit = categoryId ? limitFor(categoryId, month) : undefined;
  const limitWarning = (() => {
    if (!selectedCat || !selectedLimit) return null;
    if (isNaN(denars) || denars <= 0) return null;
    const spentInCat = sumAmounts(expenses.filter((e) => e.categoryId === categoryId));
    const projected = spentInCat + Math.round(denars);
    if (projected <= selectedLimit) return null;
    return t('This puts {category} at {amount}, over its {limit} limit.', { category: selectedCat.name, amount: formatMKD(projected), limit: formatMKD(selectedLimit) });
  })();

  // Anything changed from how the form opened (a category picked up front doesn't count).
  const isDirty = amount !== '' || chosenId !== (initialCategoryId ?? '') || description !== '' || date !== defaultDateForMonth(month) || !!note || !!error;
  useEffect(() => { onDirtyChange?.(isDirty); }, [isDirty, onDirtyChange]);

  // Back to how the form opened, keeping a category picked up front.
  function clearForm() {
    setAmount('');
    setChosenId(initialCategoryId ?? '');
    setPickingCategory(!initialCategoryId);
    setDescription('');
    setDate(defaultDateForMonth(month));
    setSavingsAccountId('');
    setError('');
    setNote('');
  }

  function finish() {
    if (keepOpen) return;
    onRecorded?.();
  }

  async function recordIncome({ amount: value, original }: Converted) {
    if (!onAddIncome) return;
    const categoryId = incomeCategoryOf(incomeCategoryId);
    const details = { amount: value, original, note: description.trim(), accountId: accountId || undefined, categoryId, date };
    clearForm();
    finish();
    try {
      await onAddIncome(details);
      notify(t('Added {amount} to {month}’s income', { amount: shown(value, original), month: formatMonthLabel(month) }));
    } catch (err) {
      console.error('Failed to add income', err);
      notify(t('Couldn’t add {amount}. Please try again.', { amount: shown(value, original) }), 'danger');
    }
  }

  async function recordTransfer({ amount: value, original }: Converted) {
    if (!onAddTransfer) return;
    const details = { amount: value, original, fromAccountId: accountId, toAccountId, date, note: description.trim() };
    const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? t('Shared');
    clearForm();
    finish();
    try {
      await onAddTransfer(details);
      notify(t('Moved {amount} from {from} to {to}', { amount: shown(value, original), from: name(details.fromAccountId), to: name(details.toAccountId) }));
    } catch (err) {
      console.error('Failed to add the transfer', err);
      notify(t('Couldn’t move {amount}. Please try again.', { amount: shown(value, original) }), 'danger');
    }
  }

  async function createSavingsCategory() {
    try {
      setChosenId(await addCategory(SAVINGS_CATEGORY, 'savings'));
    } catch (err) {
      console.error('Failed to add the savings category', err);
      setError(t('Couldn’t add the savings category.'));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || isNaN(typedAmount) || typedAmount <= 0) { setError(t('Enter a positive amount.')); return; }
    const converted = convert(typedAmount, currency, rate);
    if (converted.amount <= 0) { setError(t('That’s less than 1 {currency}.', { currency: CURRENCY })); return; }
    if (mode === 'income') { recordIncome(converted); return; }
    if (mode === 'transfer') {
      if (accountId === toAccountId) { setError(t('Pick two different accounts.')); return; }
      recordTransfer(converted);
      return;
    }
    if (!categoryId) { setError(mode === 'savings' ? t('Pick where the savings go.') : t('Select a category.')); return; }
    const putInto = mode === 'savings' && savingsAccounts.length > 0 ? savingsAccountId : NO_ACCOUNT;
    if (!putInto) { setError(t('Choose which savings account it goes into.')); return; }
    const entry: NewEntry = {
      ...converted, categoryId, description: description.trim(), date,
      ...(accountId ? { accountId } : {}),
      ...(putInto !== NO_ACCOUNT ? { savingsAccountId: putInto } : {}),
    };

    // Already on the list from an imported bank statement? Ask before adding it twice.
    const match = findLikelyDuplicate(entry, nearbyExpenses, graph);
    if (match) { setPendingDuplicate({ entry, match }); return; }
    record(entry);
  }

  function skipDuplicate() {
    if (!pendingDuplicate) return;
    const { match } = pendingDuplicate;
    setPendingDuplicate(null);
    clearForm();
    setNote(t("Not added: it's already recorded from the bank statement ({amount} on {date}).", { amount: formatMKD(match.expense.amount), date: formatDotDate(match.expense.date) }));
  }

  async function record(entry: NewEntry) {
    setPendingDuplicate(null);
    // A typed memo naming a known shop links the expense to it (new shops are
    // only learned from bank imports, not from free-form memos).
    const shopId: string | undefined = graph.resolve(entry.description)?.shop.id;

    // Optimistic: with offline persistence the write is durably queued in
    // IndexedDB immediately (the promise only resolves once the server acks,
    // which never happens while offline). So we confirm as soon as it's queued
    // and only surface an error if the write is actually rejected.
    clearForm();
    notify(t('Recorded {amount} in {category}', { amount: shown(entry.amount, entry.original), category: getCategoryById(entry.categoryId)?.name ?? t('a category') }));
    finish();

    try {
      await addExpense(shopId ? { ...entry, shopId } : entry);
    } catch (err) {
      console.error('Failed to record expense', err);
      notify(t('Couldn’t save {amount}. Please add it again.', { amount: formatMKD(entry.amount) }), 'danger');
    }
  }

  // Category chips: the categories the memo points to, then the ones you use
  // most (or the household, until you have a few entries of your own), the
  // rest behind "More".
  const usage = useMemo(() => {
    const mine = uid ? allLoaded.filter((e) => e.createdBy === uid) : [];
    const counts = new Map<string, number>();
    for (const e of mine.length >= 10 ? mine : allLoaded) counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);
    return counts;
  }, [allLoaded, uid]);
  const byUse = [...categories].sort((a, b) => (usage.get(b.id!) ?? 0) - (usage.get(a.id!) ?? 0) || a.name.localeCompare(b.name));
  const ordered = [...new Set([...likely.filter((c) => categories.includes(c)).slice(0, 2), ...byUse])];

  const hasCategory = mode === 'expense' || mode === 'savings';
  const accentName = mode === 'income' ? incomeCategoryName(incomeCategoryId) : hasCategory ? selectedCat?.name : undefined;
  const accent = accentName ? categoryStyle(accentName).color : undefined;
  useEffect(() => { onAccentChange?.(accent); }, [accent, onAccentChange]);
  const accountOptions = [...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: '', label: t('Shared') }];

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4 px-5 pb-6 sm:px-6">
        <Segmented
          options={MODES} value={mode} label={t('What are you adding')}
          onChange={(m) => { setMode(m); setChosenId(''); setPickingCategory(true); setError(''); }}
        />

        <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
          <div className="flex items-center gap-2 py-4">
            <label htmlFor="entry-amount" className="sr-only">{t('Amount in {currency}', { currency })}</label>
            <input
              id="entry-amount" type="text" inputMode="decimal" autoComplete="off"
              value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0"
              autoFocus className={`${amountInputClass} min-w-0 flex-1 text-entry`}
            />
            <RowSelect
              label={t('Currency')} value={currency} options={CURRENCIES.map((c) => ({ value: c.code, label: c.code }))}
              onChange={(code) => { setCurrency(code); setTypedRate(null); }}
            />
          </div>
          {currency !== BASE_CURRENCY && (
            <CurrencyRows currency={currency} denars={denars} rate={rate} typedRate={typedRate} onRateChange={setTypedRate} ratesDate={ratesDate} />
          )}

          <div
            onFocus={() => setMemoActive(true)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMemoActive(false); }}
          >
            <label htmlFor="entry-memo" className="sr-only">{mode === 'income' ? t('What is it?') : mode === 'transfer' ? t('What for?') : t('What was it?')}</label>
            <textarea
              id="entry-memo" ref={memoField} value={description} rows={1} maxLength={200}
              onChange={(e) => { setDescription(e.target.value); setMemoActive(true); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && memoActive && fills.length > 0) {
                  e.preventDefault();
                  e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('ul button')?.focus();
                }
                if (e.key === 'Escape' && memoActive && fills.length > 0) { e.preventDefault(); setMemoActive(false); }
              }}
              placeholder={t(MEMO_HINT[mode])}
              aria-autocomplete="list"
              className={memoRowClass}
            />
            {memoActive && fills.length > 0 && (
              <AutofillList
                fills={fills} categoryName={(id) => getCategoryById(id)?.name ?? ''}
                onPick={(fill) => { applyFill(fill); setMemoActive(false); }}
                onLeave={() => memoField.current?.focus()}
              />
            )}
            {mode === 'expense' && (
              <div className="pb-3">
                <SuggestionHint
                  pick={pick} isSuggested={isSuggested} chosenId={chosenId} likely={likely} memo={description.trim()}
                  shopWithoutCategory={memoShop && !graph.resolve(description)?.categoryId ? memoShop.label : undefined}
                  categoryName={(id) => getCategoryById(id)?.name ?? ''}
                  onUse={(id) => setChosenId(id)}
                />
              </div>
            )}
          </div>

          {hasCategory && (
            <FieldRow label={t('Category')}>
              {categories.length === 0 && mode === 'savings' ? (
                <Button variant="link" icon="plus" onClick={createSavingsCategory}>{t('Add a “{name}” category', { name: t(SAVINGS_CATEGORY) })}</Button>
              ) : (
                <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 text-fg">
                  {selectedCat ? <><CategoryIcon name={selectedCat.name} size="sm" /><span className="truncate">{selectedCat.name}</span></> : <span className="text-fg-muted">{t('Select category')}</span>}
                  <Icon name="chevronDown" className={`size-4 shrink-0 text-fg-muted transition-transform ${pickingCategory ? 'rotate-180' : ''}`} />
                </button>
              )}
            </FieldRow>
          )}
          {hasCategory && pickingCategory && categories.length > 0 && (
            <div className="py-4">
              <CategoryGrid categories={ordered} selectedId={categoryId} onSelect={(id) => { setChosenId(id); setPickingCategory(false); }} />
            </div>
          )}
          {mode === 'income' && (
            <FieldRow label={t('Category')}>
              <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 text-fg">
                <CategoryIcon name={incomeCategoryName(incomeCategoryId)} size="sm" />
                <span className="truncate">{incomeCategoryName(incomeCategoryId)}</span>
                <Icon name="chevronDown" className={`size-4 shrink-0 text-fg-muted transition-transform ${pickingCategory ? 'rotate-180' : ''}`} />
              </button>
            </FieldRow>
          )}
          {mode === 'income' && pickingCategory && (
            <div className="py-4">
              <CategoryGrid categories={incomeCategories} selectedId={incomeCategoryOf(incomeCategoryId)} onSelect={(id) => { setIncomeCategoryId(id); setPickingCategory(false); }} />
            </div>
          )}

          {accounts.length > 0 && mode !== 'transfer' && mode !== 'savings' && (
            <FieldRow label={mode === 'income' ? t('Into') : t('From')}>
              <AccountChoice accounts={accounts} value={accountId} onChange={setAccountId} allowShared />
            </FieldRow>
          )}
          {mode === 'savings' && accounts.length > 0 && (
            <FieldRow label={t('From account')}>
              <RowSelect label={t('From account')} value={accountId} options={accountOptions} onChange={setAccountId} />
            </FieldRow>
          )}
          {mode === 'savings' && savingsAccounts.length > 0 && (
            <FieldRow label={t('Into account')}>
              <RowSelect
                label={t('Savings account')} value={savingsAccountId} onChange={(id) => { setSavingsAccountId(id); setError(''); }}
                options={[
                  ...(savingsAccountId ? [] : [{ value: '', label: t('Choose an account') }]),
                  ...savingsAccounts.map((a) => ({ value: a.id!, label: a.name })),
                  { value: NO_ACCOUNT, label: t('Not in a savings account') },
                ]}
              />
            </FieldRow>
          )}
          {mode === 'transfer' && accounts.length > 0 && (
            <div className="divide-y divide-line">
              <FieldRow label={t('From account')}>
                <RowSelect label={t('From account')} value={accountId} options={accountOptions} onChange={setAccountId} />
              </FieldRow>
              <FieldRow label={t('To account')}>
                {/* The swap sits in the row, not over the line between them, so long account names never run under it. */}
                <span className="flex min-w-0 items-center gap-2">
                  <button
                    type="button" aria-label={t('Swap the accounts')} title={t('Swap')}
                    onClick={() => { setAccountId(toAccountId); setToChoice(accountId); }}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted transition-colors hover:text-fg"
                  >
                    <Icon name="swap" className="size-4" />
                  </button>
                  <RowSelect label={t('To account')} value={toAccountId} options={accountOptions} onChange={setToChoice} />
                </span>
              </FieldRow>
            </div>
          )}
          {mode === 'transfer' && (accounts.length === 0 || !onAddTransfer) && (
            <p className="py-3.5 text-sm text-fg-muted">
              {accounts.length === 0
                ? t('Add an account for each of you in Accounts first, then move money between them.')
                : t('Set up {month}’s budget first, then move money between accounts.', { month: formatMonthLabel(month) })}
            </p>
          )}

          <FieldRow label={t('Date')}>
            <DateButton id="entry-date" value={date} min={dateBounds.min} max={dateBounds.max} onChange={setDate} />
          </FieldRow>
          {mode === 'income' && (
            <p className="py-3.5 text-sm text-fg-muted">
              {onAddIncome
                ? t('Added to {month}’s income, raising what there is to spend.', { month: formatMonthLabel(month) })
                : t('Set up {month}’s budget first, then add income to it.', { month: formatMonthLabel(month) })}
            </p>
          )}
        </div>


        {limitWarning && mode === 'expense' && <p className="money text-sm text-danger">{limitWarning}</p>}
        {note && <p className="money text-sm text-accent">{note}</p>}
        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex items-center gap-3 pt-1">
          <Switch checked={keepOpen} onChange={(v) => { setKeepOpen(v); localStorage.setItem(KEEP_OPEN_KEY, v ? '1' : '0'); }} label={t('Keep open')} />
          {isDirty && <Button variant="ghost" onClick={clearForm} className="ml-auto">{t('Clear')}</Button>}
          <Button
            type="submit" size="lg" className={isDirty ? 'flex-1' : 'ml-auto flex-1'}
            disabled={(mode === 'income' && !onAddIncome) || (mode === 'transfer' && (!onAddTransfer || accounts.length === 0))}
          >
            {t(SUBMIT_LABEL[mode])}
          </Button>
        </div>
      </form>

      {pendingDuplicate && (
        <DuplicateCheckDialog
          question={t('Is this already recorded from the bank statement?')}
          reasons={pendingDuplicate.match.reasons}
          left={{ label: t("You're adding"), ...pendingDuplicate.entry }}
          right={{
            label: t('Imported from bank'),
            date: pendingDuplicate.match.expense.date,
            amount: pendingDuplicate.match.expense.amount,
            description: pendingDuplicate.match.expense.description,
            note: pendingDuplicate.match.expense.createdByName ? t('Imported by {name}', { name: pendingDuplicate.match.expense.createdByName }) : undefined,
          }}
          actions={[
            { label: t('Add anyway'), onClick: () => record(pendingDuplicate.entry) },
            { label: t("Same, don't add"), onClick: skipDuplicate, primary: true },
          ]}
          onDismiss={() => setPendingDuplicate(null)}
        />
      )}
    </>
  );
}

// A labelled row in the form's card: the label left, the control right.
type NewEntry = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'> & Pick<Partial<Expense>, 'accountId' | 'original' | 'savingsAccountId'>;

/** The savings account choice for "none of them". */
const NO_ACCOUNT = '-';

/** An amount ready to save: in denars, with what was typed when it was another currency. */
type Converted = { amount: number; original?: ForeignAmount };

/** "1.568 ден (25,50 €)", or just the denars. */
const shown = (amount: number, original?: ForeignAmount) => (original ? `${formatMKD(amount)} (${formatForeign(original)})` : formatMKD(amount));

// The line under the memo saying why a category was picked, or that this
// place has gone under more than one and you should choose.
function SuggestionHint({ pick, isSuggested, chosenId, likely, memo, shopWithoutCategory, categoryName, onUse }: {
  pick: CategoryGuess | null;
  isSuggested: boolean;
  chosenId: string;
  likely: { id?: string; name: string }[];
  memo: string;
  shopWithoutCategory?: string;
  categoryName: (id: string) => string;
  onUse: (id: string) => void;
}) {
  if (pick && isSuggested) {
    const why = pick.basis === 'shop'
      ? t('as filed for {shop}', { shop: pick.words[0] })
      : pick.reasons.length ? pick.reasons.join(', ') : t('as you usually file “{memo}”', { memo: pick.words[0] });
    return <p className="mt-2 text-xs text-fg-muted"><span className="text-accent">✓</span> {categoryName(pick.categoryId)}: {why}</p>;
  }
  if (pick && chosenId && chosenId !== pick.categoryId) {
    return (
      <p className="mt-1.5 text-xs text-fg-muted">
        {t('Usually {category} here.', { category: categoryName(pick.categoryId) })}{' '}
        <button type="button" onClick={() => onUse(pick.categoryId)} className="font-medium text-accent underline">{t('Use {category}', { category: categoryName(pick.categoryId) })}</button>
      </p>
    );
  }
  if (!pick && !chosenId && likely.length >= 2 && memo) {
    return <p className="mt-1.5 text-xs text-fg-muted">{t('“{memo}” has gone under {first} and {second}. Pick one.', { memo, first: likely[0].name, second: likely[1].name })}</p>;
  }
  if (shopWithoutCategory) return <p className="mt-1.5 text-xs text-fg-muted">{t('{shop} has no category yet in Shops & rules.', { shop: shopWithoutCategory })}</p>;
  return null;
}
