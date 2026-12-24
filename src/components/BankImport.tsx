import { useMemo, useRef, useState } from 'react';
import { collection, doc, getDocs, query, serverTimestamp, where, type WriteBatch } from 'firebase/firestore';
import { Modal } from './Modal';
import { DuplicateCheckDialog, ReasonList } from './DuplicateCheckDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import { commitInChunks, type BatchOp } from '@/db/batch';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { readPdfLines, parseStatement, type StatementRow } from '@/utils/bankStatement';
import { reconcile, bankText, type BankRow, type RowResult } from '@/utils/reconcile';
import { merchantKey } from '@/utils/merchant';
import { formatMKD, nextMonth, prevMonth } from '@/utils/format';
import type { Expense } from '@/db/types';

interface BankImportProps {
  onClose: () => void;
}

type Phase = 'pick' | 'reading' | 'review' | 'saving' | 'done';
type Decision = 'link' | 'add' | 'skip';

const formatDate = (iso: string) => iso.split('-').reverse().join('.');
const select = 'text-xs border border-rule rounded-md px-1.5 py-1 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-ink max-w-[10rem]';
const KIND_LABEL = { atm: 'Cash withdrawal', transfer: 'Transfer', fee: 'Bank fee', purchase: 'Purchase' } as const;

// Every month the statement touches, plus one either side for late postings.
function monthsAround(rows: StatementRow[]): string[] {
  const dates = rows.map((r) => r.date).sort();
  const months: string[] = [];
  let m = prevMonth(dates[0].slice(0, 7));
  const last = nextMonth(dates[dates.length - 1].slice(0, 7));
  while (m <= last) { months.push(m); m = nextMonth(m); }
  return months;
}

async function fetchExpenses(months: string[]): Promise<Expense[]> {
  const ref = collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');
  const out: Expense[] = [];
  for (let i = 0; i < months.length; i += 30) {
    const snap = await getDocs(query(ref, where('month', 'in', months.slice(i, i + 30))));
    out.push(...snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense)));
  }
  return out;
}

export function BankImport({ onClose }: BankImportProps) {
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
  const [remember, setRemember] = useState<Set<string>>(new Set());
  const [useBankAmount, setUseBankAmount] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<number | null>(null); // index into `unsure`
  const [askingOne, setAskingOne] = useState(false); // re-opened a single row from the list
  const [summary, setSummary] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  // Closing mid-review throws away the parsed statement and your answers,
  // so ask first. Nothing has been saved at that point either way.
  function requestClose() {
    if (phase === 'review' && results.length > 0) setConfirmClose(true);
    else if (phase !== 'saving') onClose();
  }

  const unsure = useMemo(() => results.filter((r) => r.status === 'unsure'), [results]);
  // Purchases count as spending unless their shop is marked "not spending" (e.g. a broker).
  const notSpending = (r: RowResult) => !!graph.resolve(bankText(r.row))?.notSpending;
  const isSpending = (r: RowResult) => rowsById.get(r.row.id)?.kind === 'purchase' && !notSpending(r);
  const tagOf = (r: RowResult) => {
    const kind = rowsById.get(r.row.id)?.kind ?? 'purchase';
    return kind !== 'purchase' ? KIND_LABEL[kind] : notSpending(r) ? 'Not spending' : undefined;
  };
  const entered = results.filter((r) => r.status === 'matched' || r.status === 'linked');
  const missing = results.filter((r) => r.status === 'missing' && isSpending(r));
  const otherMissing = results.filter((r) => r.status === 'missing' && !isSpending(r));
  const decidedAdd = unsure.filter((r) => decisions.get(r.row.id) === 'add');
  const toAdd = [...missing, ...otherMissing].filter((r) => selected.has(r.row.id)).concat(decidedAdd);
  const needCategory = toAdd.filter((r) => !categoryOf.get(r.row.id));
  const undecided = unsure.filter((r) => !decisions.has(r.row.id));

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setPhase('reading');
    try {
      const parsed = parseStatement(await readPdfLines(file));
      const debits = parsed.filter((r) => r.direction === 'debit');
      if (debits.length === 0) {
        setError(parsed.length
          ? 'This statement has no outgoing payments.'
          : 'No transactions found in this PDF. This bank\'s statement layout may not be supported yet.');
        setPhase('pick');
        return;
      }
      const expenses = await fetchExpenses(monthsAround(debits));
      const { results: res, unmatchedExpenses } = reconcile(debits, expenses, graph);

      const cats = new Map<string, string>();
      const sel = new Set<string>();
      for (const r of res) {
        const hit = graph.resolve(bankText(r.row));
        if (hit?.categoryId && getCategoryById(hit.categoryId)) cats.set(r.row.id, hit.categoryId);
        const kind = debits.find((d) => d.id === r.row.id)?.kind;
        if (r.status === 'missing' && kind === 'purchase' && !hit?.notSpending) sel.add(r.row.id);
      }
      setRowsById(new Map(debits.map((d) => [d.id, d])));
      setIncoming(parsed.length - debits.length);
      setResults(res);
      setCashEntries(unmatchedExpenses);
      setCategoryOf(cats);
      setSelected(sel);
      setDecisions(new Map());
      setRemember(new Set());
      setUseBankAmount(new Set());
      setPhase('review');
      // Walk through the unsure ones straight away.
      if (res.some((r) => r.status === 'unsure')) { setAskingOne(false); setAsking(0); }
    } catch (err) {
      console.error('Statement import failed', err);
      setError('Could not read that PDF.');
      setPhase('pick');
    }
  }

  function decide(rowId: string, decision: Decision) {
    setDecisions((prev) => new Map(prev).set(rowId, decision));
    if (askingOne || asking === null) { setAsking(null); return; }
    // Next unsure row without a decision, or close.
    const next = unsure.findIndex((r, i) => i > asking && !decisions.has(r.row.id) && r.row.id !== rowId);
    setAsking(next === -1 ? null : next);
  }

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  };

  async function save() {
    setPhase('saving');
    const user = auth.currentUser;
    const expensesCol = collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');
    const ops: BatchOp[] = [];
    const rememberedShops = new Map<string, string | undefined>(); // merchant key → shop, so repeats share one shop

    for (const r of toAdd) {
      const row = r.row;
      const categoryId = categoryOf.get(row.id)!;
      const text = row.recipient || row.description;
      const hit = graph.resolve(bankText(row));
      let shopId = hit?.shop.id;
      if (!hit && remember.has(row.id)) {
        const key = merchantKey(text);
        if (!rememberedShops.has(key)) {
          const remembered = rememberMerchant(text, categoryId, 'import');
          remembered.saved.catch((err) => console.error('Failed to remember shop', err));
          rememberedShops.set(key, remembered.shopId);
        }
        shopId = rememberedShops.get(key);
      }
      const description = (hit?.shop.label ?? text).slice(0, 200);
      ops.push((b: WriteBatch) => b.set(doc(expensesCol), {
        amount: Math.round(row.amount),
        categoryId,
        description,
        date: row.date,
        month: row.date.slice(0, 7),
        bankRef: r.ref,
        ...(shopId ? { shopId } : {}),
        createdBy: user?.uid ?? null,
        createdByName: user?.displayName ?? user?.email ?? null,
        createdAt: serverTimestamp(),
      }));
    }

    // Tie matched and confirmed expenses to their bank row, so a re-import knows them.
    const links = [...entered, ...unsure.filter((r) => decisions.get(r.row.id) === 'link')];
    for (const r of links) {
      const expense = r.match!.expense;
      const updates: Record<string, unknown> = {};
      if (expense.bankRef !== r.ref) updates.bankRef = r.ref;
      if (useBankAmount.has(r.row.id)) updates.amount = Math.round(r.row.amount);
      const shopId = graph.resolve(bankText(r.row))?.shop.id;
      if (shopId && !expense.shopId) updates.shopId = shopId;
      if (Object.keys(updates).length) ops.push((b: WriteBatch) => b.update(doc(expensesCol, expense.id!), updates));
    }

    try {
      await commitInChunks(ops);
      setSummary(`Added ${toAdd.length} expense${toAdd.length === 1 ? '' : 's'}. ${links.length} already in the app ${links.length === 1 ? 'was' : 'were'} matched to the statement.`);
      setPhase('done');
    } catch (err) {
      console.error('Saving the import failed', err);
      setError('Saving failed. Nothing may have been added; try again.');
      setPhase('review');
    }
  }

  const current = asking !== null ? unsure[asking] : undefined;

  return (
    <>
      <Modal title="Import bank statement" onClose={requestClose} maxWidth="max-w-3xl">
        <div className="p-5 space-y-5">
          {(phase === 'pick' || phase === 'reading') && (
            <div className="space-y-3">
              <p className="text-sm text-ink">
                Choose your bank statement PDF. It's read on this device and never uploaded. Payments already in the app are
                recognised, even when they were rounded or entered a few days apart. You confirm anything unclear.
              </p>
              <input ref={fileInput} type="file" accept="application/pdf,.pdf" onChange={handleFile} className="hidden" />
              <button
                onClick={() => fileInput.current?.click()} disabled={phase === 'reading'}
                className="w-full py-3 border-2 border-dashed border-rule-bold font-mono text-xs uppercase tracking-wider text-ink hover:bg-ledgerbar disabled:cursor-wait disabled:opacity-60"
              >
                {phase === 'reading' ? 'Reading statement…' : 'Choose statement PDF'}
              </button>
              {error && <p className="text-xs text-debit">{error}</p>}
            </div>
          )}

          {(phase === 'review' || phase === 'saving') && (
            <>
              <div className="border border-rule bg-paper p-3 font-mono text-xs text-ink space-y-1">
                <Leader label="Outgoing payments on the statement" value={results.length} />
                <Leader label="Already in the app" value={entered.length + unsure.filter((r) => decisions.get(r.row.id) === 'link').length} />
                <Leader label="Missing — to add" value={toAdd.length} />
                {unsure.length > 0 && <Leader label="Asked you about" value={`${unsure.length - undecided.length} / ${unsure.length}`} />}
                {incoming > 0 && <p className="text-ink-soft">{incoming} incoming payment{incoming === 1 ? '' : 's'} ignored.</p>}
              </div>

              {unsure.length > 0 && (
                <Section title={`Possibly entered already (${unsure.length})`}>
                  {unsure.map((r, i) => {
                    const d = decisions.get(r.row.id);
                    return (
                      <Row key={r.row.id} row={r.row}>
                        <span className={`font-mono text-[10px] uppercase tracking-wider ${d ? 'text-ink-soft' : 'text-debit'}`}>
                          {d === 'link' ? 'Same as entered' : d === 'add' ? 'Will add' : d === 'skip' ? 'Skipped' : 'Not decided'}
                        </span>
                        <button className="font-mono text-[10px] uppercase tracking-wider underline text-ink" onClick={() => { setAskingOne(true); setAsking(i); }}>
                          {d ? 'Change' : 'Decide'}
                        </button>
                      </Row>
                    );
                  })}
                </Section>
              )}

              <Section title={`Missing from the app (${missing.length})`}>
                {missing.length === 0 && <p className="py-2 text-xs text-ink-soft">Every purchase on the statement is already in the app.</p>}
                {missing.map((r) => (
                  <AddRow
                    key={r.row.id} result={r} tag={tagOf(r)}
                    checked={selected.has(r.row.id)} onCheck={() => setSelected((s) => toggle(s, r.row.id))}
                    categoryId={categoryOf.get(r.row.id) ?? ''} onCategory={(v) => setCategoryOf((m) => new Map(m).set(r.row.id, v))}
                    categories={categories} known={!!graph.resolve(bankText(r.row))}
                    remember={remember.has(r.row.id)} onRemember={() => setRemember((s) => toggle(s, r.row.id))}
                  />
                ))}
              </Section>

              {otherMissing.length > 0 && (
                <Section title={`Transfers, cash, fees & not spending (${otherMissing.length}) — not added unless ticked`}>
                  {otherMissing.map((r) => (
                    <AddRow
                      key={r.row.id} result={r} tag={tagOf(r)}
                      checked={selected.has(r.row.id)} onCheck={() => setSelected((s) => toggle(s, r.row.id))}
                      categoryId={categoryOf.get(r.row.id) ?? ''} onCategory={(v) => setCategoryOf((m) => new Map(m).set(r.row.id, v))}
                      categories={categories} known={!!graph.resolve(bankText(r.row))}
                      remember={remember.has(r.row.id)} onRemember={() => setRemember((s) => toggle(s, r.row.id))}
                    />
                  ))}
                </Section>
              )}

              <Section title={`Already in the app (${entered.length})`} collapsed>
                {entered.map((r) => {
                  const e = r.match!.expense;
                  const differs = Math.round(r.row.amount) !== e.amount;
                  return (
                    <div key={r.row.id} className="py-1">
                      <Row row={r.row}>
                        {differs && (
                          <label className="flex items-center gap-1 text-[11px] text-ink shrink-0">
                            <input type="checkbox" checked={useBankAmount.has(r.row.id)} onChange={() => setUseBankAmount((s) => toggle(s, r.row.id))} />
                            use bank amount
                          </label>
                        )}
                      </Row>
                      <div className="ml-[5.75rem] -mt-1 pb-1 space-y-0.5">
                        <p className="text-xs text-ink-soft truncate">
                          = {formatMKD(e.amount)} · {formatDate(e.date)}{e.description ? ` · ${e.description}` : ''}
                        </p>
                        <ReasonList reasons={r.match!.reasons} compact />
                      </div>
                    </div>
                  );
                })}
              </Section>

              {cashEntries.length > 0 && (
                <Section title={`In the app but not on the statement (${cashEntries.length}) — probably cash`} collapsed>
                  {cashEntries.map((e) => (
                    <div key={e.id} className="flex items-baseline gap-3 py-1.5 text-xs">
                      <span className="font-mono text-ink-soft w-20 shrink-0">{formatDate(e.date)}</span>
                      <span className="flex-1 truncate text-ink">{e.description || getCategoryById(e.categoryId)?.name}</span>
                      <span className="font-mono text-ink">{formatMKD(e.amount)}</span>
                    </div>
                  ))}
                </Section>
              )}

              {error && <p className="text-xs text-debit">{error}</p>}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                {undecided.length > 0 && (
                  <button className="font-mono text-[11px] text-debit underline" onClick={() => { setAskingOne(false); setAsking(unsure.indexOf(undecided[0])); }}>
                    Decide {undecided.length} unsure first
                  </button>
                )}
                {undecided.length === 0 && needCategory.length > 0 && (
                  <span className="text-[11px] text-debit">{needCategory.length} ticked row{needCategory.length === 1 ? '' : 's'} need a category.</span>
                )}
                <button
                  onClick={save}
                  disabled={phase === 'saving' || undecided.length > 0 || needCategory.length > 0}
                  className="px-4 py-2.5 bg-ink text-paper font-mono text-xs uppercase tracking-wider rounded-md hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {phase === 'saving' ? 'Saving…' : `Add ${toAdd.length} & finish`}
                </button>
              </div>
            </>
          )}

          {phase === 'done' && (
            <div className="space-y-4">
              <p className="text-sm text-credit">{summary}</p>
              <button onClick={onClose} className="px-4 py-2.5 bg-ink text-paper font-mono text-xs uppercase tracking-wider rounded-md hover:bg-black">Close</button>
            </div>
          )}
        </div>
      </Modal>

      {current && current.match && (
        <DuplicateCheckDialog
          question="Is this bank payment the same as what's already entered?"
          progress={askingOne ? undefined : `${asking! + 1} of ${unsure.length}`}
          reasons={current.match.reasons}
          left={{ label: 'Bank statement', date: current.row.date, amount: current.row.amount, description: bankText(current.row) }}
          right={{
            label: 'Already in the app',
            date: current.match.expense.date,
            amount: current.match.expense.amount,
            description: current.match.expense.description,
            note: [getCategoryById(current.match.expense.categoryId)?.name, current.match.expense.createdByName && `added by ${current.match.expense.createdByName}`]
              .filter(Boolean).join(' · ') || undefined,
          }}
          actions={[
            { label: 'Skip', onClick: () => decide(current.row.id, 'skip') },
            { label: 'Add as new', onClick: () => decide(current.row.id, 'add') },
            { label: 'Same item', onClick: () => decide(current.row.id, 'link'), primary: true },
          ]}
          onDismiss={() => setAsking(null)}
        />
      )}

      {confirmClose && (
        <ConfirmDialog
          message="Close without importing? Nothing has been added yet, and your answers for this statement will be lost."
          confirmLabel="Close" cancelLabel="Keep reviewing" variant="warning"
          onConfirm={onClose}
          onCancel={() => setConfirmClose(false)}
        />
      )}
    </>
  );
}

function Leader({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span>{label}</span>
      <span className="flex-1 border-b border-dotted border-rule-bold translate-y-[-3px]" />
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function Section({ title, children, collapsed = false }: { title: string; children: React.ReactNode; collapsed?: boolean }) {
  const [open, setOpen] = useState(!collapsed);
  return (
    <section>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-2 border-b-2 border-ink pb-1.5 text-left" aria-expanded={open}>
        <span className="font-mono text-[10px] text-ink-soft w-3">{open ? '▾' : '▸'}</span>
        <span className="eyebrow text-ink">{title}</span>
      </button>
      {open && <div className="divide-y divide-rule">{children}</div>}
    </section>
  );
}

function Row({ row, children }: { row: BankRow; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 py-2">
      <span className="font-mono text-xs text-ink-soft w-20 shrink-0">{formatDate(row.date)}</span>
      <span className="flex-1 min-w-0 text-xs text-ink truncate" title={bankText(row)}>{bankText(row) || '—'}</span>
      <span className="font-mono text-sm text-ink shrink-0 w-24 text-right">{formatMKD(row.amount)}</span>
      {children}
    </div>
  );
}

function AddRow({ result, tag, checked, onCheck, categoryId, onCategory, categories, known, remember, onRemember }: {
  result: RowResult;
  tag?: string;
  checked: boolean;
  onCheck: () => void;
  categoryId: string;
  onCategory: (v: string) => void;
  categories: { id?: string; name: string }[];
  known: boolean;
  remember: boolean;
  onRemember: () => void;
}) {
  return (
    <div className="py-2">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1">
        <input type="checkbox" checked={checked} onChange={onCheck} aria-label="Add this payment" />
        <span className="font-mono text-xs text-ink-soft w-20 shrink-0">{formatDate(result.row.date)}</span>
        <span className="flex-1 min-w-0 text-xs text-ink truncate" title={bankText(result.row)}>
          {bankText(result.row) || '—'}
          {tag && <span className="ml-1.5 eyebrow">{tag}</span>}
        </span>
        <span className="font-mono text-sm text-ink shrink-0 w-24 text-right">{formatMKD(result.row.amount)}</span>
        <select value={categoryId} onChange={(e) => onCategory(e.target.value)} className={`${select} ${checked && !categoryId ? 'border-debit' : ''}`}>
          <option value="">Category…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {checked && !known && categoryId && (
        <label className="ml-6 mt-1 flex items-center gap-1.5 text-[11px] text-ink-soft">
          <input type="checkbox" checked={remember} onChange={onRemember} />
          Remember this shop for next time
        </label>
      )}
    </div>
  );
}
