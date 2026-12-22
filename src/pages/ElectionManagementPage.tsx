import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Lock,
  Plus,
  UserPlus,
} from 'lucide-react';
import type { ElectionSummary, RoutePath } from '../lib/types';
import { ApiError, apiFetch } from '../lib/api';

interface ElectionManagementPageProps {
  token: string;
  onNavigate: (route: RoutePath) => void;
  onSelectElection: (electionId: number) => void;
}

export function ElectionManagementPage({
  token,
  onNavigate,
  onSelectElection,
}: ElectionManagementPageProps) {
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Election Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [creatingElection, setCreatingElection] = useState(false);

  // Add Candidate Form
  const [targetElectionId, setTargetElectionId] = useState<string>('');
  const [candidateCode, setCandidateCode] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [party, setParty] = useState('');
  const [symbol, setSymbol] = useState('Shield');
  const [candidateDesc, setCandidateDesc] = useState('');
  const [addingCandidate, setAddingCandidate] = useState(false);

  const loadElections = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ elections: ElectionSummary[] }>('/api/elections', {}, token);
      setElections(res.elections);
      if (!targetElectionId) {
        const openEl = res.elections.find((e) => e.status !== 'closed') || res.elections[0];
        if (openEl) setTargetElectionId(String(openEl.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load elections.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadElections();
  }, [token]);

  const handleCreateElection = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setCreatingElection(true);
    try {
      const res = await apiFetch<{ message: string; election: ElectionSummary }>(
        '/api/admin/elections',
        {
          method: 'POST',
          body: JSON.stringify({ title, description, startDate, endDate }),
        },
        token
      );
      setNotice(res.message);
      setTitle('');
      setDescription('');
      setTargetElectionId(String(res.election.id));
      await loadElections();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create election.');
    } finally {
      setCreatingElection(false);
    }
  };

  const handleAddCandidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetElectionId) {
      setError('Select an election first.');
      return;
    }
    setError(null);
    setNotice(null);
    setAddingCandidate(true);
    try {
      const res = await apiFetch<{ message: string }>(
        `/api/admin/elections/${targetElectionId}/candidates`,
        {
          method: 'POST',
          body: JSON.stringify({
            candidateCode,
            name: candidateName,
            party,
            symbol,
            description: candidateDesc,
          }),
        },
        token
      );
      setNotice(res.message);
      setCandidateCode('');
      setCandidateName('');
      setParty('');
      setCandidateDesc('');
      await loadElections();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add candidate.');
    } finally {
      setAddingCandidate(false);
    }
  };

  const handleStatusUpdate = async (electionId: number, status: 'active' | 'closed') => {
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
      await loadElections();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="p-4 rounded-xl bg-[#0D172C] border border-[#1E2D4A] flex items-start gap-3 text-xs text-slate-300">
        <Lock className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
        <p>
          Immutability Rule: Administrators can create elections, register candidates, and open or
          close voting windows, but can never modify, inspect individually, or delete recorded votes.
        </p>
      </div>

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

      {/* Existing Elections List */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-white">All Elections</h2>
        {loading ? (
          <div className="h-32 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        ) : (
          <div className="grid gap-4">
            {elections.map((el) => (
              <div
                key={el.id}
                className="p-5 rounded-xl bg-[#0B1325] border border-[#1E2D4A] flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-400">
                    <span
                      className={
                        el.status === 'active'
                          ? 'text-emerald-400'
                          : el.status === 'closed'
                          ? 'text-rose-300'
                          : 'text-amber-300'
                      }
                    >
                      {el.status === 'active'
                        ? 'Active'
                        : el.status === 'closed'
                        ? 'Closed'
                        : 'Upcoming'}
                    </span>
                    {' · '}
                    {el.startDate} – {el.endDate}
                    {' · '}
                    {el.candidateCount} candidates
                    {' · '}
                    {el.totalVotes ?? 0} votes cast
                  </p>
                  <h3 className="font-display text-lg font-semibold text-white">{el.title}</h3>
                  <p className="text-xs text-slate-300 max-w-2xl">{el.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {el.status === 'upcoming' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(el.id, 'active')}
                      className="px-4 py-2 text-xs font-semibold text-[#060B18] bg-emerald-400 hover:bg-emerald-300 rounded-lg whitespace-nowrap"
                    >
                      Start Election
                    </button>
                  )}
                  {el.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(el.id, 'closed')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-rose-500/80 hover:bg-rose-500 rounded-lg whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-purple-500 hover:bg-purple-400 rounded-lg whitespace-nowrap"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Open Results</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create Election & Add Candidate Forms */}
      <section className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateElection}
          className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-white">Create New Election</h3>
          </div>

          <div>
            <label htmlFor="el-title" className="block text-xs font-medium text-slate-300 mb-1.5">
              Election Title
            </label>
            <input
              id="el-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 2027 Student Senate Election"
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="el-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              id="el-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the purpose and eligibility rules of this election..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="el-start" className="block text-xs font-medium text-slate-300 mb-1.5">
                Start Date
              </label>
              <input
                id="el-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="el-end" className="block text-xs font-medium text-slate-300 mb-1.5">
                End Date
              </label>
              <input
                id="el-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingElection}
            className="w-full py-2.5 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors"
          >
            {creatingElection ? 'Creating Election...' : 'Create Election'}
          </button>
        </form>

        <form
          onSubmit={handleAddCandidate}
          className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-purple-400" />
            <h3 className="font-display text-lg font-semibold text-white">Add Candidate</h3>
          </div>

          <div>
            <label htmlFor="cand-el" className="block text-xs font-medium text-slate-300 mb-1.5">
              Target Election
            </label>
            <select
              id="cand-el"
              required
              value={targetElectionId}
              onChange={(e) => setTargetElectionId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
            >
              {elections
                .filter((el) => el.status !== 'closed')
                .map((el) => (
                  <option key={el.id} value={String(el.id)}>
                    {el.title} ({el.status})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cand-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                Candidate ID
              </label>
              <input
                id="cand-code"
                type="text"
                required
                value={candidateCode}
                onChange={(e) => setCandidateCode(e.target.value.toUpperCase())}
                placeholder="e.g. CND-201"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="cand-symbol" className="block text-xs font-medium text-slate-300 mb-1.5">
                Symbol
              </label>
              <select
                id="cand-symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="Shield">Shield</option>
                <option value="Compass">Compass</option>
                <option value="Scale">Scale</option>
                <option value="Leaf">Leaf</option>
                <option value="Globe">Globe</option>
                <option value="Landmark">Landmark</option>
                <option value="Zap">Zap</option>
                <option value="Award">Award</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cand-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Candidate Name
              </label>
              <input
                id="cand-name"
                type="text"
                required
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="cand-party" className="block text-xs font-medium text-slate-300 mb-1.5">
                Party / Organization
              </label>
              <input
                id="cand-party"
                type="text"
                required
                value={party}
                onChange={(e) => setParty(e.target.value)}
                placeholder="Coalition or group"
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cand-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
              Description / Manifesto
            </label>
            <textarea
              id="cand-desc"
              rows={2}
              required
              value={candidateDesc}
              onChange={(e) => setCandidateDesc(e.target.value)}
              placeholder="Brief candidate platform summary..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B18] border border-[#2B3F66] rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={addingCandidate}
            className="w-full py-2.5 text-sm font-semibold text-white bg-purple-500 hover:bg-purple-400 disabled:opacity-60 rounded-lg transition-colors"
          >
            {addingCandidate ? 'Adding Candidate...' : 'Add Candidate'}
          </button>
        </form>
      </section>
    </div>
  );
}
