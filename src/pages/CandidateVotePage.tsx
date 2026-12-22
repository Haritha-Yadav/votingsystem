import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  SearchCheck,
  ShieldCheck,
  Vote,
  X,
} from 'lucide-react';
import type {
  CandidateItem,
  ElectionDetailResponse,
  RoutePath,
  VoteConfirmationReceipt,
} from '../lib/types';
import { ApiError, apiFetch, formatDateTime } from '../lib/api';
import { CandidateAvatar, CandidateSymbolIcon } from '../components/Icons';

interface CandidateVotePageProps {
  token: string;
  electionId: number | null;
  onVoteConfirmed: (receipt: VoteConfirmationReceipt) => void;
  onNavigate: (route: RoutePath) => void;
  onVerifyTx: (txId: string) => void;
}

export function CandidateVotePage({
  token,
  electionId,
  onVoteConfirmed,
  onNavigate,
  onVerifyTx,
}: CandidateVotePageProps) {
  const [detail, setDetail] = useState<ElectionDetailResponse | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        let targetId = electionId;
        if (!targetId) {
          const list = await apiFetch<{ elections: Array<{ id: number; status: string }> }>(
            '/api/elections',
            {},
            token
          );
          const pick = list.elections.find((e) => e.status === 'active') || list.elections[0];
          targetId = pick?.id ?? null;
        }
        if (!targetId) {
          if (active) setDetail(null);
          return;
        }
        const res = await apiFetch<ElectionDetailResponse>(
          `/api/elections/${targetId}`,
          {},
          token
        );
        if (active) setDetail(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load ballot.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token, electionId]);

  const selectedCandidate: CandidateItem | null =
    detail?.candidates.find((c) => c.id === selectedCandidateId) ?? null;

  const handleCastConfirm = async () => {
    if (!detail || !selectedCandidate) return;
    setSubmitting(true);
    setError(null);
    setDuplicateMessage(null);

    try {
      const res = await apiFetch<{ receipt: VoteConfirmationReceipt }>(
        '/api/votes/cast',
        {
          method: 'POST',
          body: JSON.stringify({
            electionId: detail.election.id,
            candidateId: selectedCandidate.id,
          }),
        },
        token
      );
      setShowConfirmModal(false);
      onVoteConfirmed(res.receipt);
    } catch (err) {
      setShowConfirmModal(false);
      if (err instanceof ApiError && err.status === 409) {
        setDuplicateMessage(err.message);
      } else {
        setError(err instanceof ApiError ? err.message : 'Failed to cast vote.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        <div className="grid md:grid-cols-3 gap-6">
          <div className="h-72 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-72 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-72 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="p-12 rounded-xl bg-[#0B1325] border border-[#1E2D4A] text-center space-y-3">
        <p className="font-display text-xl font-semibold text-white">No election selected</p>
        <p className="text-sm text-slate-400">Return to the dashboard to choose an election.</p>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="px-4 py-2 text-xs font-semibold text-[#060B18] bg-cyan-400 rounded-lg"
        >
          Go to Dashboard
        </button>
      </div>
    );
  }

  const alreadyVoted = detail.election.hasVoted;
  const isClosed = detail.election.status === 'closed';
  const isUpcoming = detail.election.status === 'upcoming';

  // Trigger a real backend duplicate-check call to visibly demonstrate enforcement in Step 12
  const handleTestDuplicateCheck = async () => {
    if (!detail.candidates[0]) return;
    setError(null);
    try {
      await apiFetch(
        '/api/votes/cast',
        {
          method: 'POST',
          body: JSON.stringify({
            electionId: detail.election.id,
            candidateId: detail.candidates[0].id,
          }),
        },
        token
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDuplicateMessage(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to verify voting status.');
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Election Banner */}
      <section className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-2">
        <p className="text-xs font-medium text-cyan-300">
          Secure Ballot ·{' '}
          {detail.election.status === 'active'
            ? 'Voting Open'
            : detail.election.status === 'closed'
            ? 'Voting Closed'
            : 'Upcoming'}
        </p>
        <h2 className="font-display text-2xl font-semibold text-white">{detail.election.title}</h2>
        <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
          Select one candidate below. Your identity is verified strictly in the eligibility registry,
          while your ballot choice is hashed anonymously into the blockchain ledger.
        </p>
      </section>

      {/* Duplicate Voting Prevention Banner */}
      {(alreadyVoted || duplicateMessage) && (
        <div
          role="alert"
          className="p-5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-display font-semibold text-amber-200">
                Duplicate Voting Prevented
              </p>
              <p className="text-sm text-amber-100/90">
                {duplicateMessage ||
                  `Your voter account has already cast a vote in this election${
                    detail.election.votedAt ? ` on ${formatDateTime(detail.election.votedAt)}` : ''
                  }. One-person-one-vote enforcement prevents modifying or resubmitting a ballot.`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleTestDuplicateCheck}
              className="px-4 py-2 text-xs font-semibold text-amber-200 bg-[#060B18] hover:bg-[#131F3A] border border-amber-500/35 rounded-lg whitespace-nowrap"
            >
              Verify Duplicate Block
            </button>
            {detail.election.receipt && (
              <button
                type="button"
                onClick={() => onVerifyTx(detail.election.receipt!.txId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg whitespace-nowrap"
              >
                <SearchCheck className="w-3.5 h-3.5" />
                <span>Verify Receipt</span>
              </button>
            )}
          </div>
        </div>
      )}

      {isClosed && (
        <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-display font-semibold text-rose-200">This election has closed</p>
            <p className="text-sm text-rose-100/80">
              No further ballots are accepted. Final results are now available to view.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/results')}
            className="px-4 py-2 text-xs font-semibold text-white bg-purple-500 hover:bg-purple-400 rounded-lg whitespace-nowrap"
          >
            View Results
          </button>
        </div>
      )}

      {isUpcoming && (
        <div className="p-5 rounded-xl bg-[#131F3A] border border-[#2B3F66] text-sm text-slate-200">
          This election is scheduled as Upcoming. Voting will open once an administrator starts the election.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Candidate Selection Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {detail.candidates.map((c) => {
          const isSelected = selectedCandidateId === c.id;
          const canSelect = !alreadyVoted && detail.election.status === 'active';
          return (
            <button
              key={c.id}
              type="button"
              disabled={!canSelect}
              onClick={() => setSelectedCandidateId(c.id)}
              className={`text-left rounded-xl overflow-hidden bg-[#0B1325] border transition-colors duration-150 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isSelected
                  ? 'border-cyan-400 bg-[#0F1B35]'
                  : 'border-[#1E2D4A] hover:border-[#2B3F66]'
              } ${!canSelect ? 'opacity-75 cursor-not-allowed' : ''}`}
            >
              <CandidateAvatar
                src={c.avatarUrl}
                alt={`Candidate ${c.name}`}
                name={c.name}
                symbol={c.symbol}
                className="w-full h-56"
              />
              <div className="p-5 flex-1 flex flex-col space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-cyan-300 flex items-center gap-1.5">
                      <CandidateSymbolIcon symbol={c.symbol} className="w-3.5 h-3.5" />
                      <span>{c.candidateCode}</span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span className="font-sans text-slate-300">{c.symbol}</span>
                    </p>
                    <h3 className="font-display text-lg font-semibold text-white">{c.name}</h3>
                    <p className="text-xs font-medium text-purple-300">{c.party}</p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-1 ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-400 text-[#060B18]'
                        : 'border-slate-500'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-4 h-4" />}
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed flex-1">
                  {c.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Action Footer */}
      {detail.election.status === 'active' && !alreadyVoted && (
        <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-slate-300">
            {selectedCandidate ? (
              <span>
                Selected: <strong className="text-white">{selectedCandidate.name}</strong> ({selectedCandidate.party})
              </span>
            ) : (
              <span>Select a candidate above to continue.</span>
            )}
          </div>
          <button
            type="button"
            disabled={!selectedCandidate}
            onClick={() => setShowConfirmModal(true)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
          >
            <Vote className="w-4 h-4" />
            <span>Cast Vote</span>
          </button>
        </div>
      )}

      {/* Pre-Submission Confirmation Modal */}
      {showConfirmModal && selectedCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-ballot-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl bg-[#0B1325] border border-[#2B3F66] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-cyan-300">Final Ballot Confirmation</p>
                <h3 id="confirm-ballot-title" className="font-display text-xl font-semibold text-white">
                  Confirm your vote submission
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-md"
                aria-label="Close confirmation dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#060B18] border border-[#1E2D4A] space-y-1">
              <p className="text-xs text-slate-400">{detail.election.title}</p>
              <p className="font-display text-lg font-semibold text-white">
                {selectedCandidate.name}
              </p>
              <p className="text-xs text-purple-300">
                {selectedCandidate.party} · {selectedCandidate.candidateCode}
              </p>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
              <Lock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <p>
                Once submitted, your vote is sealed into an immutable SHA-256 blockchain block and
                cannot be changed, retracted, or viewed alongside your identity.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2.5 text-sm font-medium text-slate-200 bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleCastConfirm}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{submitting ? 'Mining Block...' : 'Submit Final Vote'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
