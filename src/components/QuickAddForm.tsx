import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { useHouseholdData } from '@/context/householdDataContext';
import { addExpense } from '@/db/expenses';
import { DuplicateCheckDialog } from '@/components/DuplicateCheckDialog';
import { defaultDateForMonth, formatDotDate, formatShortDate, monthDateBounds, formatMKD, prevMonth, nextMonth, todayISO, toISODate } from '@/utils/format';
import { findLikelyDuplicate, type Candidate } from '@/utils/reconcile';
import type { Expense } from '@/db/types';
import { sumAmounts } from '@/utils/aggregate';
import { learnCategories, type CategoryGuess } from '@/utils/categoryGuess';
import { auth } from '@/db/firebase';
import { receiptScanEnabled, scanReceipt, warmReceiptModel, checkReceiptServer, type ReceiptServerStatus } from '@/utils/receiptScan';

interface QuickAddFormProps {
  month: string;
}

const TOP_CHIPS = 5;

// "Today", "Yesterday" or "23 Dec".
function friendlyDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Today';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === toISODate(y)) return 'Yesterday';
  return formatShortDate(iso);
}

export function QuickAddForm({ month }: QuickAddFormProps) {
  const { categories, getCategoryById } = useCategories();
  const { graph, rememberMerchant } = useKnowledgeGraph();
  const { forMonth, expenses: allLoaded } = useHouseholdData();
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
  const [chosenId, setChosenId] = useState(''); // the category tapped, or set from a receipt
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDateForMonth(month));
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [scannedMerchant, setScannedMerchant] = useState<string | null>(null);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [serverStatus, setServerStatus] = useState<ReceiptServerStatus>('checking');
  const [showAllCategories, setShowAllCategories] = useState(false);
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
        notes.push(`Converted from ${orig.toLocaleString('de-DE')} ${currency} at ${rate.toLocaleString('de-DE')} ден.`);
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
  const suggestion = useMemo(() => {
    const num = parseFloat(amount);
    return learner.suggest(description, {
      who: uid,
      amount: isNaN(num) ? undefined : num,
      paidAt: date === todayISO() ? new Date() : null,
    }, known);
  }, [learner, description, amount, date, uid, known]);
  const pick = suggestion.pick;
  const likely = suggestion.likely.map((id) => getCategoryById(id)).filter((c): c is NonNullable<typeof c> => !!c);
  // A category you tapped wins; otherwise the suggestion, when it's sure.
  const categoryId = chosenId || pick?.categoryId || '';
  const isSuggested = !chosenId && !!pick;

  // Warn if the entered amount would push the chosen category over its monthly limit.
  const selectedCat = categoryId ? getCategoryById(categoryId) : undefined;
  const limitWarning = (() => {
    if (!selectedCat?.monthlyLimit) return null;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return null;
    const spentInCat = sumAmounts(expenses.filter((e) => e.categoryId === categoryId));
    const projected = spentInCat + num;
    if (projected <= selectedCat.monthlyLimit) return null;
    return `This puts ${selectedCat.name} at ${formatMKD(projected)}, over its ${formatMKD(selectedCat.monthlyLimit)} limit.`;
  })();

  const isDirty = amount !== '' || chosenId !== '' || description !== '' || date !== defaultDateForMonth(month) || !!scanNote || !!error;

  function clearForm() {
    setAmount('');
    setChosenId('');
    setDescription('');
    setDate(defaultDateForMonth(month));
    setError('');
    setScanNote('');
    setScannedMerchant(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!amount || isNaN(num) || num <= 0) { setError('Enter a positive amount.'); return; }
    if (!categoryId) { setError('Select a category.'); return; }
    const entry: NewEntry = { amount: Math.round(num), categoryId, description: description.trim(), date };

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
    setError('');
    setScanNote('');
    setAmount('');
    setDescription('');
    setChosenId('');
    setSuccess(true);
    setTimeout(() => setSuccess(false), 1500);

    try {
      await addExpense(shopId ? { ...entry, shopId } : entry);
    } catch (err) {
      console.error('Failed to record expense', err);
      setSuccess(false);
      setError(`Could not save ${formatMKD(entry.amount)}. Please add it again.`);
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
  const ordered = [...new Set([...likely.slice(0, 2), ...byUse])];
  const chips = showAllCategories ? ordered : ordered.slice(0, TOP_CHIPS);
  if (selectedCat && !chips.includes(selectedCat)) chips.push(selectedCat);

  return (
    <>
      <section>
        <div className="flex items-baseline justify-between px-2 mb-2.5">
          <h2 className="section-title">New entry</h2>
          {isDirty && !scanning && (
            <button type="button" onClick={clearForm} className="text-[13px] text-ink-soft hover:text-ink transition-colors">Clear</button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="bg-panel rounded-2xl border border-rule-bold p-4 sm:p-5">
          <div className="flex items-end gap-4">
            <div className="flex-1 min-w-0">
              <label htmlFor="entry-amount" className="sr-only">Amount in denars</label>
              <div className="relative border-b-[1.5px] border-note">
                <input
                  id="entry-amount" type="number" inputMode="decimal" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0"
                  className="fig w-full bg-transparent pb-1 pr-12 text-[40px] leading-none text-ink placeholder:text-[#9AA79F] focus:outline-none"
                />
                <span className="fig pointer-events-none absolute bottom-2 right-0 text-base text-ink-soft">ден</span>
              </div>
            </div>
            <label className="relative pb-2 text-sm font-semibold text-note whitespace-nowrap cursor-pointer">
              <span aria-hidden>{friendlyDate(date)}</span>
              <input
                id="entry-date" type="date" value={date} min={dateBounds.min} max={dateBounds.max} onChange={(e) => e.target.value && setDate(e.target.value)}
                aria-label="Date" className="absolute inset-0 w-full cursor-pointer opacity-0"
              />
            </label>
          </div>

          <div className="mt-4">
            <label htmlFor="entry-memo" className="sr-only">What was it?</label>
            <input
              id="entry-memo" type="text" value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="What was it? e.g. Ramstore" maxLength={200}
              className="w-full border-0 border-b border-rule-bold bg-transparent px-0 py-2 text-ink placeholder:text-[#8D9992] focus:border-note focus:outline-none transition-colors"
            />
            <SuggestionHint
              pick={pick} isSuggested={isSuggested} chosenId={chosenId} likely={likely} memo={description.trim()}
              shopWithoutCategory={memoShop && !graph.resolve(description)?.categoryId ? memoShop.label : undefined}
              categoryName={(id) => getCategoryById(id)?.name ?? ''}
              onUse={(id) => setChosenId(id)}
            />
          </div>

          <fieldset className="mt-4">
            <legend className="sr-only">Category</legend>
            <div className="flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <button
                  key={c.id} type="button" aria-pressed={c.id === categoryId}
                  onClick={() => setChosenId(c.id === chosenId ? '' : c.id!)}
                  className={`h-9 rounded-lg border px-3 text-sm transition-colors ${
                    c.id === categoryId ? 'border-note bg-note text-white' : 'border-rule-bold text-ink hover:border-note'
                  }`}
                >
                  {c.name}
                </button>
              ))}
              {categories.length > TOP_CHIPS && (
                <button type="button" onClick={() => setShowAllCategories((v) => !v)} className="h-9 rounded-lg px-3 text-sm text-ink-soft hover:text-ink">
                  {showAllCategories ? 'Fewer' : 'More…'}
                </button>
              )}
            </div>
            {limitWarning && <p className="mt-2 text-xs text-debit">{limitWarning}</p>}
          </fieldset>

          {scanNote && <p className="mt-3 text-sm text-note">{scanNote}</p>}
          {error && <p className="mt-3 text-sm text-debit">{error}</p>}

          <button
            type="submit"
            className={`mt-4 h-12 w-full rounded-xl text-base font-semibold transition-colors ${
              success ? 'bg-note-soft text-white' : 'bg-ink text-white hover:bg-note'
            }`}
          >
            {success ? 'Recorded ✓' : 'Record'}
          </button>

          {receiptScanEnabled && online && (
            <>
              <input ref={fileInput} type="file" accept="image/*" onChange={handlePicture} className="hidden" />
              <button
                type="button" onClick={pickPicture} disabled={scanning || serverStatus === 'checking'}
                className={`mt-2 h-11 w-full rounded-xl border border-rule-bold text-sm transition-colors hover:bg-ledgerbar disabled:cursor-wait disabled:opacity-60 ${
                  serverStatus === 'ready' ? 'text-ink' : 'text-ink-soft'
                }`}
              >
                {scanning ? 'Reading the receipt…'
                  : serverStatus === 'ready' ? 'Add from a receipt photo'
                  : serverStatus === 'checking' ? 'Checking the home PC…'
                  : serverStatus === 'not-ready' ? 'Receipt reader is starting. Tap to retry'
                  : 'Home PC is offline. Tap to retry'}
              </button>
            </>
          )}
        </form>
      </section>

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

type NewEntry = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'>;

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
    return <p className="mt-1.5 text-xs text-ink-soft"><span className="text-note">✓</span> {categoryName(pick.categoryId)}: {why}</p>;
  }
  if (pick && chosenId && chosenId !== pick.categoryId) {
    return (
      <p className="mt-1.5 text-xs text-ink-soft">
        Usually {categoryName(pick.categoryId)} here.{' '}
        <button type="button" onClick={() => onUse(pick.categoryId)} className="font-medium text-note underline">Use {categoryName(pick.categoryId)}</button>
      </p>
    );
  }
  if (!pick && !chosenId && likely.length >= 2 && memo) {
    return <p className="mt-1.5 text-xs text-ink-soft">“{memo}” has gone under {likely[0].name} and {likely[1].name}. Pick one.</p>;
  }
  if (shopWithoutCategory) return <p className="mt-1.5 text-xs text-ink-soft">{shopWithoutCategory} has no category yet in Shops &amp; rules.</p>;
  return null;
}
