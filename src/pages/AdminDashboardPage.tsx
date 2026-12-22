import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Blocks,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
} from 'lucide-react';
import type {
  AdminOverviewResponse,
  ElectionSummary,
  RoutePath,
} from '../lib/types';
import { ApiError, apiFetch, formatDateTime, truncateHash } from '../lib/api';

interface AdminDashboardPageProps {
  token: string;
  onNavigate: (route: RoutePath) => void;
  onSelectElection: (electionId: number) => void;
}

export function AdminDashboardPage({
  token,
  onNavigate,
  onSelectElection,
}: AdminDashboardPageProps) {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, el] = await Promise.all([
        apiFetch<AdminOverviewResponse>('/api/admin/overview', {}, token),
        apiFetch<{ elections: ElectionSummary[] }>('/api/elections', {}, token),
      ]);
      setOverview(ov);
      setElections(el.elections);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleStatusChange = async (electionId: number, status: 'active' | 'closed') => {
    setActionBusy(electionId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/admin/elections/${electionId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token
      );
      setNotice(res.message);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update election status.');
    } finally {
      setActionBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        </div>
        <div className="h-64 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200"
        >
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {/* KPI Metrics Row */}
      {overview && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
            <p className="text-xs text-slate-400">Total Registered Voters</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums">
              {overview.metrics.totalVoters}
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
            <p className="text-xs text-slate-400">Total Votes Cast</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-cyan-300 tabular-nums">
              {overview.metrics.totalVotes}
            </p>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              {overview.metrics.turnoutPercentage}% turnout
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
            <p className="text-xs text-slate-400">Active / Total Elections</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-purple-300 tabular-nums">
              {overview.metrics.activeElections} / {overview.metrics.totalElections}
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
            <p className="text-xs text-slate-400">Blockchain Integrity</p>
            <div className="mt-2 flex items-center gap-2">
              {overview.metrics.chainValid ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="font-display text-xl font-semibold text-emerald-400">Valid</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                  <span className="font-display text-xl font-semibold text-rose-400">Alert</span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              {overview.metrics.totalBlocks} blocks mined
            </p>
          </div>
        </section>
      )}

      {/* Elections Control Panel */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-white">Elections Monitor</h2>
          <button
            type="button"
            onClick={() => onNavigate('/admin/elections')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Create / Manage Elections</span>
          </button>
        </div>

        <div className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[680px]">
            <thead>
              <tr className="border-b border-[#1E2D4A] text-xs font-medium text-slate-400">
                <th className="py-3.5 px-5">Election Title</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Candidates</th>
                <th className="py-3.5 px-4 text-right">Votes Cast</th>
                <th className="py-3.5 px-5 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2D4A]">
              {elections.map((el) => (
                <tr key={el.id} className="hover:bg-[#131F3A]/40 transition-colors">
                  <td className="py-4 px-5">
                    <p className="font-medium text-white">{el.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      {el.startDate} to {el.endDate}
                    </p>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`text-xs font-medium ${
                        el.status === 'active'
                          ? 'text-emerald-400'
                          : el.status === 'closed'
                          ? 'text-rose-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {el.status === 'active'
                        ? 'Active'
                        : el.status === 'closed'
                        ? 'Closed'
                        : 'Upcoming'}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums">
                    {el.candidateCount}
                  </td>
                  <td className="py-4 px-4 text-right font-mono text-cyan-300 tabular-nums">
                    {el.totalVotes ?? 0}
                  </td>
                  <td className="py-4 px-5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {el.status === 'upcoming' && (
                        <button
                          type="button"
                          disabled={actionBusy === el.id}
                          onClick={() => handleStatusChange(el.id, 'active')}
                          className="px-3 py-1.5 text-xs font-semibold text-[#060B18] bg-emerald-400 hover:bg-emerald-300 rounded-md whitespace-nowrap"
                        >
                          Start Election
                        </button>
                      )}
                      {el.status === 'active' && (
                        <button
                          type="button"
                          disabled={actionBusy === el.id}
                          onClick={() => handleStatusChange(el.id, 'closed')}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-500/80 hover:bg-rose-500 rounded-md whitespace-nowrap"
                        >
                          Close Election
                        </button>
                      )}
                      {el.status === 'closed' && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectElection(el.id);
                            onNavigate('/results');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-purple-500 hover:bg-purple-400 rounded-md whitespace-nowrap"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>View Results</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-column lower section: Recent Blocks & Registered Voters */}
      {overview && (
        <section className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E2D4A] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Recent Blockchain Blocks
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('/ledger')}
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
              >
                <Blocks className="w-3.5 h-3.5" />
                <span>Full Ledger</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="divide-y divide-[#1E2D4A]">
              {overview.recentBlocks.map((b) => (
                <div key={b.blockNumber} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-white tabular-nums">
                      Block #{b.blockNumber}{' '}
                      <span className="font-sans font-normal text-slate-400">
                        · {b.blockType === 'genesis' ? 'Genesis' : 'Ballot'}
                      </span>
                    </p>
                    <p className="font-mono text-cyan-300/90 truncate mt-0.5">
                      {truncateHash(b.txId, 12, 8)}
                    </p>
                  </div>
                  <p className="text-slate-400 font-mono whitespace-nowrap shrink-0 tabular-nums">
                    {formatDateTime(b.timestamp).split(',')[1] || formatDateTime(b.timestamp)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E2D4A] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Registered Voters
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                {overview.voters.length} shown
              </span>
            </div>
            <div className="divide-y divide-[#1E2D4A] max-h-80 overflow-y-auto">
              {overview.voters.map((v) => (
                <div key={v.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{v.name}</p>
                    <p className="text-slate-400 truncate mt-0.5">{v.email}</p>
                  </div>
                  <p className="font-mono text-purple-300 whitespace-nowrap shrink-0">
                    {v.voterId}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
