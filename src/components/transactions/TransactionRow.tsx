import type { ReactNode } from 'react';
import type { Expense, ExtraIncome, Transfer } from '@/db/types';
import { SignedAmount } from '@/components/entries/SignedAmount';
import { useHouseholdData } from '@/context/householdDataContext';
import { PAY_INCOME_CATEGORY } from '@/config/categories';
import { accountNameOf as accountName } from '@/utils/accounts';
import { firstName, formatShortDate } from '@/utils/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { KIND_NOTE } from '@/components/entries/kindNote';
import { t } from '@/i18n/t';

/** Column widths, shared by the header and every row (wide screens only). */
export const TRANSACTION_COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_8.5rem] lg:gap-4';

const join = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(', ');

// A row on the Transactions screen: in columns on wide screens (category,
// shop, description, amount), stacked on phones. Each opens its details.
// `compact` keeps the stacked layout at any width, for narrow sheets.
function Row({ icon, title, detail, phoneTitle = title, phoneDetail = detail, shop, description, amount, onOpen, compact = false }: {
  icon: ReactNode;
  title: string;
  detail: string;
  phoneTitle?: string;
  phoneDetail?: string;
  shop?: string;
  description?: string;
  amount: ReactNode;
  onOpen?: () => void;
  compact?: boolean;
}) {
  const cells = compact ? (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {icon}
        <span className="min-w-0">
          <span className="block truncate font-medium text-fg">{phoneTitle}</span>
          <span className="block truncate text-xs text-fg-muted">{phoneDetail}</span>
        </span>
      </span>
      {amount}
    </>
  ) : (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {icon}
        <span className="min-w-0">
          <span className="block truncate font-medium text-fg">
            <span className="lg:hidden">{phoneTitle}</span>
            <span className="hidden lg:inline">{title}</span>
          </span>
          <span className="block truncate text-xs text-fg-muted">
            <span className="lg:hidden">{phoneDetail}</span>
            <span className="hidden lg:inline">{detail}</span>
          </span>
        </span>
      </span>
      <span className="hidden truncate text-sm text-fg lg:block">{shop ?? <span className="text-fg-muted">—</span>}</span>
      <span className="hidden truncate text-sm text-fg-muted lg:block">{description}</span>
      {amount}
    </>
  );
  const layout = `flex w-full items-center gap-3 rounded-control px-2 py-2 text-left ${compact ? '' : `${TRANSACTION_COLUMNS} lg:items-center`}`;
  return onOpen
    ? <button type="button" onClick={onOpen} className={`${layout} transition-colors hover:bg-raised`}>{cells}</button>
    : <div className={layout}>{cells}</div>;
}

/** An entry: spending, savings or an investment. */
export function TransactionRow({ entry, showDate = false, onOpen }: { entry: Expense; showDate?: boolean; onOpen: (e: Expense) => void }) {
  const { categoryName, graph, kindOf, accounts } = useHouseholdData();
  const category = categoryName(entry.categoryId);
  const kind = kindOf(entry);
  const shop = entry.shopId ? graph.nodes.get(entry.shopId)?.label : graph.resolve(entry.description)?.shop.label;
  const account = entry.accountId ? accounts.find((a) => a.id === entry.accountId)?.name : undefined;
  const who = account ?? firstName(entry.createdByName);
  const note = KIND_NOTE[kind];
  const meta = join([showDate && formatShortDate(entry.date), note && t(note), who && t('by {name}', { name: who })]);
  return (
    <Row
      icon={<CategoryIcon name={category} />} title={category} detail={meta}
      phoneTitle={entry.description || category} phoneDetail={join([entry.description && category, meta])}
      shop={shop} description={entry.description}
      amount={<SignedAmount kind={kind} amount={entry.amount} original={entry.original} />}
      onOpen={() => onOpen(entry)}
    />
  );
}

/** Income added on top of pay. */
export function IncomeTransactionRow({ extra, date, showDate = false, compact, onOpen }: { extra: ExtraIncome; date: string; showDate?: boolean; compact?: boolean; onOpen: () => void }) {
  const { incomeCategoryName, accounts } = useHouseholdData();
  const category = incomeCategoryName(extra.categoryId);
  const note = extra.note && extra.note !== category ? extra.note : undefined;
  const into = t('into {account}', { account: accountName(accounts, extra.accountId) });
  return (
    <Row
      icon={<CategoryIcon name={category} />} title={category}
      detail={join([showDate && formatShortDate(date), into])} phoneDetail={join([showDate && formatShortDate(date), note, into])}
      description={note} compact={compact} onOpen={onOpen}
      amount={<SignedAmount kind="income" amount={extra.amount} original={extra.original} />}
    />
  );
}

/** A month's pay into one account, or into the household as one sum. */
export function PayTransactionRow({ amount, accountId, date, showDate = false, compact, onOpen }: { amount: number; accountId?: string; date: string; showDate?: boolean; compact?: boolean; onOpen: () => void }) {
  const { incomeCategoryName, accounts } = useHouseholdData();
  const category = incomeCategoryName(PAY_INCOME_CATEGORY);
  return (
    <Row
      icon={<CategoryIcon name={category} />} title={category}
      detail={join([showDate && formatShortDate(date), t('Monthly pay'), t('into {account}', { account: accountName(accounts, accountId) })])}
      description={t('Monthly pay')} compact={compact} onOpen={onOpen}
      amount={<SignedAmount kind="income" amount={amount} />}
    />
  );
}

/** Money moved between the household's own accounts. */
export function TransferTransactionRow({ transfer, showDate = false, onOpen }: { transfer: Transfer; showDate?: boolean; onOpen: () => void }) {
  const { accounts } = useHouseholdData();
  const route = `${accountName(accounts, transfer.fromAccountId)} → ${accountName(accounts, transfer.toAccountId)}`;
  return (
    <Row
      icon={(
        <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-transfer/15 text-transfer">
          <Icon name="transfer" className="size-4.5" />
        </span>
      )}
      title={t('Transfer')} detail={join([showDate && formatShortDate(transfer.date), route])}
      phoneDetail={join([showDate && formatShortDate(transfer.date), route, transfer.note])}
      description={transfer.note} onOpen={onOpen}
      amount={<SignedAmount kind="transfer" amount={transfer.amount} original={transfer.original} />}
    />
  );
}
