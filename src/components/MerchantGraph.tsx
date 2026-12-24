import { useRef, useState } from 'react';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { PastEntries } from './PastEntries';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { isGraphFile, toGraphFile } from '@/utils/graph';
import { merchantKey } from '@/utils/merchant';
import type { Category, KgNode } from '@/db/types';

interface MerchantGraphProps {
  onClose: () => void;
}

const input = 'px-2.5 py-1.5 text-sm border border-rule rounded-md focus:outline-none focus:ring-2 focus:ring-ink focus:border-transparent bg-white';
const select = 'text-xs border border-rule rounded-md px-1.5 py-1 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-ink max-w-[11rem]';
const smallBtn = 'px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider border border-rule-bold rounded-md text-ink hover:bg-ledgerbar transition-colors';
const darkBtn = 'px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider bg-ink text-paper rounded-md hover:bg-black transition-colors';

type Pending =
  | { kind: 'move'; message: string; shopIds: string[]; categoryId: string }
  | { kind: 'merge'; from: KgNode; into: KgNode }
  | { kind: 'delete'; node: KgNode };

export function MerchantGraph({ onClose }: MerchantGraphProps) {
  const { categories, getCategoryById } = useCategories();
  const kg = useKnowledgeGraph();
  const { graph } = kg;
  const fileInput = useRef<HTMLInputElement>(null);

  const [test, setTest] = useState('');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<'shop' | 'chain' | null>(null);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newChain, setNewChain] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState('');
  const [view, setView] = useState<'shops' | 'past'>('shops');

  const catName = (id?: string) => (id ? getCategoryById(id)?.name : undefined);

  // What the graph makes of the test text, explained.
  const testResult = (() => {
    if (!test.trim()) return null;
    const hit = graph.resolve(test);
    if (!hit) return 'No shop matches. Add an alias to a shop with a word from this text.';
    const parts = [`→ ${hit.shop.label}`];
    if (hit.chain) parts.push(`(chain ${hit.chain.label})`);
    parts.push(hit.categoryId ? `· ${catName(hit.categoryId) ?? 'deleted category'}${hit.via === 'chain' ? ', via the chain' : ''}` : '· no category');
    parts.push(`· matched "${hit.alias.label}"`);
    return parts.join(' ');
  })();

  const q = merchantKey(search);
  const matches = (shop: KgNode) =>
    !q || shop.key.includes(q) || graph.aliasesOf(shop.id).some((a) => a.key.includes(q)) || (graph.chainOf(shop.id)?.key.includes(q) ?? false);
  const visibleShops = graph.shops.filter(matches);
  const groups = [
    ...graph.chains
      .map((chain) => ({ chain, shops: visibleShops.filter((s) => graph.chainOf(s.id)?.id === chain.id) }))
      .filter((g) => !q || g.shops.length > 0 || g.chain.key.includes(q)),
    { chain: undefined, shops: visibleShops.filter((s) => !graph.chainOf(s.id)) },
  ];

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!merchantKey(newName)) return;
    if (adding === 'chain') await kg.createChain(newName, newCategory || undefined);
    else await kg.createShop(newName, { categoryId: newCategory || undefined, chainId: newChain || undefined });
    setAdding(null);
    setNewName('');
    setNewCategory('');
    setNewChain('');
  }

  // Changes a node's category, then offers to move the past expenses of the shops that follow it.
  async function changeCategory(node: KgNode, categoryId: string) {
    const followers = kg.shopsFollowing(node.id);
    await kg.setCategory(node.id, categoryId || null);
    const effective = categoryId || (node.type === 'shop' ? graph.ownCategory(graph.chainOf(node.id)?.id ?? '') : undefined);
    if (!effective || followers.length === 0) return;
    const count = await kg.countExpensesOfShops(followers);
    if (count === 0) return;
    setPending({
      kind: 'move',
      shopIds: followers,
      categoryId: effective,
      message: `Move ${count} past expense${count === 1 ? '' : 's'} from ${node.label} to ${catName(effective)} too?`,
    });
  }

  async function confirmPending() {
    if (!pending) return;
    setPending(null);
    if (pending.kind === 'move') {
      const moved = await kg.moveExpensesOfShops(pending.shopIds, pending.categoryId);
      setNotice(`Moved ${moved} expense${moved === 1 ? '' : 's'}.`);
    } else if (pending.kind === 'merge') {
      await kg.mergeShops(pending.from.id, pending.into.id);
      setExpanded(pending.into.id);
    } else {
      await kg.deleteNode(pending.node.id);
    }
  }

  function exportFile() {
    const data = toGraphFile(graph, catName);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `shops-and-rules-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!isGraphFile(parsed)) { setNotice('That file is not a shops & rules file.'); return; }
      const result = await kg.importGraphFile(parsed, categories);
      setNotice(
        `Imported ${result.chains} chains, ${result.shops} shops, ${result.aliases} aliases.` +
          (result.unknownCategories.length ? ` Unknown categories skipped: ${result.unknownCategories.join(', ')}.` : ''),
      );
    } catch {
      setNotice('Could not read that file.');
    }
  }

  const pendingMessage = !pending ? '' :
    pending.kind === 'move' ? pending.message :
    pending.kind === 'merge'
      ? `Merge "${pending.from.label}" into "${pending.into.label}"? Its aliases and past expenses move over and "${pending.from.label}" is deleted.`
      : pending.node.type === 'chain'
        ? `Delete chain "${pending.node.label}"? Its shops stay, without a chain.`
        : `Delete "${pending.node.label}" and its aliases? Past expenses keep their category.`;

  return (
    <>
      <Modal title={view === 'past' ? 'Match past entries' : 'Shops & rules'} onClose={onClose} maxWidth="max-w-2xl">
        {view === 'past' ? (
          <PastEntries kg={kg} categories={categories} onBack={() => setView('shops')} />
        ) : (
        <div className="p-5 space-y-5">
          <div>
            <label className="eyebrow block mb-1.5">Test a bank description</label>
            <input
              value={test} onChange={(e) => setTest(e.target.value)}
              placeholder="e.g. POS 4321 TINEX MARKET 05 SKOPJE"
              className={`${input} w-full font-mono text-xs`}
            />
            {testResult && <p className="mt-1.5 font-mono text-xs text-ink">{testResult}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shops…" className={`${input} flex-1 min-w-[10rem]`} />
            <button className={smallBtn} onClick={() => setAdding(adding === 'shop' ? null : 'shop')}>+ Shop</button>
            <button className={smallBtn} onClick={() => setAdding(adding === 'chain' ? null : 'chain')}>+ Chain</button>
            <button className={smallBtn} onClick={() => fileInput.current?.click()}>Import</button>
            <button className={smallBtn} onClick={exportFile} disabled={graph.shops.length === 0}>Export</button>
            <button className={smallBtn} onClick={() => setView('past')} disabled={graph.shops.length === 0}>Match past entries</button>
            <input ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} className="hidden" />
          </div>

          {adding && (
            <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2 border border-rule bg-paper p-3">
              <input
                autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={200}
                placeholder={adding === 'chain' ? 'Chain name, e.g. Tinex' : 'Shop name, e.g. Tinex Aerodrom'}
                className={`${input} flex-1 min-w-[10rem]`}
              />
              <CategorySelect categories={categories} value={newCategory} onChange={setNewCategory} emptyLabel="No category" />
              {adding === 'shop' && (
                <select value={newChain} onChange={(e) => setNewChain(e.target.value)} className={select}>
                  <option value="">No chain</option>
                  {graph.chains.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              )}
              <button type="submit" className={darkBtn}>Add</button>
            </form>
          )}

          {notice && <p className="text-xs text-credit">{notice}</p>}

          {kg.loading ? (
            <p className="text-sm text-ink-soft">Loading…</p>
          ) : graph.shops.length === 0 && graph.chains.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No shops yet. They are added when you scan receipts or import a bank statement, or you can add them here.
            </p>
          ) : (
            <div className="space-y-5">
              {groups.map(({ chain, shops }) => (
                (chain || shops.length > 0) && (
                  <section key={chain?.id ?? 'none'}>
                    <div className="flex items-center gap-2 border-b-2 border-ink pb-1.5 mb-1">
                      {chain ? (
                        <>
                          <EditableLabel node={chain} onRename={(label) => kg.renameNode(chain.id, label)} className="font-semibold text-sm text-ink" />
                          <span className="eyebrow">chain</span>
                          <span className="ml-auto" />
                          <CategorySelect
                            categories={categories} value={graph.ownCategory(chain.id) ?? ''} emptyLabel="No category"
                            onChange={(v) => changeCategory(chain, v)}
                          />
                          <IconButton title="Delete chain" onClick={() => setPending({ kind: 'delete', node: chain })} />
                        </>
                      ) : (
                        <span className="eyebrow">No chain</span>
                      )}
                    </div>
                    <ul className="divide-y divide-rule">
                      {shops.map((shop) => (
                        <ShopRow
                          key={shop.id} shop={shop} expanded={expanded === shop.id}
                          onToggle={() => setExpanded(expanded === shop.id ? null : shop.id)}
                          categories={categories} kg={kg}
                          onCategory={(v) => changeCategory(shop, v)}
                          onMerge={(into) => setPending({ kind: 'merge', from: shop, into })}
                          onDelete={() => setPending({ kind: 'delete', node: shop })}
                        />
                      ))}
                      {shops.length === 0 && <li className="py-2 text-xs text-ink-soft">No shops in this chain yet.</li>}
                    </ul>
                  </section>
                )
              ))}
            </div>
          )}
        </div>
        )}
      </Modal>

      {pending && (
        <ConfirmDialog
          message={pendingMessage}
          confirmLabel={pending.kind === 'move' ? 'Move them' : pending.kind === 'merge' ? 'Merge' : 'Delete'}
          cancelLabel={pending.kind === 'move' ? 'Only new ones' : 'Cancel'}
          variant={pending.kind === 'delete' ? 'danger' : 'warning'}
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  );
}

function ShopRow({ shop, expanded, onToggle, categories, kg, onCategory, onMerge, onDelete }: {
  shop: KgNode;
  expanded: boolean;
  onToggle: () => void;
  categories: Category[];
  kg: ReturnType<typeof useKnowledgeGraph>;
  onCategory: (categoryId: string) => void;
  onMerge: (into: KgNode) => void;
  onDelete: () => void;
}) {
  const { graph } = kg;
  const [alias, setAlias] = useState('');
  const aliases = graph.aliasesOf(shop.id);
  const chain = graph.chainOf(shop.id);
  const inherited = chain ? graph.ownCategory(chain.id) : undefined;
  const inheritedName = inherited ? categories.find((c) => c.id === inherited)?.name : undefined;

  async function addAlias(e: React.FormEvent) {
    e.preventDefault();
    if (await kg.addAlias(shop.id, alias)) setAlias('');
  }

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
        <button onClick={onToggle} className="flex-1 min-w-0 text-left flex items-baseline gap-2" aria-expanded={expanded}>
          <span className="font-mono text-[10px] text-ink-soft w-3">{expanded ? '▾' : '▸'}</span>
          <span className="text-sm text-ink truncate">{shop.label}</span>
          <span className="font-mono text-[10px] text-ink-soft shrink-0">{aliases.length} alias{aliases.length === 1 ? '' : 'es'}</span>
          {shop.notSpending && <span className="eyebrow shrink-0">not spending</span>}
        </button>
        <CategorySelect
          categories={categories} value={graph.ownCategory(shop.id) ?? ''} onChange={onCategory}
          emptyLabel={inheritedName ? `From chain: ${inheritedName}` : 'No category'}
        />
      </div>

      {expanded && (
        <div className="ml-5 mt-2 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {aliases.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1 border border-rule bg-paper pl-2 pr-1 py-0.5 font-mono text-[11px] text-ink">
                {a.label}
                <button onClick={() => kg.removeAlias(a.id)} title="Remove alias" className="px-1 text-ink-soft hover:text-debit">×</button>
              </span>
            ))}
            {aliases.length === 0 && <span className="text-xs text-debit">No aliases: nothing will match this shop.</span>}
          </div>
          <form onSubmit={addAlias} className="flex gap-2">
            <input
              value={alias} onChange={(e) => setAlias(e.target.value)} maxLength={200}
              placeholder="Add text that identifies this shop, e.g. TINEX MARKET"
              className={`${input} flex-1 font-mono text-xs`}
            />
            <button type="submit" className={smallBtn}>Add</button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">Chain</span>
            <select value={chain?.id ?? ''} onChange={(e) => kg.setChain(shop.id, e.target.value || null)} className={select}>
              <option value="">No chain</option>
              {graph.chains.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <span className="eyebrow ml-2">Name</span>
            <EditableLabel node={shop} onRename={(label) => kg.renameNode(shop.id, label)} className="text-sm text-ink" />
          </div>
          <label className="flex items-start gap-2 text-xs text-ink">
            <input type="checkbox" className="mt-0.5" checked={!!shop.notSpending} onChange={(e) => kg.setNotSpending(shop.id, e.target.checked)} />
            <span>
              Not spending <span className="text-ink-soft">(investments, savings): bank imports leave these payments unticked.</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value="" className={select}
              onChange={(e) => { const into = graph.nodes.get(e.target.value); if (into) onMerge(into); }}
            >
              <option value="">Merge into…</option>
              {graph.shops.filter((s) => s.id !== shop.id).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <button onClick={onDelete} className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-debit hover:bg-debit/10 rounded-md transition-colors">
              Delete shop
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function CategorySelect({ categories, value, onChange, emptyLabel }: {
  categories: Category[];
  value: string;
  onChange: (categoryId: string) => void;
  emptyLabel: string;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={select}>
      <option value="">{emptyLabel}</option>
      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}

// A label that turns into an input on click; Enter saves, Escape cancels.
function EditableLabel({ node, onRename, className }: { node: KgNode; onRename: (label: string) => void; className: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(node.label);
  if (!editing) {
    return (
      <button onClick={() => { setValue(node.label); setEditing(true); }} className={`${className} hover:underline decoration-dotted text-left truncate`} title="Rename">
        {node.label}
      </button>
    );
  }
  const save = () => {
    setEditing(false);
    if (value.trim() && value.trim() !== node.label) onRename(value);
  };
  return (
    <input
      autoFocus value={value} onChange={(e) => setValue(e.target.value)} maxLength={200}
      onBlur={save}
      onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
      className={`${input} py-0.5`}
    />
  );
}

function IconButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={title} className="w-7 h-7 flex items-center justify-center rounded-md text-ink-soft hover:text-debit hover:bg-debit/10 transition-colors">
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </button>
  );
}
