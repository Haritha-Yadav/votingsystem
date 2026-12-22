import { useEffect, useState } from 'react';
import {
  Award,
  Download,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AuthUser,
  ElectionResultsResponse,
  ElectionSummary,
  RoutePath,
} from '../lib/types';
import { ApiError, apiFetch } from '../lib/api';
import { CandidateAvatar } from '../components/Icons';

interface ElectionResultsPageProps {
  token: string | null;
  user: AuthUser | null;
  initialElectionId: number | null;
  onNavigate: (route: RoutePath) => void;
}

const CHART_COLORS = ['#22D3EE', '#A855F7', '#10B981', '#F59E0B', '#38BDF8', '#EC4899'];

export function ElectionResultsPage({
  token,
  user,
  initialElectionId,
  onNavigate,
}: ElectionResultsPageProps) {
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialElectionId);
  const [results, setResults] = useState<ElectionResultsResponse | null>(null);
  const [sealedInfo, setSealedInfo] = useState<{
    message: string;
    title: string;
    status: string;
    totalVotes: number | null;
    totalRegisteredVoters: number | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ elections: ElectionSummary[] }>('/api/elections', {}, token)
      .then((res) => {
        setElections(res.elections);
        if (!selectedId && res.elections.length > 0) {
          const closed = res.elections.find((e) => e.status === 'closed');
          setSelectedId((closed || res.elections[0]).id);
        }
      })
      .catch(() => {
        setError('Unable to load elections.');
        setLoading(false);
      });
  }, [token]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setResults(null);
    setSealedInfo(null);

    apiFetch<ElectionResultsResponse>(`/api/elections/${selectedId}/results`, {}, token)
      .then((res) => {
        if (active) setResults(res);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403 && err.data.sealed) {
          const elData = err.data.election as { title?: string; status?: string } | undefined;
          setSealedInfo({
            message: err.message,
            title: elData?.title || 'Selected Election',
            status: elData?.status || 'active',
            totalVotes: typeof err.data.totalVotes === 'number' ? err.data.totalVotes : null,
            totalRegisteredVoters:
              typeof err.data.totalRegisteredVoters === 'number'
                ? err.data.totalRegisteredVoters
                : null,
          });
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load election results.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, token]);

  const handleExportCsv = () => {
    if (!results) return;
    const header = 'Candidate ID,Candidate Name,Party,Votes,Percentage\n';
    const rows = results.results
      .map(
        (r) =>
          `"${r.candidateCode}","${r.name.replace(/"/g, '""')}","${r.party.replace(/"/g, '""')}",${r.votes},${r.percentage}%`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civicchain-results-election-${results.election.id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium text-purple-300">Audited Election Tallies</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Election Results
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            Results remain cryptographically sealed during active voting and are automatically
            calculated from anonymous ballot records once an administrator closes the election.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {elections.length > 0 && (
            <select
              aria-label="Select election"
              value={selectedId ?? ''}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="px-3.5 py-2.5 text-xs font-medium bg-[#0B1325] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
            >
              {elections.map((el) => (
                <option key={el.id} value={el.id}>
                  {el.title} ({el.status})
                </option>
              ))}
            </select>
          )}
          {results && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-72 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
      ) : sealedInfo ? (
        <div className="p-8 sm:p-10 rounded-xl bg-[#0B1325] border border-[#2B3F66] text-center max-w-2xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#131F3A] border border-[#2B3F66] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-purple-300" />
          </div>
          <h3 className="font-display text-xl font-semibold text-white">
            Results Sealed — {sealedInfo.title}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">{sealedInfo.message}</p>
          {sealedInfo.totalVotes !== null && sealedInfo.totalRegisteredVoters !== null && (
            <p className="text-xs font-mono text-cyan-300 pt-1 tabular-nums">
              Administrator Turnout Monitor: {sealedInfo.totalVotes} of{' '}
              {sealedInfo.totalRegisteredVoters} registered voters have cast ballots.
            </p>
          )}
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {user?.role === 'admin' ? (
              <button
                type="button"
                onClick={() => onNavigate('/admin/elections')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-purple-500 hover:bg-purple-400 rounded-lg"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Go to Close Election</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/ledger')}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#131F3A] border border-[#2B3F66] rounded-lg"
              >
                Inspect Blockchain Ledger
              </button>
            )}
          </div>
        </div>
      ) : error ? (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      ) : results ? (
        <div className="space-y-8">
          {/* Winner Spotlight & Totals */}
          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B1325] border border-cyan-400/35 flex flex-col sm:flex-row sm:items-center gap-5">
              {results.winner ? (
                <>
                  <CandidateAvatar
                    src={results.winner.avatarUrl}
                    alt={results.winner.name}
                    name={results.winner.name}
                    symbol={results.winner.symbol}
                    className="w-24 h-24 rounded-xl shrink-0"
                  />
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-cyan-300">
                      <Award className="w-4 h-4" />
                      <span>Declared Winner</span>
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white">
                      {results.winner.name}
                    </h3>
                    <p className="text-sm text-purple-300">{results.winner.party}</p>
                    <p className="text-sm font-mono text-slate-200 pt-1 tabular-nums">
                      {results.winner.votes} votes · {results.winner.percentage}% of total ballots
                    </p>
                  </div>
                </>
              ) : results.isTie ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-amber-300">Result Status: Tie</p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Tied between {results.winners.map((w) => w.name).join(' & ')}
                  </h3>
                  <p className="text-sm text-slate-300 tabular-nums">
                    Each tied candidate received {results.winners[0]?.votes ?? 0} votes.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-400">Final Outcome</p>
                  <h3 className="font-display text-xl font-semibold text-white">
                    No ballots were cast before closure
                  </h3>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col justify-center">
                <p className="text-xs text-slate-400">Total Votes Counted</p>
                <p className="mt-1 font-mono text-3xl font-semibold text-white tabular-nums">
                  {results.totalVotes}
                </p>
              </div>
              <div className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col justify-center">
                <p className="text-xs text-slate-400">Voter Turnout</p>
                <p className="mt-1 font-mono text-3xl font-semibold text-purple-300 tabular-nums">
                  {results.turnoutPercentage}%
                </p>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  of {results.totalRegisteredVoters} registered
                </p>
              </div>
            </div>
          </section>

          {/* Charts: Bar Chart + Pie Chart */}
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
              <h3 className="font-display text-base font-semibold text-white mb-4">
                Vote Count by Candidate
              </h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={results.results} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2D4A" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#94A3B8', fontSize: 12 }}
                      axisLine={{ stroke: '#1E2D4A' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#94A3B8', fontSize: 12 }}
                      axisLine={{ stroke: '#1E2D4A' }}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#060B18',
                        borderColor: '#2B3F66',
                        borderRadius: '8px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="votes" name="Votes" radius={[6, 6, 0, 0]}>
                      {results.results.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A]">
              <h3 className="font-display text-base font-semibold text-white mb-4">
                Vote Share Percentage
              </h3>
              <div className="h-72 w-full">
                {results.totalVotes > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={results.results}
                        dataKey="votes"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={56}
                        outerRadius={92}
                        paddingAngle={2}
                      >
                        {results.results.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, _name: unknown, entry: { payload?: { percentage?: number } }) => [
                          `${String(value)} votes (${entry?.payload?.percentage ?? 0}%)`,
                          'Total',
                        ]}
                        contentStyle={{
                          backgroundColor: '#060B18',
                          borderColor: '#2B3F66',
                          borderRadius: '8px',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', color: '#CBD5E1' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No vote data to display.
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Breakdown Table */}
          <section className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead>
                <tr className="border-b border-[#1E2D4A] text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-5">Candidate</th>
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Party / Organization</th>
                  <th className="py-3.5 px-4 text-right">Votes</th>
                  <th className="py-3.5 px-5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2D4A]">
                {results.results.map((r, idx) => (
                  <tr key={r.candidateId} className="hover:bg-[#131F3A]/40">
                    <td className="py-3.5 px-5 font-medium text-white flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        aria-hidden="true"
                      />
                      <span>{r.name}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                      {r.candidateCode}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">{r.party}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-white tabular-nums">
                      {r.votes}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-cyan-300 tabular-nums">
                      {r.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      ) : null}
    </div>
  );
}
