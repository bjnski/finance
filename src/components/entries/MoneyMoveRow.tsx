import type { Account, ExtraIncome, Transfer } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { SHARED_NAME } from '@/utils/accounts';
import { formatShortDate } from '@/utils/format';
import { SignedAmount } from './SignedAmount';

const accountName = (accounts: readonly Account[], id: string | undefined) => accounts.find((a) => a.id === id)?.name ?? SHARED_NAME;

/** The same footprint as an entry row, for lists that mix them. */
const ROW = 'flex w-full items-center gap-3 px-2 py-2.5';

/** Income added on top of pay: its category as the title, then the date, what it was and where it went; the amount in green. */
export function IncomeRow({ extra, accounts }: { extra: ExtraIncome; accounts: readonly Account[] }) {
  const { incomeCategoryName } = useHouseholdData();
  const category = incomeCategoryName(extra.categoryId);
  const detail = [
    extra.date ? formatShortDate(extra.date) : null,
    extra.note && extra.note !== category ? extra.note : null,
    extra.accountId ? `into ${accountName(accounts, extra.accountId)}` : null,
  ].filter(Boolean).join(', ');
  return (
    <div className={ROW}>
      <CategoryIcon name={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{category}</span>
        <span className="block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <SignedAmount kind="income" amount={extra.amount} original={extra.original} />
    </div>
  );
}

/** Money moved between two of the household's accounts, titled "Transfer", in blue. */
export function TransferRow({ transfer, accounts }: { transfer: Transfer; accounts: readonly Account[] }) {
  const route = `${accountName(accounts, transfer.fromAccountId)} → ${accountName(accounts, transfer.toAccountId)}`;
  const detail = [formatShortDate(transfer.date), route, transfer.note].filter(Boolean).join(', ');
  return (
    <div className={ROW}>
      <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-transfer/15 text-transfer">
        <Icon name="transfer" className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">Transfer</span>
        <span className="block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <SignedAmount kind="transfer" amount={transfer.amount} original={transfer.original} />
    </div>
  );
}
