import type { Account, ExtraIncome, Transfer } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { accountNameOf as accountName } from '@/utils/accounts';
import { formatShortDate } from '@/utils/format';
import { SignedAmount } from './SignedAmount';
import { t } from '@/i18n/t';

/** The same footprint as an entry row, for lists that mix them; each opens its details. */
const ROW = 'flex w-full items-center gap-3 rounded-control px-2 py-2 text-left transition-colors hover:bg-raised';

/** Income added on top of pay: its category as the title, then the date, what it was and where it went; the amount in green. */
export function IncomeRow({ extra, accounts, onOpen }: { extra: ExtraIncome; accounts: readonly Account[]; onOpen: () => void }) {
  const { incomeCategoryName, incomeNote } = useHouseholdData();
  const category = incomeCategoryName(extra.categoryId);
  const detail = [
    extra.date ? formatShortDate(extra.date) : null,
    incomeNote(extra) ?? null,
    extra.accountId ? t('into {account}', { account: accountName(accounts, extra.accountId) }) : null,
  ].filter(Boolean).join(', ');
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <CategoryIcon name={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{category}</span>
        <span className="block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <SignedAmount kind="income" amount={extra.amount} original={extra.original} />
    </button>
  );
}

/** Money moved between two of the household's accounts, titled "Transfer", in blue. */
export function TransferRow({ transfer, accounts, onOpen }: { transfer: Transfer; accounts: readonly Account[]; onOpen: () => void }) {
  const route = `${accountName(accounts, transfer.fromAccountId)} → ${accountName(accounts, transfer.toAccountId)}`;
  const detail = [formatShortDate(transfer.date), route, transfer.note].filter(Boolean).join(', ');
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-transfer/15 text-transfer">
        <Icon name="transfer" className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{t('Transfer')}</span>
        <span className="block truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <SignedAmount kind="transfer" amount={transfer.amount} original={transfer.original} />
    </button>
  );
}
