import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  SearchCheck,
  ShieldAlert,
  Vote,
  Wallet,
} from 'lucide-react';
import type {
  AuthUser,
  CandidateItem,
  ElectionDetailResponse,
  ElectionSummary,
  RoutePath,
} from '../lib/types';
import { apiFetch, formatDateOnly, formatDateTime, truncateHash } from '../lib/api';
import { CandidateAvatar, CandidateSymbolIcon } from '../components/Icons';

interface VoterDashboardPageProps {
  user: AuthUser;
  token: string;
  onNavigate: (route: RoutePath) => void;
  onSelectElection: (electionId: number) => void;
  onVerifyTx: (txId: string) => void;
}

interface EthereumProvider {
  request: (args: { method: string }) => Promise<string[]>;
}

export function VoterDashboardPage({
  user,
  token,
  onNavigate,
  onSelectElection,
  onVerifyTx,
}: VoterDashboardPageProps) {
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [selectedElection, setSelectedElection] = useState<ElectionSummary | null>(null);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Optional MetaMask wallet state
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ elections: ElectionSummary[] }>('/api/elections', {}, token)
      .then(async (res) => {
        if (!active) return;
        setElections(res.elections);
        const primary =
          res.elections.find((el) => el.status === 'active') || res.elections[0] || null;
        setSelectedElection(primary);
        if (primary) {
          onSelectElection(primary.id);
          const detail = await apiFetch<ElectionDetailResponse>(
            `/api/elections/${primary.id}`,
            {},
            token
          );
          if (active) setCandidates(detail.candidates);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load elections.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleElectionSwitch = async (el: ElectionSummary) => {
    setSelectedElection(el);
    onSelectElection(el.id);
    try {
      const detail = await apiFetch<ElectionDetailResponse>(`/api/elections/${el.id}`, {}, token);
      setCandidates(detail.candidates);
    } catch {
      setCandidates([]);
    }
  };

  const handleConnectWallet = async () => {
    setWalletNotice(null);
    const eth = (window as unknown as { ethereum?: EthereumProvider }).ethereum;
    if (!eth) {
      setWalletNotice(
        'MetaMask extension not detected. You can continue voting normally using Local Blockchain Simulation Mode.'
      );
      return;
    }
    try {
      const accounts = await eth.request({ method: 'eth_requestAccounts' });
      if (accounts[0]) {
        setWalletAddress(accounts[0]);
        setWalletNotice('Optional wallet connected for identity reference. Ledger writes stay in simulation mode.');
      }
    } catch {
      setWalletNotice('Wallet connection was cancelled.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        <div className="grid md:grid-cols-3 gap-6">
          <div className="h-64 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-64 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-64 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Voter Profile & Participation Summary */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs text-slate-400">Authenticated Voter Profile</p>
            <h2 className="font-display text-2xl font-semibold text-white">{user.name}</h2>
            <p className="text-xs text-slate-300 font-mono">
              Voter ID: {user.voterId} · {user.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleConnectWallet}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 text-purple-300" />
              <span>{walletAddress ? truncateHash(walletAddress, 6, 4) : 'Connect MetaMask (Optional)'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col justify-between gap-3">
          <p className="text-xs text-slate-400">Current Ballot Status</p>
          {selectedElection?.hasVoted ? (
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-lg font-display font-semibold text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
                <span>Vote Cast & Sealed</span>
              </p>
              <p className="text-xs text-slate-400">
                Recorded {selectedElection.votedAt ? formatDateTime(selectedElection.votedAt) : ''}
              </p>
            </div>
          ) : selectedElection?.status === 'active' ? (
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-lg font-display font-semibold text-cyan-300">
                <Clock className="w-5 h-5" />
                <span>Eligible — Not Voted</span>
              </p>
              <p className="text-xs text-slate-400">
                You have one ballot available for this election.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-lg font-display font-semibold text-slate-200">
                <ShieldAlert className="w-5 h-5 text-amber-300" />
                <span>
                  {selectedElection?.status === 'closed' ? 'Election Closed' : 'Election Upcoming'}
                </span>
              </p>
              <p className="text-xs text-slate-400">
                Voting is not currently open for this election.
              </p>
            </div>
          )}
        </div>
      </section>

      {walletNotice && (
        <p className="text-xs text-amber-200/90 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25">
          {walletNotice}
        </p>
      )}

      {/* Election Selector (if multiple elections exist) */}
      {elections.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1E2D4A] pb-3">
          {elections.map((el) => (
            <button
              key={el.id}
              type="button"
              onClick={() => handleElectionSwitch(el)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                selectedElection?.id === el.id
                  ? 'bg-[#131F3A] text-cyan-300 border border-[#2B3F66]'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
            >
              {el.title} · {el.status === 'active' ? 'Active' : el.status === 'closed' ? 'Closed' : 'Upcoming'}
            </button>
          ))}
        </div>
      )}

      {/* Selected Election Overview */}
      {selectedElection ? (
        <section className="space-y-6">
          <div className="p-6 sm:p-8 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-slate-400">
                Status:{' '}
                <span
                  className={
                    selectedElection.status === 'active'
                      ? 'text-emerald-400'
                      : selectedElection.status === 'closed'
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }
                >
                  {selectedElection.status === 'active'
                    ? 'Active Voting'
                    : selectedElection.status === 'closed'
                    ? 'Closed'
                    : 'Upcoming'}
                </span>
                {' · '}
                {formatDateOnly(selectedElection.startDate)} – {formatDateOnly(selectedElection.endDate)}
                {' · '}
                {selectedElection.candidateCount} candidates
              </p>
              <h3 className="font-display text-2xl font-semibold text-white">
                {selectedElection.title}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {selectedElection.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {selectedElection.receipt && (
                <button
                  type="button"
                  onClick={() => onVerifyTx(selectedElection.receipt!.txId)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors whitespace-nowrap"
                >
                  <SearchCheck className="w-4 h-4 text-purple-300" />
                  <span>Verify My Receipt</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onSelectElection(selectedElection.id);
                  onNavigate('/vote');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap"
              >
                <Vote className="w-4 h-4" />
                <span>{selectedElection.hasVoted ? 'View Ballot Status' : 'Cast Vote'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Private Receipt Reference if already voted */}
          {selectedElection.receipt && (
            <div className="p-5 rounded-xl bg-[#0D172C] border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-emerald-400">
                  Private Verification Receipt (Candidate selection is never stored here)
                </p>
                <p className="text-sm font-mono text-white break-all">
                  Transaction ID: {selectedElection.receipt.txId}
                </p>
                <p className="text-xs text-slate-400 font-mono">
                  Block #{selectedElection.receipt.blockNumber} · Receipt Code: {selectedElection.receipt.receiptCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onVerifyTx(selectedElection.receipt!.txId)}
                className="px-4 py-2 text-xs font-semibold text-emerald-300 hover:text-emerald-200 border border-emerald-500/30 rounded-lg whitespace-nowrap shrink-0"
              >
                Open Verification
              </button>
            </div>
          )}

          {/* Available Candidates Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-semibold text-white">
                Registered Candidates
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                {candidates.length} on ballot
              </span>
            </div>

            {candidates.length === 0 ? (
              <div className="p-10 rounded-xl bg-[#0B1325] border border-[#1E2D4A] text-center text-sm text-slate-400">
                No candidates have been added to this election yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {candidates.map((c) => (
                  <article
                    key={c.id}
                    className="rounded-xl overflow-hidden bg-[#0B1325] border border-[#1E2D4A] flex flex-col"
                  >
                    <CandidateAvatar
                      src={c.avatarUrl}
                      alt={`Portrait of candidate ${c.name}`}
                      name={c.name}
                      symbol={c.symbol}
                      className="w-full h-56"
                    />
                    <div className="p-5 flex-1 flex flex-col space-y-3">
                      <div className="space-y-1">
                        <p className="text-xs font-mono text-cyan-300 flex items-center gap-1.5">
                          <CandidateSymbolIcon symbol={c.symbol} className="w-3.5 h-3.5" />
                          <span>{c.candidateCode}</span>
                          <span aria-hidden="true" className="text-slate-500">·</span>
                          <span className="text-slate-300 font-sans">{c.symbol}</span>
                        </p>
                        <h4 className="font-display text-lg font-semibold text-white">{c.name}</h4>
                        <p className="text-xs font-medium text-purple-300">{c.party}</p>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed flex-1">
                        {c.description}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <div className="p-12 rounded-xl bg-[#0B1325] border border-[#1E2D4A] text-center space-y-2">
          <p className="font-display text-lg font-semibold text-white">No elections available</p>
          <p className="text-sm text-slate-400">Check back once an administrator creates an election.</p>
        </div>
      )}
    </div>
  );
}
