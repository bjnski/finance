import { useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/hooks/useAuth';
import { useHousehold } from '@/hooks/useHousehold';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { Header, type ModalName } from '@/components/Header';
import { Spinner } from '@/components/ui/Spinner';
import { Dashboard } from '@/components/Dashboard';
import { Analysis } from '@/components/Analysis';
import { MonthSetup } from '@/components/MonthSetup';
import { CategoryDrillDown } from '@/components/CategoryDrillDown';
import { CategoryManager } from '@/components/CategoryManager';
import { DataPortability } from '@/components/DataPortability';
import { LoginScreen } from '@/components/LoginScreen';
import { HouseholdSetup } from '@/components/HouseholdSetup';
import { HouseholdModal } from '@/components/HouseholdModal';
import { HistoryModal } from '@/components/HistoryModal';
import { TransactionsModal } from '@/components/TransactionsModal';
import { MerchantGraph } from '@/components/MerchantGraph';
import { BankImport } from '@/components/BankImport';
import { useMonthBudget } from '@/hooks/useMonthBudget';
import { useRecentExpenses } from '@/hooks/useRecentExpenses';
import { useSeenHistory } from '@/hooks/useSeenHistory';
import { currentMonth } from '@/utils/format';

function TabButton({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors ${
        active ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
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
  const { budget } = useMonthBudget(month);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalName | null>(null);
  const [historyThreshold, setHistoryThreshold] = useState(0);
  const [view, setView] = useState<'overview' | 'analysis'>('overview');

  const recent = useRecentExpenses();
  const { unseenCount, lastSeenAt, markAllSeen } = useSeenHistory(recent, user.uid);

  function openModal(name: ModalName) {
    if (name === 'history') {
      setHistoryThreshold(lastSeenAt); // freeze cutoff before marking seen, to flag new rows
      markAllSeen();
    }
    setModal(name);
  }
  const closeModal = () => setModal(null);

  return (
    <>
      <Header
        month={month}
        onMonthChange={setMonth}
        unseenCount={unseenCount}
        onOpen={openModal}
        onSignOut={onSignOut}
      />

      <main className="max-w-6xl mx-auto px-4 py-6">
        {budget === undefined ? (
<Spinner height="h-64" />
        ) : budget === null ? (
          <MonthSetup month={month} />
        ) : (
          <div className="space-y-6">
            <div className="flex border border-rule-bold rounded-md overflow-hidden w-full max-w-xs mx-auto">
              <TabButton active={view === 'overview'} onClick={() => setView('overview')}>Overview</TabButton>
              <TabButton active={view === 'analysis'} onClick={() => setView('analysis')}>Analysis</TabButton>
            </div>
            {view === 'overview' ? (
              <Dashboard
                month={month}
                budget={budget}
                onSelectCategory={setSelectedCategoryId}
                onManageCategories={() => openModal('categories')}
              />
            ) : (
              <Analysis month={month} budget={budget} />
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
      {modal === 'categories' && (
        <CategoryManager
          onClose={closeModal}
          spendable={budget ? budget.income - budget.savingsGoal : undefined}
        />
      )}
      {modal === 'dataPortability' && <DataPortability onClose={closeModal} />}
      {modal === 'household' && (
        <HouseholdModal uid={user.uid} members={members} onAddMember={addMember} onClose={closeModal} />
      )}
      {modal === 'history' && (
        <HistoryModal recent={recent} currentUid={user.uid} seenThreshold={historyThreshold} onClose={closeModal} />
      )}
      {modal === 'transactions' && <TransactionsModal onClose={closeModal} />}
      {modal === 'merchantGraph' && <MerchantGraph onClose={closeModal} />}
      {modal === 'bankImport' && <BankImport onClose={closeModal} />}
    </>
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
