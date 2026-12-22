import { useEffect, useState } from 'react';
import type {
  AuthUser,
  RoutePath,
  VoteConfirmationReceipt,
} from './lib/types';
import { PublicLayout, WorkspaceLayout } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { VoterDashboardPage } from './pages/VoterDashboardPage';
import { CandidateVotePage } from './pages/CandidateVotePage';
import { VoteConfirmationPage } from './pages/VoteConfirmationPage';
import { VerifyVotePage } from './pages/VerifyVotePage';
import { BlockchainLedgerPage } from './pages/BlockchainLedgerPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ElectionManagementPage } from './pages/ElectionManagementPage';
import { ElectionResultsPage } from './pages/ElectionResultsPage';

const VALID_ROUTES: RoutePath[] = [
  '/',
  '/register',
  '/login',
  '/admin/login',
  '/dashboard',
  '/vote',
  '/confirmation',
  '/ledger',
  '/verify',
  '/admin',
  '/admin/elections',
  '/results',
];

function parseHashRoute(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '');
  const clean = (raw.split('?')[0] || '/') as RoutePath;
  return VALID_ROUTES.includes(clean) ? clean : '/';
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() => parseHashRoute());
  // Auth token held strictly in JS/React memory (never localStorage or sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [selectedElectionId, setSelectedElectionId] = useState<number | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<VoteConfirmationReceipt | null>(null);
  const [verifyTxId, setVerifyTxId] = useState<string>('');

  const navigate = (nextRoute: RoutePath) => {
    setRoute(nextRoute);
    if (window.location.hash !== `#${nextRoute}`) {
      window.location.hash = nextRoute;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleAuthSuccess = (
    data: { token: string; user: AuthUser },
    redirect: RoutePath
  ) => {
    setToken(data.token);
    setUser(data.user);
    setLatestReceipt(null);
    navigate(redirect);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setLatestReceipt(null);
    setVerifyTxId('');
    navigate('/');
  };

  const handleVerifyTx = (txId: string) => {
    setVerifyTxId(txId);
    navigate('/verify');
  };

  const handleVoteConfirmed = (receipt: VoteConfirmationReceipt) => {
    setLatestReceipt(receipt);
    setVerifyTxId(receipt.txId);
    navigate('/confirmation');
  };

  // Determine whether the current page uses the authenticated Workspace Sidebar layout
  const isWorkspaceRoute =
    Boolean(user && token) &&
    (route === '/dashboard' ||
      route === '/vote' ||
      route === '/confirmation' ||
      route === '/admin' ||
      route === '/admin/elections' ||
      route === '/ledger' ||
      route === '/verify' ||
      route === '/results');

  const getPageMeta = (): { title: string; breadcrumb: string } => {
    switch (route) {
      case '/dashboard':
        return { title: 'Voter Dashboard', breadcrumb: 'CivicChain / Voter Portal' };
      case '/vote':
        return { title: 'Cast Vote', breadcrumb: 'CivicChain / Ballot Selection' };
      case '/confirmation':
        return { title: 'Vote Confirmation', breadcrumb: 'CivicChain / Receipt' };
      case '/verify':
        return { title: 'Vote Verification', breadcrumb: 'CivicChain / Public Audit' };
      case '/ledger':
        return { title: 'Blockchain Ledger', breadcrumb: 'CivicChain / Explorer' };
      case '/admin':
        return { title: 'Admin Dashboard', breadcrumb: 'CivicChain / Administration' };
      case '/admin/elections':
        return { title: 'Election Management', breadcrumb: 'CivicChain / Administration' };
      case '/results':
        return { title: 'Election Results', breadcrumb: 'CivicChain / Tallies' };
      default:
        return { title: 'CivicChain', breadcrumb: 'CivicChain' };
    }
  };

  const renderPage = () => {
    // Route guards for protected screens
    if ((route === '/dashboard' || route === '/vote' || route === '/confirmation') && (!user || !token)) {
      return <LoginPage mode="voter" onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
    }
    if ((route === '/dashboard' || route === '/vote') && user?.role === 'admin') {
      return (
        <AdminDashboardPage
          token={token!}
          onNavigate={navigate}
          onSelectElection={setSelectedElectionId}
        />
      );
    }
    if ((route === '/admin' || route === '/admin/elections') && (!user || !token || user.role !== 'admin')) {
      return <LoginPage mode="admin" onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
    }

    switch (route) {
      case '/':
        return <HomePage onNavigate={navigate} />;
      case '/register':
        return <RegisterPage onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
      case '/login':
        return <LoginPage mode="voter" onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
      case '/admin/login':
        return <LoginPage mode="admin" onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
      case '/dashboard':
        return (
          <VoterDashboardPage
            user={user!}
            token={token!}
            onNavigate={navigate}
            onSelectElection={setSelectedElectionId}
            onVerifyTx={handleVerifyTx}
          />
        );
      case '/vote':
        return (
          <CandidateVotePage
            token={token!}
            electionId={selectedElectionId}
            onVoteConfirmed={handleVoteConfirmed}
            onNavigate={navigate}
            onVerifyTx={handleVerifyTx}
          />
        );
      case '/confirmation':
        return (
          <VoteConfirmationPage
            receipt={latestReceipt}
            onNavigate={navigate}
            onVerifyTx={handleVerifyTx}
          />
        );
      case '/verify':
        return <VerifyVotePage initialTxId={verifyTxId} onNavigate={navigate} />;
      case '/ledger':
        return <BlockchainLedgerPage user={user} token={token} />;
      case '/admin':
        return (
          <AdminDashboardPage
            token={token!}
            onNavigate={navigate}
            onSelectElection={setSelectedElectionId}
          />
        );
      case '/admin/elections':
        return (
          <ElectionManagementPage
            token={token!}
            onNavigate={navigate}
            onSelectElection={setSelectedElectionId}
          />
        );
      case '/results':
        return (
          <ElectionResultsPage
            token={token}
            user={user}
            initialElectionId={selectedElectionId}
            onNavigate={navigate}
          />
        );
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  if (isWorkspaceRoute && user) {
    const meta = getPageMeta();
    return (
      <WorkspaceLayout
        user={user}
        currentRoute={route}
        onNavigate={navigate}
        onLogout={handleLogout}
        pageTitle={meta.title}
        breadcrumb={meta.breadcrumb}
      >
        {renderPage()}
      </WorkspaceLayout>
    );
  }

  return (
    <PublicLayout currentRoute={route} onNavigate={navigate} user={user}>
      {renderPage()}
    </PublicLayout>
  );
}
