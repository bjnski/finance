import { householdCol } from '@/db/householdRef';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { doc, getDocs, query, serverTimestamp, where, type WriteBatch } from 'firebase/firestore';
import { ReasonList } from './DuplicateCheckDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { selectSmClass } from './ui/field';
import { auth } from '@/db/firebase';
import { commitInChunks, type BatchOp } from '@/db/batch';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { readPdfLines, parseStatement, type StatementRow } from '@/utils/bankStatement';
import { reconcile, bankText, type BankRow, type RowResult } from '@/utils/reconcile';
import { learnCategories, type CategoryGuess } from '@/utils/categoryGuess';
import { merchantKey, shopName } from '@/utils/merchant';
import { formatDotDate as formatDate, formatMKD, formatShortDate, nextMonth, prevMonth } from '@/utils/format';
import type { Expense } from '@/db/types';
import { accountOfMember, householdPeople } from '@/utils/accounts';
import { useHouseholdData } from '@/context/householdDataContext';

interface BankImportProps {
  /** After an import: on to the entries. */
  onDone: () => void;
  /** Drops the statement being reviewed, back to choosing one. */
  onCancel: () => void;
}

type Phase = 'pick' | 'reading' | 'review' | 'saving' | 'done';
type Decision = 'link' | 'add' | 'skip';

const select = `${selectSmClass} max-w-42`;
// A tappable choice that stays lit while picked.
const choice = (picked: boolean, size: 'sm' | 'md' = 'md') =>
  `${size === 'sm' ? 'h-8 px-3 text-caption' : 'h-9 px-3.5 text-sm'} rounded-full font-medium transition-colors ${
    picked ? 'bg-accent text-on-accent' : 'bg-raised text-fg hover:bg-line-strong'
  }`;
const OWNER_KEY = 'finance.statementOwner';
const KIND_LABEL = { atm: 'Cash withdrawal', transfer: 'Transfer', fee: 'Bank fee', purchase: 'Purchase' } as const;

const expensesCol = () => householdCol('expenses');

// Every month the statement touches, plus one either side for late postings.
type ImportStep = 'read' | 'load' | 'match';
const STEP_MESSAGE: Record<ImportStep, string> = {
  read: 'read that PDF',
  load: 'load your entries to compare the statement with',
  match: 'match the statement against your entries',
};

function monthsAround(rows: StatementRow[]): string[] {
  const dates = rows.map((r) => r.date).sort();
  const months: string[] = [];
  let m = prevMonth(dates[0].slice(0, 7));
  const last = nextMonth(dates[dates.length - 1].slice(0, 7));
  while (m <= last) { months.push(m); m = nextMonth(m); }
  return months;
}

async function fetchExpenses(months?: string[]): Promise<Expense[]> {
  const toList = (snap: Awaited<ReturnType<typeof getDocs>>) => snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as Expense));
  if (!months) return toList(await getDocs(expensesCol()));
  const out: Expense[] = [];
  for (let i = 0; i < months.length; i += 30) {
    out.push(...toList(await getDocs(query(expensesCol(), where('month', 'in', months.slice(i, i + 30))))));
  }
  return out;
}

// Reads a bank statement, works out what's already in the app, guesses
// categories for the rest from how the household files its own entries, and
// shows it all on one screen. Nothing is saved until Import is pressed; only
// payments it can't decide on its own are asked about.
export function BankImport({ onDone, onCancel }: BankImportProps) {
  const { categories, getCategoryById } = useCategories();
  const { graph, rememberMerchant } = useKnowledgeGraph();
  const fileInput = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('pick');
  const [error, setError] = useState('');
  const [results, setResults] = useState<RowResult[]>([]);
  const [rowsById, setRowsById] = useState<Map<string, StatementRow>>(new Map());
  const [incoming, setIncoming] = useState(0);
  const [cashEntries, setCashEntries] = useState<Expense[]>([]);
  const [decisions, setDecisions] = useState<Map<string, Decision>>(new Map());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [categoryOf, setCategoryOf] = useState<Map<string, string>>(new Map());
  const [guesses, setGuesses] = useState<Map<string, CategoryGuess>>(new Map());
  const [likelyOf, setLikelyOf] = useState<Map<string, string[]>>(new Map()); // places used for more than one category
  // Whose card the statement is from: their habits guide the categories, and
  // the new entries are added as theirs. '' is a joint account.
  const { expenses: loaded, accounts, profiles } = useHouseholdData();
  const people = useMemo(() => {
    const me = auth.currentUser;
    return householdPeople(me ? { uid: me.uid, name: me.displayName ?? me.email ?? 'Me' } : null, loaded, profiles);
  }, [loaded, profiles]);
  const [owner, setOwner] = useState<string>(() => localStorage.getItem(OWNER_KEY) ?? auth.currentUser?.uid ?? '');
  const chooseOwner = (uid: string) => { setOwner(uid); localStorage.setItem(OWNER_KEY, uid); };
  const [rememberShops, setRememberShops] = useState(true);
  const [useBankAmount, setUseBankAmount] = useState<Set<string>>(new Set());
  const [summary, setSummary] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);


  const unsure = useMemo(() => results.filter((r) => r.status === 'unsure'), [results]);
  // Purchases count as spending unless their shop is marked "not spending" (e.g. a broker).
  const isPurchase = (r: RowResult) => rowsById.get(r.row.id)?.kind === 'purchase' && !graph.resolve(bankText(r.row))?.notSpending;
  const tagOf = (r: RowResult) => {
    const kind = rowsById.get(r.row.id)?.kind ?? 'purchase';
    if (kind !== 'purchase') return KIND_LABEL[kind];
    return graph.resolve(bankText(r.row))?.notSpending ? 'Not spending' : undefined;
  };

  const entered = results.filter((r) => r.status === 'matched' || r.status === 'linked');
  const missing = results.filter((r) => r.status === 'missing' && isPurchase(r));
  const otherMissing = results.filter((r) => r.status === 'missing' && !isPurchase(r));
  const decidedAdd = unsure.filter((r) => decisions.get(r.row.id) === 'add');
  const decidedLink = unsure.filter((r) => decisions.get(r.row.id) === 'link');
  const toAdd = [...missing, ...otherMissing].filter((r) => selected.has(r.row.id)).concat(decidedAdd);
  const needCategory = toAdd.filter((r) => !categoryOf.get(r.row.id));
  const undecided = unsure.filter((r) => !decisions.has(r.row.id));
  const guessedCount = toAdd.filter((r) => guesses.get(r.row.id)?.basis === 'history' && categoryOf.get(r.row.id) === guesses.get(r.row.id)?.categoryId).length;
  const needsYou = undecided.length + needCategory.length;
  const newLinks = entered.filter((r) => r.status === 'matched').length + decidedLink.length;

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setPhase('reading');
    // Which step a failure happened in, so the message says what went wrong.
    let step: ImportStep = 'read';
    try {
      const parsed = parseStatement(await readPdfLines(file));
      step = 'load';
      const debits = parsed.filter((r) => r.direction === 'debit');
      if (debits.length === 0) {
        setError(parsed.length
          ? 'This statement has no outgoing payments.'
          : 'No transactions found in this PDF. This bank\'s statement layout may not be supported yet.');
        setPhase('pick');
        return;
      }
      const [expenses, history] = await Promise.all([fetchExpenses(monthsAround(debits)), fetchExpenses()]);
      step = 'match';
      const { results: res, unmatchedExpenses } = reconcile(debits, expenses, graph);
      const learner = learnCategories(history, graph);
      const known = (id: string) => !!getCategoryById(id);

      const cats = new Map<string, string>();
      const found = new Map<string, CategoryGuess>();
      const split = new Map<string, string[]>();
      const sel = new Set<string>();
      for (const r of res) {
        if (r.status !== 'missing' && r.status !== 'unsure') continue;
        const row = debits.find((d) => d.id === r.row.id);
        const { pick, likely } = learner.suggest(bankText(r.row), {
          who: owner || null,
          amount: r.row.amount,
          paidAt: row?.time ? new Date(`${row.date}T${row.time}`) : null,
        }, known);
        if (pick) { found.set(r.row.id, pick); cats.set(r.row.id, pick.categoryId); }
        else if (likely.length >= 2) split.set(r.row.id, likely.slice(0, 2));
        const kind = debits.find((d) => d.id === r.row.id)?.kind;
        if (r.status === 'missing' && kind === 'purchase' && !graph.resolve(bankText(r.row))?.notSpending) sel.add(r.row.id);
      }
      setRowsById(new Map(debits.map((d) => [d.id, d])));
      setIncoming(parsed.length - debits.length);
      setResults(res);
      setCashEntries(unmatchedExpenses);
      setCategoryOf(cats);
      setGuesses(found);
      setLikelyOf(split);
      setSelected(sel);
      setDecisions(new Map());
      setUseBankAmount(new Set());
      setPhase('review');
    } catch (err) {
      console.error(`Statement import failed while it tried to ${STEP_MESSAGE[step]}`, err);
      setError(`Couldn’t ${STEP_MESSAGE[step]}. ${err instanceof Error && err.message ? `The error: ${err.message}` : 'Try again.'}`);
      setPhase('pick');
    }
  }

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  };

  async function save() {
    setPhase('saving');
    const user = auth.currentUser;
    // New entries are added as the statement owner's; a joint statement's as yours.
    const addedBy = owner && people.has(owner) && owner !== user?.uid
      ? { createdBy: owner, createdByName: people.get(owner)! }
      : { createdBy: user?.uid ?? null, createdByName: user?.displayName ?? user?.email ?? null };
    // Payments on a person's statement came out of their account; a joint statement's are shared.
    const paidFrom = accountOfMember(accounts, owner)?.id;
    const ops: BatchOp[] = [];
    const remembered = new Map<string, string | undefined>(); // shop name key → shop, so repeats share one shop
    let newShops = 0;

    // A bank line no shop knows yet becomes a shop with this category, when
    // it has a specific enough name (not just "KAFE 22").
    const shopFor = (row: BankRow, categoryId: string): string | undefined => {
      const hit = graph.resolve(bankText(row));
      if (hit) return hit.shop.id;
      if (!rememberShops) return undefined;
      const text = row.recipient || row.description;
      const name = shopName(text);
      if (!name) return undefined;
      const key = merchantKey(name);
      if (!remembered.has(key)) {
        const r = rememberMerchant(text, categoryId, 'import');
        r.saved.catch((err) => console.error('Failed to remember shop', err));
        remembered.set(key, r.shopId);
        if (r.shopId) newShops++;
      }
      return remembered.get(key);
    };

    for (const r of toAdd) {
      const row = r.row;
      const categoryId = categoryOf.get(row.id)!;
      const text = row.recipient || row.description;
      const shopId = shopFor(row, categoryId);
      const shop = shopId ? graph.nodes.get(shopId) : undefined;
      const description = (shop?.label ?? shopName(text) ?? text).slice(0, 200);
      ops.push((b: WriteBatch) => b.set(doc(expensesCol()), {
        amount: Math.round(row.amount),
        categoryId,
        description,
        date: row.date,
        month: row.date.slice(0, 7),
        bankRef: r.ref,
        ...(shopId ? { shopId } : {}),
        ...(paidFrom ? { accountId: paidFrom } : {}),
        ...addedBy,
        createdAt: serverTimestamp(),
      }));
    }

    // Tie matched and confirmed expenses to their bank row, so a re-import
    // knows them, and to the shop the bank names, so the shop list grows from
    // the household's own filing.
    const links = [...entered, ...decidedLink];
    for (const r of links) {
      const expense = r.match!.expense;
      const updates: Record<string, unknown> = {};
      if (expense.bankRef !== r.ref) updates.bankRef = r.ref;
      if (useBankAmount.has(r.row.id)) {
        updates.amount = Math.round(r.row.amount);
        // Paid in another currency: the bank's denars set the rate it was really counted at.
        if (expense.original) updates.original = { ...expense.original, rate: Math.round((r.row.amount / expense.original.amount) * 10000) / 10000 };
      }
      if (paidFrom && !expense.accountId) updates.accountId = paidFrom;
      if (!expense.shopId && r.status !== 'linked') {
        const shopId = shopFor(r.row, expense.categoryId);
        if (shopId) updates.shopId = shopId;
      }
      if (Object.keys(updates).length) ops.push((b: WriteBatch) => b.update(doc(expensesCol(), expense.id!), updates));
    }

    try {
      await commitInChunks(ops);
      const parts = [
        `Added ${toAdd.length} payment${toAdd.length === 1 ? '' : 's'}`,
        `linked ${links.length} already in the app`,
        ...(newShops ? [`learned ${newShops} new shop${newShops === 1 ? '' : 's'}`] : []),
      ];
      setSummary(`${parts.join(', ')}.`);
      setPhase('done');
    } catch (err) {
      console.error('Saving the import failed', err);
      setError('Saving failed. Nothing may have been added; try again.');
      setPhase('review');
    }
  }

  const dates = results.map((r) => r.row.date).sort();
  const span = dates.length ? `${formatShortDate(dates[0])} to ${formatShortDate(dates[dates.length - 1])}` : '';
  const setCategory = (id: string, v: string) => setCategoryOf((m) => new Map(m).set(id, v));

  return (
    <>
      <ToolPage title="Import bank statement" width="max-w-4xl">
        <div className="px-5 sm:px-6 py-5 space-y-4">
          {(phase === 'pick' || phase === 'reading') && (
            <div className="space-y-4">
              <p className="text-body text-fg leading-relaxed">
                Choose the statement PDF from e-banking. It’s read on this device and never uploaded. Payments you’ve already entered
                are recognised and linked, the rest get a category from how you file your own entries, and you see everything on one
                screen before anything is saved.
              </p>
              {people.size > 1 && (
                <fieldset>
                  <legend className="text-sm text-fg mb-2">Whose statement is it?</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {[...people, ['', 'Joint account'] as const].map(([uid, name]) => (
                      <button
                        key={uid || 'joint'} type="button" aria-pressed={owner === uid} onClick={() => chooseOwner(uid)}
                        className={choice(owner === uid)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-fg-muted">
                    {owner ? `Categories follow how ${people.get(owner) ?? 'they'} usually files, and new payments are added as theirs.` : 'Categories follow how the household files.'}
                  </p>
                </fieldset>
              )}
              <input ref={fileInput} type="file" accept="application/pdf,.pdf" onChange={handleFile} className="hidden" />
              <button
                onClick={() => fileInput.current?.click()} disabled={phase === 'reading'}
                className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-body font-medium text-accent transition-colors hover:bg-raised disabled:cursor-wait disabled:opacity-60"
              >
                <Icon name="import" className="size-6" />
                {phase === 'reading' ? 'Reading the statement…' : 'Choose statement PDF'}
              </button>
              {error && <p className="text-sm text-danger">{error}</p>}
            </div>
          )}

          {(phase === 'review' || phase === 'saving') && (
            <>
              <section className="rounded-card bg-raised p-4 sm:p-5">
                <p className="text-sm text-fg-muted">{results.length} outgoing payments, {span}</p>
                <ul className="mt-2 space-y-1.5 text-body text-fg">
                  <SummaryLine mark="✓" tone="text-success"><b className="fig text-lg font-semibold">{entered.length + decidedLink.length}</b> already in the app{newLinks ? `, ${newLinks} linked now` : ''}</SummaryLine>
                  <SummaryLine mark="+" tone="text-accent">
                    <b className="fig text-lg font-semibold">{toAdd.length}</b> to add
                    {guessedCount > 0 && <span className="text-fg-muted">, {guessedCount} with a category guessed from your entries</span>}
                  </SummaryLine>
                  {needsYou > 0 && (
                    <SummaryLine mark="?" tone="text-danger"><b className="fig text-lg font-semibold">{needsYou}</b> need{needsYou === 1 ? 's' : ''} you, below</SummaryLine>
                  )}
                </ul>
                {(incoming > 0 || otherMissing.length > 0) && (
                  <p className="mt-2 text-xs text-fg-muted">
                    Not added: {[incoming > 0 && `${incoming} incoming`, otherMissing.length > 0 && `${otherMissing.length} transfer${otherMissing.length === 1 ? '' : 's'}, cash or fee${otherMissing.length === 1 ? '' : 's'} (tick to add)`].filter(Boolean).join(', ')}.
                  </p>
                )}
              </section>

              {(undecided.length > 0 || unsure.length > 0) && (
                <Section title="Already entered?" note={`${unsure.length - undecided.length} of ${unsure.length} answered`}>
                  <p className="text-sm text-fg-muted">These could be entries you typed in, but another entry could be meant too.</p>
                  {unsure.map((r) => {
                    const d = decisions.get(r.row.id);
                    const e = r.match!.expense;
                    return (
                      <div key={r.row.id} className="border-b border-line py-3 last:border-b-0">
                        <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-sm">
                          <span className="truncate text-fg">Bank: {bankText(r.row)}</span>
                          <span className="fig text-fg text-right">{formatMKD(r.row.amount)} <span className="text-xs text-fg-muted">{formatShortDate(r.row.date)}</span></span>
                          <span className="truncate text-fg-muted">App: {e.description || getCategoryById(e.categoryId)?.name}{e.createdByName ? `, by ${e.createdByName.split(' ')[0]}` : ''}</span>
                          <span className="fig text-fg-muted text-right">{formatMKD(e.amount)} <span className="text-xs">{formatShortDate(e.date)}</span></span>
                        </div>
                        <div className="mt-1.5"><ReasonList reasons={r.match!.reasons} compact /></div>
                        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Is this the same payment?">
                          {(['link', 'add', 'skip'] as const).map((k) => (
                            <button
                              key={k}
                              aria-pressed={d === k}
                              onClick={() => setDecisions((m) => new Map(m).set(r.row.id, k))}
                              className={choice(d === k, 'sm')}
                            >
                              {k === 'link' ? 'Same payment' : k === 'add' ? 'Add as new' : 'Skip'}
                            </button>
                          ))}
                        </div>
                        {d === 'add' && (
                          <div className="mt-2">
                            <CategoryPick id={r.row.id} value={categoryOf.get(r.row.id) ?? ''} onChange={setCategory} categories={categories} guess={guesses.get(r.row.id)} likely={likelyOf.get(r.row.id)} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Section>
              )}

              <Section title="To add" note={`${toAdd.length - decidedAdd.length} of ${missing.length + otherMissing.length} ticked`}>
                {missing.length === 0 && <p className="py-1 text-sm text-fg-muted">Every purchase on the statement is already in the app.</p>}
                {[...missing].sort((a, b) => Number(!!categoryOf.get(a.row.id)) - Number(!!categoryOf.get(b.row.id))).map((r) => (
                  <AddRow
                    key={r.row.id} result={r} tag={tagOf(r)}
                    checked={selected.has(r.row.id)} onCheck={() => setSelected((s) => toggle(s, r.row.id))}
                  >
                    <CategoryPick id={r.row.id} value={categoryOf.get(r.row.id) ?? ''} onChange={setCategory} categories={categories} guess={guesses.get(r.row.id)} likely={likelyOf.get(r.row.id)} required={selected.has(r.row.id)} />
                  </AddRow>
                ))}
              </Section>

              {otherMissing.length > 0 && (
                <Section title="Transfers and cash" note="Not added" collapsed>
                  {otherMissing.map((r) => (
                    <AddRow key={r.row.id} result={r} tag={tagOf(r)} checked={selected.has(r.row.id)} onCheck={() => setSelected((s) => toggle(s, r.row.id))}>
                      {selected.has(r.row.id) && (
                        <CategoryPick id={r.row.id} value={categoryOf.get(r.row.id) ?? ''} onChange={setCategory} categories={categories} guess={guesses.get(r.row.id)} likely={likelyOf.get(r.row.id)} required />
                      )}
                    </AddRow>
                  ))}
                </Section>
              )}

              <Section title="Already in the app" note={`${entered.length}`} collapsed>
                {entered.map((r) => {
                  const e = r.match!.expense;
                  const differs = Math.round(r.row.amount) !== e.amount;
                  return (
                    <div key={r.row.id} className="border-b border-line py-2 last:border-b-0">
                      <BankLine row={r.row} />
                      <p className="mt-0.5 text-xs text-fg-muted truncate">
                        = {formatMKD(e.amount)} on {formatDate(e.date)}{e.description ? `, ${e.description}` : ''}
                      </p>
                      <div className="mt-1"><ReasonList reasons={r.match!.reasons} compact /></div>
                      {differs && (
                        <label className="mt-1.5 flex items-center gap-1.5 text-xs text-fg">
                          <input type="checkbox" checked={useBankAmount.has(r.row.id)} onChange={() => setUseBankAmount((s) => toggle(s, r.row.id))} />
                          Use the bank’s amount ({formatMKD(r.row.amount)})
                        </label>
                      )}
                    </div>
                  );
                })}
              </Section>

              {cashEntries.length > 0 && (
                <Section title="Not on the statement" note="Probably cash" collapsed>
                  {cashEntries.map((e) => (
                    <div key={e.id} className="flex items-baseline gap-3 border-b border-line py-2 text-sm last:border-b-0">
                      <span className="fig text-fg-muted w-16 shrink-0">{formatShortDate(e.date)}</span>
                      <span className="flex-1 truncate text-fg">{e.description || getCategoryById(e.categoryId)?.name}</span>
                      <span className="fig text-fg">{formatMKD(e.amount)}</span>
                    </div>
                  ))}
                </Section>
              )}

              <label className="flex items-start gap-2 text-sm text-fg">
                <input type="checkbox" className="mt-1" checked={rememberShops} onChange={() => setRememberShops((v) => !v)} />
                <span>Remember new shops for next time <span className="block text-xs text-fg-muted">Shops named on the statement are added to Shops &amp; rules with the category used here, so the next import knows them.</span></span>
              </label>

              {error && <p className="text-sm text-danger">{error}</p>}
              <div className="sticky bottom-0 -mx-5 sm:-mx-6 -mb-5 border-t border-line bg-surface/95 backdrop-blur-sm px-5 sm:px-6 py-3 flex flex-wrap items-center justify-end gap-3">
                {needsYou > 0 && (
                  <span className="text-sm text-danger mr-auto">
                    {undecided.length > 0 ? `Answer ${undecided.length} question${undecided.length === 1 ? '' : 's'}` : ''}
                    {undecided.length > 0 && needCategory.length > 0 ? ' and ' : ''}
                    {needCategory.length > 0 ? `${undecided.length > 0 ? 'pick' : 'Pick'} ${needCategory.length} categor${needCategory.length === 1 ? 'y' : 'ies'}` : ''} first.
                  </span>
                )}
                {/* Cancelling throws away the parsed statement and your answers, so it asks first. */}
                <Button variant="ghost" size="lg" onClick={() => setConfirmClose(true)} disabled={phase === 'saving'}>Cancel</Button>
                <Button size="lg" onClick={save} disabled={phase === 'saving' || needsYou > 0}>
                  {phase === 'saving' ? 'Importing…' : `Import: add ${toAdd.length}, link ${newLinks}`}
                </Button>
              </div>
            </>
          )}

          {phase === 'done' && (
            <div className="space-y-4">
              <p className="text-body text-fg">{summary}</p>
              <p className="text-sm text-fg-muted">Anything off can be fixed in Transactions, or found with the Data check.</p>
              <Button size="lg" onClick={onDone}>See the entries</Button>
            </div>
          )}
        </div>
      </ToolPage>

      {confirmClose && (
        <ConfirmDialog
          message="Cancel this import? Nothing has been added yet, and your answers for this statement will be lost."
          confirmLabel="Cancel import" cancelLabel="Keep reviewing" variant="warning"
          onConfirm={() => { setConfirmClose(false); onCancel(); }}
          onCancel={() => setConfirmClose(false)}
        />
      )}
    </>
  );
}

function SummaryLine({ mark, tone, children }: { mark: string; tone: string; children: ReactNode }) {
  return (
    <li className="flex items-baseline gap-2.5">
      <span aria-hidden className={`w-4 text-center font-semibold ${tone}`}>{mark}</span>
      <span>{children}</span>
    </li>
  );
}

function Section({ title, note, children, collapsed = false }: { title: string; note?: string; children: ReactNode; collapsed?: boolean }) {
  const [open, setOpen] = useState(!collapsed);
  return (
    <section>
      <button onClick={() => setOpen(!open)} className="w-full flex items-baseline gap-2 border-b border-line-strong pb-2 text-left" aria-expanded={open}>
        <Icon name={open ? 'chevronDown' : 'chevronRight'} className="size-3.5 self-center text-accent" />
        <span className="text-lead font-semibold text-fg">{title}</span>
        {note && <span className="ml-auto text-caption text-fg-muted">{note}</span>}
      </button>
      {open && <div className="pt-1">{children}</div>}
    </section>
  );
}

function BankLine({ row, tag }: { row: BankRow; tag?: string }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <span className="fig text-fg-muted w-14 shrink-0">{formatShortDate(row.date)}</span>
      <span className="flex-1 min-w-0 truncate text-fg" title={bankText(row)}>
        {bankText(row) || '—'}
        {tag && <span className="ml-1.5 text-xs text-fg-muted">{tag}</span>}
      </span>
      <span className="fig text-fg shrink-0 text-right">{formatMKD(row.amount)}</span>
    </div>
  );
}

function AddRow({ result, tag, checked, onCheck, children }: {
  result: RowResult;
  tag?: string;
  checked: boolean;
  onCheck: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={`border-b border-line py-2 last:border-b-0 ${checked ? '' : 'opacity-55'}`}>
      <div className="flex items-start gap-2.5">
        <input type="checkbox" className="mt-1" checked={checked} onChange={onCheck} aria-label="Add this payment" />
        <div className="flex-1 min-w-0">
          <BankLine row={result.row} tag={tag} />
          {children && <div className="mt-1.5 pl-17">{children}</div>}
        </div>
      </div>
    </div>
  );
}

function CategoryPick({ id, value, onChange, categories, guess, likely, required }: {
  id: string;
  value: string;
  onChange: (id: string, v: string) => void;
  categories: { id?: string; name: string }[];
  guess?: CategoryGuess;
  likely?: string[]; // a place filed under more than one category: offer those as taps
  required?: boolean;
}) {
  const showGuess = guess && value === guess.categoryId;
  const options = (likely ?? []).map((c) => categories.find((x) => x.id === c)).filter((c): c is { id?: string; name: string } => !!c);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.length >= 2 && options.map((c) => (
        <button
          key={c.id} type="button" aria-pressed={value === c.id} onClick={() => onChange(id, c.id!)}
          className={choice(value === c.id)}
        >
          {c.name}
        </button>
      ))}
      <select
        value={value} onChange={(e) => onChange(id, e.target.value)} aria-label="Category"
        className={`${select} ${required && !value ? 'border-danger text-danger' : ''}`}
      >
        <option value="">Pick a category…</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {showGuess && (
        <span className="text-xs text-fg-muted">
          {guess.basis === 'shop' ? 'from the shop'
            : `guessed from “${guess.words.slice(0, 2).join('”, “')}”${guess.reasons.length ? `, ${guess.reasons.join(', ')}` : ''}`}
        </span>
      )}
    </div>
  );
}
