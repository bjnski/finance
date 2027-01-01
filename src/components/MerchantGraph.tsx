import { useRef, useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { ConfirmDialog } from './ConfirmDialog';
import { PastEntries } from './PastEntries';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { inputClass, inputSmClass, labelClass, selectSmClass } from './ui/field';
import { useCategories } from '@/hooks/useCategories';
import { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { aliasId, isGraphFile, toGraphFile } from '@/utils/graph';
import { merchantKey } from '@/utils/merchant';
import type { Category, KgNode } from '@/db/types';
import { richText } from './ui/richText';
import { t, tn } from '@/i18n/t';

interface MerchantGraphProps {
  startOn?: 'shops' | 'past';
}

const select = `${selectSmClass} max-w-44`;

type Pending =
  | { kind: 'move'; message: string; shopIds: string[]; categoryId: string }
  | { kind: 'merge'; from: KgNode; into: KgNode }
  | { kind: 'delete'; node: KgNode };

export function MerchantGraph({ startOn = 'shops' }: MerchantGraphProps) {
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
  const [view, setView] = useState<'shops' | 'past'>(startOn);

  const catName = (id?: string) => (id ? getCategoryById(id)?.name : undefined);

  // What the graph makes of the test text, explained.
  const testResult = (() => {
    if (!test.trim()) return null;
    const hit = graph.resolve(test);
    if (!hit) return t('No shop matches. Add an alias to a shop with a word from this text.');
    const parts = [`→ ${hit.shop.label}`];
    if (hit.chain) parts.push(t('(chain {chain})', { chain: hit.chain.label }));
    const category = hit.categoryId ? catName(hit.categoryId) ?? t('deleted category') : '';
    parts.push(!hit.categoryId ? t('· no category') : hit.via === 'chain' ? t('· {category}, via the chain', { category }) : `· ${category}`);
    parts.push(t('· matched "{alias}"', { alias: hit.alias.label }));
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
      message: tn(count, 'Move {n} past expense from {shop} to {category} too?', 'Move {n} past expenses from {shop} to {category} too?', {
        shop: node.label, category: catName(effective) ?? '',
      }),
    });
  }

  async function confirmPending() {
    if (!pending) return;
    setPending(null);
    if (pending.kind === 'move') {
      const moved = await kg.moveExpensesOfShops(pending.shopIds, pending.categoryId);
      setNotice(tn(moved, 'Moved {n} expense.', 'Moved {n} expenses.'));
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
      if (!isGraphFile(parsed)) { setNotice(t('That file is not a shops & rules file.')); return; }
      const result = await kg.importGraphFile(parsed, categories);
      const imported = t('Imported {chains} chains, {shops} shops, {aliases} aliases.', { chains: result.chains, shops: result.shops, aliases: result.aliases });
      setNotice(result.unknownCategories.length
        ? `${imported} ${t('Unknown categories skipped: {names}.', { names: result.unknownCategories.join(', ') })}`
        : imported);
    } catch {
      setNotice(t('Couldn’t read that file.'));
    }
  }

  const pendingMessage = !pending ? '' :
    pending.kind === 'move' ? pending.message :
    pending.kind === 'merge'
      ? t('Merge "{from}" into "{into}"? Its aliases and past expenses move over and "{from}" is deleted.', { from: pending.from.label, into: pending.into.label })
      : pending.node.type === 'chain'
        ? t('Delete chain "{name}"? Its shops stay, without a chain.', { name: pending.node.label })
        : t('Delete "{name}" and its aliases? Past expenses keep their category.', { name: pending.node.label });

  return (
    <>
      <ToolPage title={view === 'past' ? t('Match past entries') : t('Shops & rules')} width="max-w-3xl">
        {view === 'past' ? (
          <PastEntries kg={kg} categories={categories} onBack={() => setView('shops')} />
        ) : (
        <div className="space-y-5 p-5 sm:p-5">
          <div>
            <label htmlFor="kg-test" className={labelClass}>{t('Test a bank description')}</label>
            <input
              id="kg-test" value={test} onChange={(e) => setTest(e.target.value)}
              placeholder={t('e.g. POS 4321 TINEX MARKET 05 SKOPJE')}
              className={inputClass}
            />
            {testResult && <p className="mt-1.5 fig text-xs text-fg">{testResult}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('Search shops…')} aria-label={t('Search shops')} className={`${inputClass} min-w-40 flex-1 w-auto`} />
            <Button size="sm" variant="secondary" onClick={() => setAdding(adding === 'shop' ? null : 'shop')}>{t('+ Shop')}</Button>
            <Button size="sm" variant="secondary" onClick={() => setAdding(adding === 'chain' ? null : 'chain')}>{t('+ Chain')}</Button>
            <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>{t('Import')}</Button>
            <Button size="sm" variant="secondary" onClick={exportFile} disabled={graph.shops.length === 0}>{t('Export')}</Button>
            <Button size="sm" variant="secondary" onClick={() => setView('past')} disabled={graph.shops.length === 0}>{t('Match past entries')}</Button>
            <input ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} className="hidden" />
          </div>

          {adding && (
            <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2 rounded-control bg-raised/60 p-3">
              <input
                autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={200}
                placeholder={adding === 'chain' ? t('Chain name, e.g. Tinex') : t('Shop name, e.g. Tinex Aerodrom')}
                className={`${inputSmClass} min-w-40 flex-1 w-auto`}
              />
              <CategorySelect categories={categories} value={newCategory} onChange={setNewCategory} emptyLabel={t('No category')} />
              {adding === 'shop' && (
                <select value={newChain} onChange={(e) => setNewChain(e.target.value)} className={select}>
                  <option value="">{t('No chain')}</option>
                  {graph.chains.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              )}
              <Button type="submit" size="sm">{t('Add')}</Button>
            </form>
          )}

          {notice && <p className="text-xs text-success">{notice}</p>}

          {kg.loading ? (
            <p className="text-sm text-fg-muted">{t('Loading…')}</p>
          ) : graph.shops.length === 0 && graph.chains.length === 0 ? (
            <p className="text-sm text-fg-muted">
              {t('No shops yet. They are added when you import a bank statement, or you can add them here.')}
            </p>
          ) : (
            <div className="space-y-5">
              {groups.map(({ chain, shops }) => (
                (chain || shops.length > 0) && (
                  <section key={chain?.id ?? 'none'}>
                    <div className="mb-1 flex items-center gap-2 border-b border-line-strong pb-2">
                      {chain ? (
                        <>
                          <EditableLabel node={chain} onRename={(label) => kg.renameNode(chain.id, label)} className="font-semibold text-sm text-fg" />
                          <span className="eyebrow">{t('chain')}</span>
                          <span className="ml-auto" />
                          <CategorySelect
                            categories={categories} value={graph.ownCategory(chain.id) ?? ''} emptyLabel={t('No category')}
                            onChange={(v) => changeCategory(chain, v)}
                          />
                          <DeleteButton title={t('Delete chain')} onClick={() => setPending({ kind: 'delete', node: chain })} />
                        </>
                      ) : (
                        <span className="eyebrow">{t('No chain')}</span>
                      )}
                    </div>
                    <ul className="divide-y divide-line">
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
                      {shops.length === 0 && <li className="py-2 text-xs text-fg-muted">{t('No shops in this chain yet.')}</li>}
                    </ul>
                  </section>
                )
              ))}
            </div>
          )}
        </div>
        )}
      </ToolPage>

      {pending && (
        <ConfirmDialog
          message={pendingMessage}
          confirmLabel={pending.kind === 'move' ? t('Move them') : pending.kind === 'merge' ? t('Merge') : t('Delete')}
          cancelLabel={pending.kind === 'move' ? t('Only new ones') : t('Cancel')}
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
  const [aliasNote, setAliasNote] = useState('');
  const aliases = graph.aliasesOf(shop.id);
  const chain = graph.chainOf(shop.id);
  const inherited = chain ? graph.ownCategory(chain.id) : undefined;
  const inheritedName = inherited ? categories.find((c) => c.id === inherited)?.name : undefined;

  async function addAlias(e: React.FormEvent) {
    e.preventDefault();
    const text = alias.trim();
    const key = merchantKey(text);
    if (!key) return;
    // Aliases compare without capitals, punctuation or Cyrillic vs Latin, so
    // "ЧЕЛИК" and "челик" are one alias: say so rather than swap one for the other.
    const same = graph.nodes.get(aliasId(key));
    const owner = same ? graph.shopOfAlias(same.id) : undefined;
    if (same && owner?.id === shop.id) {
      setAliasNote(t('“{text}” is already covered by “{alias}”: aliases ignore capitals, punctuation, and Cyrillic or Latin letters.', { text, alias: same.label }));
      setAlias('');
      return;
    }
    if (await kg.addAlias(shop.id, text)) {
      setAlias('');
      setAliasNote(owner ? t('“{text}” was an alias of {shop}; it now means {here}.', { text, shop: owner.label, here: shop.label }) : '');
    }
  }

  return (
    <li className="-mx-2 rounded-control px-2 py-2 transition-colors hover:bg-hover">
      <div className="flex items-center gap-2">
        <button onClick={onToggle} className="flex-1 min-w-0 text-left flex items-baseline gap-2" aria-expanded={expanded}>
          <span className="text-xs text-fg-muted w-3">{expanded ? '▾' : '▸'}</span>
          <span className="text-sm text-fg truncate">{shop.label}</span>
          <span className="text-xs text-fg-muted shrink-0">{tn(aliases.length, '{n} alias', '{n} aliases')}</span>
          {shop.notSpending && <span className="eyebrow shrink-0">{t('not spending')}</span>}
        </button>
        <CategorySelect
          categories={categories} value={graph.ownCategory(shop.id) ?? ''} onChange={onCategory}
          emptyLabel={inheritedName ? t('From chain: {category}', { category: inheritedName }) : t('No category')}
        />
      </div>

      {expanded && (
        <div className="ml-5 mt-2 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {aliases.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1 rounded-full bg-raised py-0.5 pl-2.5 pr-1 text-xs text-fg">
                {a.label}
                <button onClick={() => kg.removeAlias(a.id)} title={t('Remove alias')} className="px-1 text-fg-muted hover:text-danger">×</button>
              </span>
            ))}
            {aliases.length === 0 && <span className="text-xs text-danger">{t('No aliases: nothing will match this shop.')}</span>}
          </div>
          <form onSubmit={addAlias} className="flex gap-2">
            <input
              value={alias} onChange={(e) => setAlias(e.target.value)} maxLength={200}
              placeholder={t('Add text that identifies this shop, e.g. TINEX MARKET')}
              className={`${inputSmClass} flex-1`}
            />
            <Button type="submit" size="sm" variant="secondary">{t('Add')}</Button>
          </form>
          {aliasNote && <p role="status" className="text-xs text-fg-muted">{aliasNote}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">{t('Chain')}</span>
            <select value={chain?.id ?? ''} onChange={(e) => kg.setChain(shop.id, e.target.value || null)} className={select}>
              <option value="">{t('No chain')}</option>
              {graph.chains.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <span className="eyebrow ml-2">{t('Name')}</span>
            <EditableLabel node={shop} onRename={(label) => kg.renameNode(shop.id, label)} className="text-sm text-fg" />
          </div>
          <label className="flex items-start gap-2 text-xs text-fg">
            <input type="checkbox" className="mt-0.5" checked={!!shop.notSpending} onChange={(e) => kg.setNotSpending(shop.id, e.target.checked)} />
            <span>
              {richText(t('Not spending {details}'), {
                details: <span className="text-fg-muted">{t('(investments, savings): bank imports leave these payments unticked.')}</span>,
              })}
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value="" className={select}
              onChange={(e) => { const into = graph.nodes.get(e.target.value); if (into) onMerge(into); }}
            >
              <option value="">{t('Merge into…')}</option>
              {graph.shops.filter((s) => s.id !== shop.id).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <button onClick={onDelete} className="rounded-lg px-2.5 py-1 text-xs text-danger transition-colors hover:bg-danger/10">
              {t('Delete shop')}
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
      <button onClick={() => { setValue(node.label); setEditing(true); }} className={`${className} hover:underline decoration-dotted text-left truncate`} title={t('Rename')}>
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
      className={`${inputSmClass} h-7`}
    />
  );
}

function DeleteButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={title} aria-label={title} className="flex size-7 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-danger/10 hover:text-danger">
      <Icon name="trash" className="size-3.5" />
    </button>
  );
}
