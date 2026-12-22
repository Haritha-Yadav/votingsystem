import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Lock,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import type { RoutePath, VerifyVoteResponse } from '../lib/types';
import { ApiError, apiFetch, formatDateTime } from '../lib/api';

interface VerifyVotePageProps {
  initialTxId?: string;
  onNavigate: (route: RoutePath) => void;
}

export function VerifyVotePage({ initialTxId = '', onNavigate }: VerifyVotePageProps) {
  const [txId, setTxId] = useState(initialTxId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyVoteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (idToCheck: string) => {
    const cleaned = idToCheck.trim();
    if (!cleaned) {
      setError('Enter a Transaction ID to verify.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiFetch<VerifyVoteResponse>(
        `/api/votes/verify/${encodeURIComponent(cleaned)}`
      );
      setResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to verify this Transaction ID.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTxId) {
      setTxId(initialTxId);
      runVerification(initialTxId);
    }
  }, [initialTxId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runVerification(txId);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-cyan-300">Public Receipt Audit</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Verify Recorded Vote
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
          Enter a Transaction ID from your confirmation receipt to verify that your ballot is anchored
          on the CivicChain ledger. For ballot secrecy, verification never reveals voter identity or
          candidate selection.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col sm:flex-row gap-3"
      >
        <label htmlFor="verify-tx-input" className="sr-only">
          Transaction ID
        </label>
        <input
          id="verify-tx-input"
          type="text"
          value={txId}
          onChange={(e) => setTxId(e.target.value)}
          placeholder="0x..."
          className="flex-1 px-4 py-3 text-sm font-mono bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
        >
          <SearchCheck className="w-4 h-4" />
          <span>{loading ? 'Checking...' : 'Verify Vote'}</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-sm text-rose-200"
        >
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] overflow-hidden">
          <div className="p-6 border-b border-[#1E2D4A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.chainIntegrityValid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p
                  className={`text-xs font-medium ${
                    result.chainIntegrityValid ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {result.confirmationStatus}
                </p>
                <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                  {result.electionTitle}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/ledger')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg whitespace-nowrap self-start sm:self-center"
            >
              Inspect Block #{result.blockNumber}
            </button>
          </div>

          <div className="p-6 grid sm:grid-cols-3 gap-5 border-b border-[#1E2D4A]">
            <div>
              <p className="text-xs text-slate-400">Block Number</p>
              <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                #{result.blockNumber}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Recorded Timestamp</p>
              <p className="mt-1 font-mono text-xs text-slate-200 tabular-nums">
                {formatDateTime(result.timestamp)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Mining Nonce</p>
              <p className="mt-1 font-mono text-lg font-semibold text-cyan-300 tabular-nums">
                {result.nonce}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div>
              <p className="text-xs text-slate-400 mb-1">Transaction ID</p>
              <p className="font-mono text-xs sm:text-sm text-cyan-300 break-all">{result.txId}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Current Block Hash (SHA-256)</p>
              <p className="font-mono text-xs sm:text-sm text-white break-all">
                {result.currentHash}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Previous Block Hash</p>
              <p className="font-mono text-xs sm:text-sm text-slate-300 break-all">
                {result.previousHash}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Ballot Commitment Hash</p>
              <p className="font-mono text-xs sm:text-sm text-purple-300 break-all">
                {result.ballotCommitmentHash}
              </p>
            </div>
          </div>

          <div className="px-6 py-4 bg-[#060B18] border-t border-[#1E2D4A] flex items-start gap-2.5 text-xs text-slate-400">
            <Lock className="w-3.5 h-3.5 text-purple-300 shrink-0 mt-0.5" />
            <span>{result.privacyNotice}</span>
          </div>
        </div>
      )}
    </div>
  );
}
