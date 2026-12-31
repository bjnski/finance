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
import { CategoryDetails } from '@/components/category/CategoryDetails';
import { LoginScreen } from '@/components/LoginScreen';
import { HouseholdSetup, HouseholdUnavailable } from '@/components/HouseholdSetup';
import { HouseholdDataProvider } from '@/context/HouseholdData';
import { useMonthBudget } from '@/hooks/useMonthBudget';
import { useRecentExpenses } from '@/hooks/useRecentExpenses';
import { useSeenHistory } from '@/hooks/useSeenHistory';
import { currentMonth } from '@/utils/format';
import { ensureMemberName } from '@/db/household';
import { DEFAULT_VIEW, isView, type View } from '@/navigation';

// Screens other than the overview load on first use.
const Analysis = lazy(() => import('@/components/Analysis').then((m) => ({ default: m.Analysis })));
const BudgetsView = lazy(() => import('@/components/budgets/BudgetsView').then((m) => ({ default: m.BudgetsView })));
const AccountsView = lazy(() => import('@/components/accounts/AccountsView').then((m) => ({ default: m.AccountsView })));
const CashFlowView = lazy(() => import('@/components/cashflow/CashFlowView').then((m) => ({ default: m.CashFlowView })));
const TransactionsView = lazy(() => import('@/components/transactions/TransactionsView').then((m) => ({ default: m.TransactionsView })));
const ScheduledView = lazy(() => import('@/components/scheduled/ScheduledView').then((m) => ({ default: m.ScheduledView })));
const RecentlyAdded = lazy(() => import('@/components/RecentlyAdded').then((m) => ({ default: m.RecentlyAdded })));
const CategoryManager = lazy(() => import('@/components/CategoryManager').then((m) => ({ default: m.CategoryManager })));
const DataPortability = lazy(() => import('@/components/DataPortability').then((m) => ({ default: m.DataPortability })));
const AppearanceSettings = lazy(() => import('@/components/AppearanceSettings').then((m) => ({ default: m.AppearanceSettings })));
const HouseholdSettings = lazy(() => import('@/components/HouseholdSettings').then((m) => ({ default: m.HouseholdSettings })));
const MerchantGraph = lazy(() => import('@/components/MerchantGraph').then((m) => ({ default: m.MerchantGraph })));
const DataCheck = lazy(() => import('@/components/DataCheck').then((m) => ({ default: m.DataCheck })));
const BankImport = lazy(() => import('@/components/BankImport').then((m) => ({ default: m.BankImport })));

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
  const { budget, ...budgetActions } = useMonthBudget(month);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ categoryId?: string } | null>(null);
  const [historyThreshold, setHistoryThreshold] = useState(0);
  const [view, setView] = useState<View>(storedView);
  const [importRun, setImportRun] = useState(0); // bumped to start a fresh import

  const recent = useRecentExpenses();
  const { unseenCount, lastSeenAt, markAllSeen } = useSeenHistory(recent, user.uid);
  useEffect(() => {
    ensureMemberName(user.uid, user.displayName).catch((err) => console.error('Failed to save your name', err));
  }, [user.uid, user.displayName]);

  const navigate = useCallback((next: View) => {
    if (next === 'history') {
      setHistoryThreshold(lastSeenAt); // freeze the cutoff before marking seen, to flag new rows
      markAllSeen();
    }
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
    window.scrollTo({ top: 0 });
  }, [lastSeenAt, markAllSeen]);

  const addEntry = useCallback((categoryId?: string) => setAdding({ categoryId }), []);
  const onAddIncome = budget ? budgetActions.addExtra : undefined;
  const onAddTransfer = budget ? budgetActions.addTransfer : undefined;

  // Screens that work with a month's budget wait for it, and ask for one when the month has none.
  function needsBudget(render: (b: NonNullable<typeof budget>) => React.ReactNode) {
    if (budget === undefined) return <Spinner height="h-64" />;
    if (budget === null) return <MonthSetup month={month} onCreate={budgetActions.createBudget} />;
    return render(budget);
  }

  function renderView() {
    switch (view) {
      case 'overview':
        return needsBudget((b) => (
          <Dashboard month={month} budget={b} onSelectCategory={setSelectedCategoryId} onNavigate={navigate} />
        ));
      case 'budgets':
        return needsBudget((b) => (
          <BudgetsView month={month} budget={b} actions={budgetActions} onSelectCategory={setSelectedCategoryId} onAddEntry={addEntry} />
        ));
      case 'analysis':
        return needsBudget((b) => <Analysis month={month} budget={b} />);
      case 'accounts':
        return needsBudget((b) => <AccountsView month={month} budget={b} actions={budgetActions} />);
      case 'cashflow':
        return <CashFlowView month={month} budget={budget} onSelectCategory={setSelectedCategoryId} onNavigate={navigate} />;
      case 'transactions':
        return <TransactionsView month={month} budget={budget} onAddEntry={() => addEntry()} />;
      case 'scheduled':
        return <ScheduledView month={month} onAddIncome={budgetActions.addExtra} />;
      case 'history':
        return <RecentlyAdded recent={recent} currentUid={user.uid} seenThreshold={historyThreshold} />;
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
      <AppShell
        view={view}
        onNavigate={navigate}
        month={month}
        onMonthChange={setMonth}
        onAddEntry={addEntry}
        actions={view === 'transactions' && <Button variant="secondary" icon="import" onClick={() => navigate('import')}>Import</Button>}
        unseenCount={unseenCount}
        user={{ uid: user.uid, name: user.displayName ?? 'You', photoURL: user.photoURL }}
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
    </HouseholdDataProvider>
  );
}

function HouseholdGate({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const { households, household, status, create, choose, addMember } = useHousehold(user.uid, user.displayName);

  if (status === 'loading') return <Spinner variant="page" />;
  if (status === 'error') return <HouseholdUnavailable onSignOut={onSignOut} />;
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
