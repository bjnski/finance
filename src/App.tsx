import { lazy, Suspense, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/hooks/useAuth';
import { useHousehold } from '@/hooks/useHousehold';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { Header, type ModalName } from '@/components/Header';
import { Spinner } from '@/components/ui/Spinner';
import { Dashboard } from '@/components/Dashboard';
import { MonthSetup } from '@/components/MonthSetup';
import { spendableOf } from '@/utils/budget';
import { CategoryDrillDown } from '@/components/CategoryDrillDown';
import { LoginScreen } from '@/components/LoginScreen';
import { HouseholdSetup } from '@/components/HouseholdSetup';
import { HistoryModal } from '@/components/HistoryModal';
import { HouseholdDataProvider } from '@/context/HouseholdData';
import { useMonthBudget } from '@/hooks/useMonthBudget';
import { useRecentExpenses } from '@/hooks/useRecentExpenses';
import { useSeenHistory } from '@/hooks/useSeenHistory';
import { currentMonth } from '@/utils/format';

// Loaded on first use: the Analysis tab (charts) and the menu's screens.
const Analysis = lazy(() => import('@/components/Analysis').then((m) => ({ default: m.Analysis })));
const CategoryManager = lazy(() => import('@/components/CategoryManager').then((m) => ({ default: m.CategoryManager })));
const DataPortability = lazy(() => import('@/components/DataPortability').then((m) => ({ default: m.DataPortability })));
const HouseholdModal = lazy(() => import('@/components/HouseholdModal').then((m) => ({ default: m.HouseholdModal })));
const TransactionsModal = lazy(() => import('@/components/TransactionsModal').then((m) => ({ default: m.TransactionsModal })));
const MerchantGraph = lazy(() => import('@/components/MerchantGraph').then((m) => ({ default: m.MerchantGraph })));
const DataCheck = lazy(() => import('@/components/DataCheck').then((m) => ({ default: m.DataCheck })));
const BankImport = lazy(() => import('@/components/BankImport').then((m) => ({ default: m.BankImport })));

type View = 'overview' | 'analysis';
const VIEW_KEY = 'view';

function TabButton({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex-1 h-9 rounded-[10px] text-[15px] transition-colors ${
        active ? 'bg-panel text-ink font-medium shadow-[0_1px_3px_rgba(18,62,51,0.15)]' : 'text-ink-soft hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function AppContent({
  user,
  members,
  addMember,
  onSignOut,
}: {
  user: User;
  members: string[];
  addMember: (memberUid: string) => Promise<void>;
  onSignOut: () => void;
}) {
  const [month, setMonth] = useState(currentMonth);
  const { budget, saveBudget, addExtra, removeExtra } = useMonthBudget(month);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalName | null>(null);
  const [historyThreshold, setHistoryThreshold] = useState(0);
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'analysis' ? 'analysis' : 'overview'));

  const recent = useRecentExpenses();
  const { unseenCount, lastSeenAt, markAllSeen } = useSeenHistory(recent, user.uid);

  function setView(next: View) {
    setViewState(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  function openModal(name: ModalName) {
    if (name === 'history') {
      setHistoryThreshold(lastSeenAt); // freeze cutoff before marking seen, to flag new rows
      markAllSeen();
    }
    setModal(name);
  }
  const closeModal = () => setModal(null);

  return (
    <HouseholdDataProvider month={month}>
      <Header
        month={month}
        onMonthChange={setMonth}
        unseenCount={unseenCount}
        onOpen={openModal}
        onSignOut={onSignOut}
      />

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 pb-10">
        {budget === undefined ? (
          <Spinner height="h-64" />
        ) : budget === null ? (
          <MonthSetup month={month} />
        ) : (
          <div className="space-y-6">
            <div className="flex gap-1 p-1 rounded-[13px] bg-[#DCE3D7] w-full max-w-xs mx-auto">
              <TabButton active={view === 'overview'} onClick={() => setView('overview')}>Overview</TabButton>
              <TabButton active={view === 'analysis'} onClick={() => setView('analysis')}>Analysis</TabButton>
            </div>
            {view === 'overview' ? (
              <Dashboard
                month={month}
                budget={budget}
                onSaveBudget={saveBudget}
                onAddExtra={addExtra}
                onRemoveExtra={removeExtra}
                onSelectCategory={setSelectedCategoryId}
                onManageCategories={() => openModal('categories')}
                onShowTransactions={() => openModal('transactions')}
              />
            ) : (
              <Suspense fallback={<Spinner height="h-64" />}>
                <Analysis month={month} budget={budget} />
              </Suspense>
            )}
          </div>
        )}
      </main>

      {selectedCategoryId !== null && (
        <CategoryDrillDown
          categoryId={selectedCategoryId}
          month={month}
          onClose={() => setSelectedCategoryId(null)}
        />
      )}
      {modal === 'history' && (
        <HistoryModal recent={recent} currentUid={user.uid} seenThreshold={historyThreshold} onClose={closeModal} />
      )}
      <Suspense fallback={null}>
        {modal === 'categories' && (
          <CategoryManager
            onClose={closeModal}
            spendable={budget ? spendableOf(budget) : undefined}
          />
        )}
        {modal === 'dataPortability' && <DataPortability onClose={closeModal} />}
        {modal === 'household' && (
          <HouseholdModal uid={user.uid} members={members} onAddMember={addMember} onClose={closeModal} />
        )}
        {modal === 'transactions' && <TransactionsModal onClose={closeModal} />}
        {modal === 'merchantGraph' && <MerchantGraph onClose={closeModal} />}
        {modal === 'matchPast' && <MerchantGraph onClose={closeModal} startOn="past" />}
        {modal === 'dataCheck' && <DataCheck onClose={closeModal} onOpen={openModal} />}
        {modal === 'bankImport' && <BankImport onClose={closeModal} />}
      </Suspense>
    </HouseholdDataProvider>
  );
}

function HouseholdGate({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const { household, status, createHousehold, addMember } = useHousehold(user.uid);

  if (status === 'loading') return <Spinner variant="page" />;

  if (status !== 'linked') {
    return (
      <HouseholdSetup
        uid={user.uid}
        status={status}
        onCreate={createHousehold}
        onSignOut={onSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-paper font-sans">
      <AppContent
        user={user}
        members={household?.members ?? []}
        addMember={addMember}
        onSignOut={onSignOut}
      />
      <UpdatePrompt />
    </div>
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
