import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { useHouseholdData } from '@/context/householdDataContext';
import { addExpense } from '@/db/expenses';
import { DuplicateCheckDialog } from '@/components/DuplicateCheckDialog';
import { CURRENCY, defaultDateForMonth, formatDotDate, formatMonthLabel, monthDateBounds, formatMKD, prevMonth, nextMonth, todayISO } from '@/utils/format';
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
import { BASE_CURRENCY, CURRENCIES, currencyOf } from '@/config/currencies';
import { convert, formatForeign } from '@/utils/currency';
import { CurrencyRows } from '@/components/entries/CurrencyRows';
import { DEFAULT_INCOME_CATEGORY, SAVINGS_CATEGORY } from '@/config/categories';
import { receiptScanEnabled, scanReceipt, warmReceiptModel, checkReceiptServer, type ReceiptServerStatus } from '@/utils/receiptScan';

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
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'savings', label: 'Savings' },
  { value: 'transfer', label: 'Transfer' },
];

const SUBMIT_LABEL: Record<EntryMode, string> = { expense: 'Add', income: 'Add income', savings: 'Save', transfer: 'Move money' };
const MEMO_HINT: Record<EntryMode, string> = {
  expense: 'Describe it, e.g. Ramstore',
  income: 'What is it? e.g. Bonus',
  savings: 'What for? e.g. Holiday fund',
  transfer: 'What for? e.g. Share of the rent',
};

/** Remembers the "Keep open" switch on this device. */
const KEEP_OPEN_KEY = 'addEntry.keepOpen';

// The new-entry form, in three modes. An expense: amount, category, account,
// date and memo, with a category suggested from past entries and an optional
// receipt photo to fill it in. Income: a bonus or other money in, into an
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
  const [incomeCategoryId, setIncomeCategoryId] = useState(DEFAULT_INCOME_CATEGORY);
  // The currency the amount is typed in, and the rate it's counted at (today's, unless typed over).
  const { rates, date: ratesDate } = useExchangeRates();
  const [currency, setCurrency] = useState(BASE_CURRENCY);
  const [typedRate, setTypedRate] = useState<string | null>(null);
  const rate = typedRate !== null && parseFloat(typedRate) > 0 ? parseFloat(typedRate) : rates[currency] ?? 1;
  const [keepOpen, setKeepOpen] = useState(() => localStorage.getItem(KEEP_OPEN_KEY) === '1');
  const [pickingCategory, setPickingCategory] = useState(!initialCategoryId);
  // Expenses pick from spending categories; savings from savings ones.
  const categories = useMemo(
    () => allCategories.filter((c) => (c.kind === 'savings') === (mode === 'savings')),
    [allCategories, mode],
  );
  const { graph, rememberMerchant } = useKnowledgeGraph();
  const { forMonth, expenses: allLoaded, limitFor, incomeCategories, incomeCategoryOf, incomeCategoryName } = useHouseholdData();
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
  const typedAmount = parseFloat(amount);
  /** The amount in denars, as it will be saved; NaN until an amount is typed. */
  const denars = currency === BASE_CURRENCY ? typedAmount : typedAmount * rate;
  const [chosenId, setChosenId] = useState(initialCategoryId ?? ''); // the category tapped, or set from a receipt
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDateForMonth(month));
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [scannedMerchant, setScannedMerchant] = useState<string | null>(null);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [serverStatus, setServerStatus] = useState<ReceiptServerStatus>('checking');
  const [pendingDuplicate, setPendingDuplicate] = useState<{ entry: NewEntry; match: Candidate } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const dateBounds = monthDateBounds(month);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  async function refreshServerStatus() {
    if (!receiptScanEnabled || !navigator.onLine) return;
    setServerStatus('checking');
    setServerStatus(await checkReceiptServer());
  }

  // Check the home PC on load, and again whenever the app comes back into view.
  useEffect(() => {
    refreshServerStatus();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshServerStatus(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refreshServerStatus);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refreshServerStatus);
    };
  }, []);

  function pickPicture() {
    if (serverStatus !== 'ready') { refreshServerStatus(); return; }
    warmReceiptModel();
    fileInput.current?.click();
  }

  // Fills the form from a receipt photo. Nothing is saved until the user taps Record.
  async function handlePicture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setScanNote('');
    setScannedMerchant(null);
    setScanning(true);
    try {
      const result = await scanReceipt(file, categories);
      if (!result.amount) {
        setError('Could not find a total on that picture. Enter it by hand.');
        return;
      }
      setAmount(String(result.amount));
      setCurrency(BASE_CURRENCY);
      setScannedMerchant(result.merchant);

      // How the household files this shop wins over the model's guess.
      const filed = result.merchant && learner.suggest(result.merchant, { who: uid, amount: result.amount, paidAt: result.date === todayISO() ? new Date() : null }, known).pick;
      const rememberedCat = filed ? getCategoryById(filed.categoryId) : undefined;
      const scannedCategoryId = rememberedCat?.id ?? result.categoryId;
      if (scannedCategoryId) setChosenId(scannedCategoryId);
      const memo = [result.merchant, result.summary].filter(Boolean).join(': ');
      if (memo) setDescription(memo.slice(0, 200));

      const notes = ['Filled from receipt — check and record.'];
      if (result.original) {
        const { amount: orig, currency, rate } = result.original;
        notes.push(`Converted from ${orig.toLocaleString('de-DE')} ${currency} at ${rate.toLocaleString('de-DE')} ${CURRENCY}.`);
      }
      if (result.date && result.date >= dateBounds.min && result.date <= dateBounds.max) {
        setDate(result.date);
      } else if (result.date) {
        notes.push(`Receipt is dated ${result.date}, outside this month, so the date was left as is.`);
      }
      if (rememberedCat) notes.push(`${rememberedCat.name}, as you usually file ${result.merchant}.`);
      if (!scannedCategoryId) notes.push('Pick a category.');
      setScanNote(notes.join(' '));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the receipt.');
      refreshServerStatus();
    } finally {
      setScanning(false);
    }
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
    return `This puts ${selectedCat.name} at ${formatMKD(projected)}, over its ${formatMKD(selectedLimit)} limit.`;
  })();

  const receiptLabel = scanning ? 'Reading the receipt…'
    : serverStatus === 'ready' ? 'Add from a receipt photo'
    : serverStatus === 'checking' ? 'Checking the home PC…'
    : serverStatus === 'not-ready' ? 'Receipt reader is starting. Tap to retry'
    : 'Home PC is offline. Tap to retry';

  // Anything changed from how the form opened (a category picked up front doesn't count).
  const isDirty = amount !== '' || chosenId !== (initialCategoryId ?? '') || description !== '' || date !== defaultDateForMonth(month) || !!scanNote || !!error;
  useEffect(() => { onDirtyChange?.(isDirty); }, [isDirty, onDirtyChange]);

  // Back to how the form opened, keeping a category picked up front.
  function clearForm() {
    setAmount('');
    setChosenId(initialCategoryId ?? '');
    setPickingCategory(!initialCategoryId);
    setDescription('');
    setDate(defaultDateForMonth(month));
    setError('');
    setScanNote('');
    setScannedMerchant(null);
  }

  function finish() {
    if (keepOpen) return;
    onRecorded?.();
  }

  async function recordIncome({ amount: value, original }: Converted) {
    if (!onAddIncome) return;
    const categoryId = incomeCategoryOf(incomeCategoryId);
    const details = { amount: value, original, note: description.trim() || incomeCategoryName(categoryId), accountId: accountId || undefined, categoryId, date };
    clearForm();
    finish();
    try {
      await onAddIncome(details);
      notify(`Added ${shown(value, original)} to ${formatMonthLabel(month)}’s income`);
    } catch (err) {
      console.error('Failed to add income', err);
      notify(`Could not add ${shown(value, original)}. Please try again.`, 'danger');
    }
  }

  async function recordTransfer({ amount: value, original }: Converted) {
    if (!onAddTransfer) return;
    const details = { amount: value, original, fromAccountId: accountId, toAccountId, date, note: description.trim() };
    const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Shared';
    clearForm();
    finish();
    try {
      await onAddTransfer(details);
      notify(`Moved ${shown(value, original)} from ${name(details.fromAccountId)} to ${name(details.toAccountId)}`);
    } catch (err) {
      console.error('Failed to add the transfer', err);
      notify(`Could not move ${shown(value, original)}. Please try again.`, 'danger');
    }
  }

  async function createSavingsCategory() {
    try {
      setChosenId(await addCategory(SAVINGS_CATEGORY, 'savings'));
    } catch (err) {
      console.error('Failed to add the savings category', err);
      setError('Couldn’t add the savings category.');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || isNaN(typedAmount) || typedAmount <= 0) { setError('Enter a positive amount.'); return; }
    const converted = convert(typedAmount, currency, rate);
    if (converted.amount <= 0) { setError(`That’s less than 1 ${CURRENCY}.`); return; }
    if (mode === 'income') { recordIncome(converted); return; }
    if (mode === 'transfer') {
      if (accountId === toAccountId) { setError('Pick two different accounts.'); return; }
      recordTransfer(converted);
      return;
    }
    if (!categoryId) { setError(mode === 'savings' ? 'Pick where the savings go.' : 'Select a category.'); return; }
    const entry: NewEntry = {
      ...converted, categoryId, description: description.trim(), date,
      ...(accountId ? { accountId } : {}),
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
    setScanNote(`Not added: it's already recorded from the bank statement (${formatMKD(match.expense.amount)} on ${formatDotDate(match.expense.date)}).`);
  }

  async function record(entry: NewEntry) {
    setPendingDuplicate(null);
    // A typed memo naming a known shop links the expense to it (new shops are
    // only learned from receipts and imports, not from free-form memos).
    let shopId: string | undefined = graph.resolve(entry.description)?.shop.id;

    // Remember the category chosen for a scanned shop, so the next scan uses it.
    if (scannedMerchant) {
      const remembered = rememberMerchant(scannedMerchant, entry.categoryId, 'receipt');
      shopId = remembered.shopId;
      remembered.saved.catch((err) => console.error('Failed to remember category', err));
      setScannedMerchant(null);
    }

    // Optimistic: with offline persistence the write is durably queued in
    // IndexedDB immediately (the promise only resolves once the server acks,
    // which never happens while offline). So we confirm as soon as it's queued
    // and only surface an error if the write is actually rejected.
    clearForm();
    notify(`Recorded ${shown(entry.amount, entry.original)} in ${getCategoryById(entry.categoryId)?.name ?? 'a category'}`);
    finish();

    try {
      await addExpense(shopId ? { ...entry, shopId } : entry);
    } catch (err) {
      console.error('Failed to record expense', err);
      notify(`Could not save ${formatMKD(entry.amount)}. Please add it again.`, 'danger');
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
  const accountOptions = [...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: '', label: 'Shared' }];

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4 px-5 pb-6 sm:px-6">
        <Segmented
          options={MODES} value={mode} label="What are you adding"
          onChange={(m) => { setMode(m); setChosenId(''); setPickingCategory(true); setError(''); }}
        />

        <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
          <div className="flex items-center gap-2 py-4">
            <label htmlFor="entry-amount" className="sr-only">Amount in {currency}</label>
            <input
              id="entry-amount" type="number" inputMode="decimal" min="0" step={currencyOf(currency).decimals ? '0.01' : '1'}
              value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0"
              autoFocus className={`${amountInputClass} min-w-0 flex-1 text-[44px]`}
            />
            <RowSelect
              label="Currency" value={currency} options={CURRENCIES.map((c) => ({ value: c.code, label: c.code }))}
              onChange={(code) => { setCurrency(code); setTypedRate(null); }}
            />
          </div>
          {currency !== BASE_CURRENCY && (
            <CurrencyRows currency={currency} denars={denars} rate={rate} typedRate={typedRate} onRateChange={setTypedRate} ratesDate={ratesDate} />
          )}

          <div>
            <label htmlFor="entry-memo" className="sr-only">{mode === 'income' ? 'What is it?' : mode === 'transfer' ? 'What for?' : 'What was it?'}</label>
            <textarea
              id="entry-memo" value={description} onChange={(e) => setDescription(e.target.value)} rows={1} maxLength={200}
              placeholder={MEMO_HINT[mode]}
              className={memoRowClass}
            />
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
            <FieldRow label="Category">
              {categories.length === 0 && mode === 'savings' ? (
                <Button variant="link" icon="plus" onClick={createSavingsCategory}>Add a “{SAVINGS_CATEGORY}” category</Button>
              ) : (
                <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 text-fg">
                  {selectedCat ? <><CategoryIcon name={selectedCat.name} size="sm" /><span className="truncate">{selectedCat.name}</span></> : <span className="text-fg-muted">Select category</span>}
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
            <FieldRow label="Category">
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

          {accounts.length > 0 && mode !== 'transfer' && (
            <FieldRow label={mode === 'income' ? 'Into' : 'From'}>
              <AccountChoice accounts={accounts} value={accountId} onChange={setAccountId} allowShared />
            </FieldRow>
          )}
          {mode === 'transfer' && accounts.length > 0 && (
            <div className="relative divide-y divide-line">
              <FieldRow label="From account">
                <RowSelect label="From account" value={accountId} options={accountOptions} onChange={setAccountId} />
              </FieldRow>
              <FieldRow label="To account">
                <RowSelect label="To account" value={toAccountId} options={accountOptions} onChange={setToChoice} />
              </FieldRow>
              <button
                type="button" aria-label="Swap the accounts" title="Swap"
                onClick={() => { setAccountId(toAccountId); setToChoice(accountId); }}
                className="absolute top-1/2 left-1/2 inline-flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-fg-muted transition-colors hover:text-fg"
              >
                <Icon name="swap" className="size-4" />
              </button>
            </div>
          )}
          {mode === 'transfer' && (accounts.length === 0 || !onAddTransfer) && (
            <p className="py-3.5 text-sm text-fg-muted">
              {accounts.length === 0
                ? 'Add an account for each of you in Accounts first, then move money between them.'
                : `Set up ${formatMonthLabel(month)}’s budget first, then move money between accounts.`}
            </p>
          )}

          <FieldRow label="Date">
            <DateButton id="entry-date" value={date} min={dateBounds.min} max={dateBounds.max} onChange={setDate} />
          </FieldRow>
          {mode === 'income' && (
            <p className="py-3.5 text-sm text-fg-muted">
              {onAddIncome
                ? `Added to ${formatMonthLabel(month)}’s income, raising what there is to spend.`
                : `Set up ${formatMonthLabel(month)}’s budget first, then add income to it.`}
            </p>
          )}
        </div>


        {mode === 'expense' && receiptScanEnabled && online && (
          <>
            <input ref={fileInput} type="file" accept="image/*" onChange={handlePicture} className="hidden" />
            <button
              type="button" onClick={pickPicture} disabled={scanning || serverStatus === 'checking'}
              className="flex w-full items-center gap-3 rounded-card bg-raised/50 px-4 py-3.5 text-left text-fg transition-colors hover:bg-raised disabled:cursor-wait disabled:opacity-60"
            >
              <Icon name="camera" className="size-5 text-fg-muted" />
              <span className="flex-1 font-medium">{receiptLabel}</span>
              <Icon name="plus" className="size-4 text-fg-muted" />
            </button>
          </>
        )}

        {limitWarning && mode === 'expense' && <p className="text-sm text-danger">{limitWarning}</p>}
        {scanNote && <p className="text-sm text-accent">{scanNote}</p>}
        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex items-center gap-3 pt-1">
          <Switch checked={keepOpen} onChange={(v) => { setKeepOpen(v); localStorage.setItem(KEEP_OPEN_KEY, v ? '1' : '0'); }} label="Keep open" />
          {isDirty && !scanning && <Button variant="ghost" onClick={clearForm} className="ml-auto">Clear</Button>}
          <Button
            type="submit" size="lg" className={isDirty && !scanning ? 'flex-1' : 'ml-auto flex-1'}
            disabled={(mode === 'income' && !onAddIncome) || (mode === 'transfer' && (!onAddTransfer || accounts.length === 0))}
          >
            {SUBMIT_LABEL[mode]}
          </Button>
        </div>
      </form>

      {pendingDuplicate && (
        <DuplicateCheckDialog
          question="Is this already recorded from the bank statement?"
          reasons={pendingDuplicate.match.reasons}
          left={{ label: "You're adding", ...pendingDuplicate.entry }}
          right={{
            label: 'Imported from bank',
            date: pendingDuplicate.match.expense.date,
            amount: pendingDuplicate.match.expense.amount,
            description: pendingDuplicate.match.expense.description,
            note: pendingDuplicate.match.expense.createdByName ? `Imported by ${pendingDuplicate.match.expense.createdByName}` : undefined,
          }}
          actions={[
            { label: 'Add anyway', onClick: () => record(pendingDuplicate.entry) },
            { label: "Same, don't add", onClick: skipDuplicate, primary: true },
          ]}
          onDismiss={() => setPendingDuplicate(null)}
        />
      )}
    </>
  );
}

// A labelled row in the form's card: the label left, the control right.
type NewEntry = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'> & Pick<Partial<Expense>, 'accountId' | 'original'>;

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
      ? `as filed for ${pick.words[0]}`
      : pick.reasons.length ? pick.reasons.join(', ') : `as you usually file “${pick.words[0]}”`;
    return <p className="mt-2 text-xs text-fg-muted"><span className="text-accent">✓</span> {categoryName(pick.categoryId)}: {why}</p>;
  }
  if (pick && chosenId && chosenId !== pick.categoryId) {
    return (
      <p className="mt-1.5 text-xs text-fg-muted">
        Usually {categoryName(pick.categoryId)} here.{' '}
        <button type="button" onClick={() => onUse(pick.categoryId)} className="font-medium text-accent underline">Use {categoryName(pick.categoryId)}</button>
      </p>
    );
  }
  if (!pick && !chosenId && likely.length >= 2 && memo) {
    return <p className="mt-1.5 text-xs text-fg-muted">“{memo}” has gone under {likely[0].name} and {likely[1].name}. Pick one.</p>;
  }
  if (shopWithoutCategory) return <p className="mt-1.5 text-xs text-fg-muted">{shopWithoutCategory} has no category yet in Shops &amp; rules.</p>;
  return null;
}
