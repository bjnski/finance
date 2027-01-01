import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/hooks/useAuth';
import { useHousehold, type HouseholdMembership } from '@/hooks/useHousehold';
import { setActiveHousehold } from '@/db/householdRef';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { AppShell } from '@/components/layout/AppShell';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { ToastProvider } from '@/components/ui/Toast';
import { NewEntrySheet } from '@/components/entries/NewEntrySheet';
import { Dashboard } from '@/components/Dashboard';
import { MonthSetup } from '@/components/MonthSetup';
import { HouseholdPicker } from '@/components/HouseholdPicker';
import { CategoryDetails } from '@/components/category/CategoryDetails';
import type { EntryKind } from '@/utils/spending';
import { LoginScreen } from '@/components/LoginScreen';
import { HouseholdSetup, HouseholdUnavailable } from '@/components/HouseholdSetup';
import { HouseholdDataProvider } from '@/context/HouseholdData';
import { LayoutProvider } from '@/components/arrange/LayoutProvider';
import { YearView } from '@/components/analysis/YearView';
import { startingYear } from '@/utils/year';
import { useScreenHistory } from '@/hooks/useScreenHistory';
import { useMonthBudget } from '@/hooks/useMonthBudget';
import { useRecentExpenses } from '@/hooks/useRecentExpenses';
import { useSeenHistory } from '@/hooks/useSeenHistory';
import { currentMonth, formatMonthLabel } from '@/utils/format';
import { ensureMemberName } from '@/db/household';
import { DEFAULT_VIEW, isView, type View, screenOf } from '@/navigation';
import { t } from '@/i18n/t';

// Screens other than the overview load on first use.
const Analysis = lazy(() => import('@/components/Analysis').then((m) => ({ default: m.Analysis })));
const TopShopsView = lazy(() => import('@/components/shop/TopShopsView').then((m) => ({ default: m.TopShopsView })));
const ShopView = lazy(() => import('@/components/shop/ShopView').then((m) => ({ default: m.ShopView })));
const BudgetsView = lazy(() => import('@/components/budgets/BudgetsView').then((m) => ({ default: m.BudgetsView })));
const AccountsView = lazy(() => import('@/components/accounts/AccountsView').then((m) => ({ default: m.AccountsView })));
const CashFlowView = lazy(() => import('@/components/cashflow/CashFlowView').then((m) => ({ default: m.CashFlowView })));
const TransactionsView = lazy(() => import('@/components/transactions/TransactionsView').then((m) => ({ default: m.TransactionsView })));
const ScheduledView = lazy(() => import('@/components/scheduled/ScheduledView').then((m) => ({ default: m.ScheduledView })));
const CategoryManager = lazy(() => import('@/components/CategoryManager').then((m) => ({ default: m.CategoryManager })));
const DataPortability = lazy(() => import('@/components/DataPortability').then((m) => ({ default: m.DataPortability })));
const AppearanceSettings = lazy(() => import('@/components/AppearanceSettings').then((m) => ({ default: m.AppearanceSettings })));
const HouseholdSettings = lazy(() => import('@/components/HouseholdSettings').then((m) => ({ default: m.HouseholdSettings })));
const MerchantGraph = lazy(() => import('@/components/MerchantGraph').then((m) => ({ default: m.MerchantGraph })));
const DataCheck = lazy(() => import('@/components/DataCheck').then((m) => ({ default: m.DataCheck })));
const BankImport = lazy(() => import('@/components/BankImport').then((m) => ({ default: m.BankImport })));

/** localStorage key remembering the shop page last opened. */
const SHOP_KEY = 'shop';

interface ShopRef { key: string; label: string }

const readShop = (value: unknown): ShopRef | null =>
  value && typeof value === 'object' && 'key' in value && 'label' in value
    && typeof value.key === 'string' && typeof value.label === 'string' ? { key: value.key, label: value.label } : null;

function storedShop(): ShopRef | null {
  try {
    return readShop(JSON.parse(localStorage.getItem(SHOP_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** A screen to be on: which, the shop for a shop's page, and what Transactions opens narrowed to. */
interface Place { view: View; shop: ShopRef | null; kind: OpenKind }

/** What Transactions opens narrowed to: a kind of money out, or money in. */
type OpenKind = EntryKind | 'income' | '';
const KINDS: readonly OpenKind[] = ['', 'spending', 'saved', 'invested', 'income'];

/** A place kept in the browser's history, if it still reads as one. */
function readPlace(value: unknown): Place | null {
  if (!value || typeof value !== 'object' || !('view' in value) || !isView(value.view)) return null;
  const kind = 'kind' in value && KINDS.includes(value.kind as OpenKind) ? value.kind as OpenKind : '';
  return { view: value.view, shop: 'shop' in value ? readShop(value.shop) : null, kind };
}

/** localStorage key remembering the last screen. */
const VIEW_KEY = 'view';

function storedView(): View {
  const saved = localStorage.getItem(VIEW_KEY);
  return isView(saved) ? saved : DEFAULT_VIEW;
}

function AppContent({
  user,
  membership,
  onSignOut,
}: {
  user: User;
  membership: HouseholdMembership;
  onSignOut: () => void;
}) {
  const [month, setMonth] = useState(currentMonth);
  const { budget, loadFailed: budgetFailed, ...budgetActions } = useMonthBudget(month);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ categoryId?: string } | null>(null);
  const [view, setView] = useState<View>(storedView);
  const [importRun, setImportRun] = useState(0); // bumped to start a fresh import
  // The shop page on show, remembered like the screen so a reload stays on it.
  const [shop, setShop] = useState<ShopRef | null>(storedShop);
  const [transactionsKind, setTransactionsKind] = useState<OpenKind>(''); // what Transactions opens narrowed to

  const recent = useRecentExpenses();
  const { unseenCount, markAllSeen } = useSeenHistory(recent, user.uid);
  useEffect(() => {
    ensureMemberName(user.uid, user.displayName).catch((err) => console.error('Failed to save your name', err));
  }, [user.uid, user.displayName]);

  // Being somewhere: the screen, what it shows, and remembering it for a reload.
  const arrive = useCallback((place: Place) => {
    setView(place.view);
    setShop(place.shop);
    setTransactionsKind(place.kind);
    localStorage.setItem(VIEW_KEY, place.view);
    if (place.shop) localStorage.setItem(SHOP_KEY, JSON.stringify(place.shop));
    window.scrollTo({ top: 0 });
  }, []);
  const { canGoBack, push: pushScreen, back } = useScreenHistory<Place>({ view, shop, kind: transactionsKind }, readPlace, arrive);

  const go = useCallback((place: Place) => {
    if (place.view === view && place.shop?.key === shop?.key && place.kind === transactionsKind) {
      window.scrollTo({ top: 0 });
      return;
    }
    arrive(place);
    pushScreen(place);
  }, [view, shop, transactionsKind, arrive, pushScreen]);

  const navigate = useCallback((next: View) => go({ view: next, shop: next === 'shop' ? shop : null, kind: '' }), [go, shop]);

  // The clock button: Transactions, at the month of the latest entry someone else added, with the new ones marked seen.
  const openNew = useCallback(() => {
    const latest = recent?.find((e) => e.createdBy !== user.uid);
    if (unseenCount > 0 && latest?.month) setMonth(latest.month);
    markAllSeen();
    navigate('transactions');
  }, [recent, unseenCount, user.uid, markAllSeen, navigate]);

  const addEntry = useCallback((categoryId?: string) => setAdding({ categoryId }), []);
  // On Scheduled, the main add button adds a recurring payment.
  const [creatingSchedule, setCreatingSchedule] = useState(false);
  const addHere = useCallback(() => (view === 'scheduled' ? setCreatingSchedule(true) : addEntry()), [view, addEntry]);
  const openShop = useCallback((key: string, label: string) => go({ view: 'shop', shop: { key, label }, kind: '' }), [go]);
  const showInvested = useCallback(() => go({ view: 'transactions', shop: null, kind: 'invested' }), [go]);
  const showIncome = useCallback(() => go({ view: 'transactions', shop: null, kind: 'income' }), [go]);
  const onAddIncome = budget ? budgetActions.addExtra : undefined;
  const onAddTransfer = budget ? budgetActions.addTransfer : undefined;

  // Screens that work with a month's budget wait for it, and ask for one when the month has none.
  function needsBudget(render: (b: NonNullable<typeof budget>) => React.ReactNode) {
    if (budgetFailed) {
      return <p role="alert" className="py-16 text-center text-sm text-danger">{t('Couldn’t load {month}’s budget. Check the connection, then reload.', { month: formatMonthLabel(month) })}</p>;
    }
    if (budget === undefined) return <Spinner height="h-64" />;
    if (budget === null) return <MonthSetup month={month} onCreate={budgetActions.createBudget} />;
    return render(budget);
  }

  function renderView() {
    switch (view) {
      case 'overview':
        return needsBudget((b) => (
          <Dashboard month={month} budget={b} onSelectCategory={setSelectedCategoryId} onNavigate={navigate} onShowInvested={showInvested} />
        ));
      case 'budgets':
        return needsBudget((b) => (
          <BudgetsView month={month} budget={b} actions={budgetActions} onSelectCategory={setSelectedCategoryId} onAddEntry={addEntry} />
        ));
      case 'analysis':
        return needsBudget((b) => <Analysis month={month} budget={b} onOpenShop={openShop} onOpenShops={() => navigate('topShops')} onOpenYear={() => navigate('year')} />);
      case 'year':
        return <YearView initialYear={startingYear(month)} />;
      case 'topShops':
        return <TopShopsView month={month} onOpenShop={openShop} onNavigate={navigate} />;
      case 'shop':
        return shop ? <ShopView key={shop.key} shopKey={shop.key} month={month} onNavigate={navigate} /> : <Spinner height="h-64" />;
      case 'accounts':
        return needsBudget((b) => <AccountsView month={month} budget={b} actions={budgetActions} />);
      case 'cashflow':
        return <CashFlowView month={month} budget={budget} onSelectCategory={setSelectedCategoryId} onNavigate={navigate} onShowIncome={showIncome} />;
      case 'transactions':
        return <TransactionsView key={transactionsKind} month={month} budget={budget} initialKind={transactionsKind} onAddEntry={() => addEntry()} onNavigate={navigate} />;
      case 'scheduled':
        return <ScheduledView month={month} onAddIncome={onAddIncome} creating={creatingSchedule} onCreatingDone={() => setCreatingSchedule(false)} />;
      case 'import':
        return <BankImport key={importRun} onDone={() => navigate('transactions')} onCancel={() => setImportRun((n) => n + 1)} />;
      case 'shops':
        return <MerchantGraph />;
      case 'matchPast':
        return <MerchantGraph startOn="past" />;
      case 'categories':
        return <CategoryManager month={month} />;
      case 'dataCheck':
        return <DataCheck onNavigate={navigate} />;
      case 'household':
        return <HouseholdSettings uid={user.uid} membership={membership} />;
      case 'appearance':
        return <AppearanceSettings />;
      case 'backup':
        return <DataPortability onRestored={() => navigate(DEFAULT_VIEW)} />;
    }
  }

  return (
    <HouseholdDataProvider month={month}>
      <LayoutProvider uid={user.uid}>
      <AppShell
        view={view}
        onNavigate={navigate}
        month={month}
        onMonthChange={setMonth}
        onAddEntry={addHere}
        addLabel={view === 'scheduled' ? t('Add a recurring payment') : undefined}
        actions={view === 'transactions' && <Button variant="secondary" icon="import" onClick={() => navigate('import')}>{t('Import')}</Button>}
        title={view === 'shop' ? shop?.label : undefined}
        onBack={() => (canGoBack ? back() : navigate(screenOf(view).parent ?? DEFAULT_VIEW))}
        unseenCount={unseenCount}
        onOpenNew={openNew}
        user={{ uid: user.uid, name: user.displayName ?? t('You'), photoURL: user.photoURL }}
        onSignOut={onSignOut}
      >
        <Suspense fallback={<Spinner height="h-64" />}>{renderView()}</Suspense>
      </AppShell>

      {selectedCategoryId !== null && (
        <CategoryDetails
          categoryId={selectedCategoryId}
          month={month}
          onClose={() => setSelectedCategoryId(null)}
          onAddEntry={addEntry}
        />
      )}
      {adding && (
        <NewEntrySheet
          month={month} initialCategoryId={adding.categoryId} onAddIncome={onAddIncome} onAddTransfer={onAddTransfer}
          onClose={() => setAdding(null)}
        />
      )}
      </LayoutProvider>
    </HouseholdDataProvider>
  );
}

function HouseholdGate({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const { households, household, status, create, choose, addMember } = useHousehold(user.uid, user.displayName);

  if (status === 'loading') return <Spinner variant="page" />;
  if (status === 'error') return <HouseholdUnavailable onSignOut={onSignOut} />;
  if (status === 'choosing') return <HouseholdPicker households={households} onOpen={choose} onSignOut={onSignOut} />;
  if (!household?.id) return <HouseholdSetup uid={user.uid} onCreate={create} onSignOut={onSignOut} />;

  // Everything below reads and writes this household. Keyed by it, so
  // switching households starts the app afresh with the other one's data.
  setActiveHousehold(household.id);
  const membership: HouseholdMembership = { households, current: household, choose, addMember };
  return (
    <ToastProvider key={household.id}>
      <AppContent user={user} membership={membership} onSignOut={onSignOut} />
      <UpdatePrompt />
    </ToastProvider>
  );
}

export default function App() {
  const { user, signIn, signOut, authError, pendingRedirect } = useAuth();

  if (user === undefined || pendingRedirect) return <Spinner variant="page" />;

  if (user === null) {
    return <LoginScreen onSignIn={signIn} error={authError} />;
  }

  return <HouseholdGate user={user} onSignOut={signOut} />;
}
