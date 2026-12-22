import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Link2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AuthUser,
  BlockchainResponse,
  ChainValidationResult,
} from '../lib/types';
import { apiFetch, formatDateTime, truncateHash } from '../lib/api';

interface BlockchainLedgerPageProps {
  user: AuthUser | null;
  token: string | null;
}

export function BlockchainLedgerPage({ user, token }: BlockchainLedgerPageProps) {
  const [ledger, setLedger] = useState<BlockchainResponse | null>(null);
  const [validation, setValidation] = useState<ChainValidationResult | null>(null);
  const [tamperMode, setTamperMode] = useState<{
    active: boolean;
    tamperedBlockNumber: number | null;
    notice: string | null;
  }>({ active: false, tamperedBlockNumber: null, notice: null });
  const [selectedTamperBlock, setSelectedTamperBlock] = useState<string>('0');
  const [showContract, setShowContract] = useState(false);
  const [contractSource, setContractSource] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<BlockchainResponse>('/api/blockchain');
      setLedger(res);
      setValidation(res.validation);
      setTamperMode({ active: false, tamperedBlockNumber: null, notice: null });
      if (res.blocks.length > 1) {
        setSelectedTamperBlock(String(res.blocks[1].blockNumber));
      } else {
        setSelectedTamperBlock('0');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load blockchain ledger.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, []);

  const handleVerifyChain = async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await apiFetch<{ validation: ChainValidationResult }>('/api/blockchain/validate');
      setValidation(res.validation);
      setTamperMode({ active: false, tamperedBlockNumber: null, notice: null });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to validate chain.');
    } finally {
      setChecking(false);
    }
  };

  const handleSimulateTamper = async () => {
    if (!token || user?.role !== 'admin') return;
    setChecking(true);
    setError(null);
    try {
      const res = await apiFetch<{
        notice: string;
        tamperedBlockNumber: number;
        validation: ChainValidationResult;
      }>(
        '/api/blockchain/simulate-tamper',
        {
          method: 'POST',
          body: JSON.stringify({
            blockNumber: Number(selectedTamperBlock),
            alteredNote: 'Simulated unauthorized payload change',
          }),
        },
        token
      );
      setValidation(res.validation);
      setTamperMode({
        active: true,
        tamperedBlockNumber: res.tamperedBlockNumber,
        notice: res.notice,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tamper simulation failed.');
    } finally {
      setChecking(false);
    }
  };

  const handleToggleContract = async () => {
    const next = !showContract;
    setShowContract(next);
    if (next && !contractSource) {
      try {
        const res = await apiFetch<{ source: string }>('/api/contract/source');
        setContractSource(res.source);
      } catch {
        setContractSource('// Unable to load SecureVoting.sol source.');
      }
    }
  };

  const detailByBlock = new Map(
    (validation?.details || []).map((d) => [d.block_number, d])
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-amber-300">
            Local SHA-256 Blockchain Simulation · Privacy-Preserving Public Ledger
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Blockchain Transaction History
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Every vote appends an immutable block linked via SHA-256 digests. Candidate selections
            and voter identities are never stored in plaintext on this ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleToggleContract}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors whitespace-nowrap"
          >
            <FileCode2 className="w-4 h-4 text-purple-300" />
            <span>{showContract ? 'Hide Solidity Contract' : 'View Solidity Contract'}</span>
          </button>
          <button
            type="button"
            disabled={checking}
            onClick={handleVerifyChain}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{tamperMode.active ? 'Restore Verified View' : 'Verify Full Chain'}</span>
          </button>
        </div>
      </div>

      {/* Integrity Status Summary */}
      {validation && (
        <section
          className={`p-5 rounded-xl border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${
            validation.valid
              ? 'bg-emerald-500/8 border-emerald-500/30'
              : 'bg-rose-500/10 border-rose-500/40'
          }`}
        >
          <div className="flex items-start gap-3">
            {validation.valid ? (
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p
                className={`font-display text-base font-semibold ${
                  validation.valid ? 'text-emerald-300' : 'text-rose-200'
                }`}
              >
                {validation.valid
                  ? `Chain Integrity Verified — All ${validation.totalBlocks} blocks valid`
                  : `Tampering Detected — ${validation.invalidCount} block${
                      validation.invalidCount === 1 ? '' : 's'
                    } failed validation (starting at Block #${validation.firstInvalidBlock})`}
              </p>
              <p className="text-xs text-slate-300">
                {tamperMode.active && tamperMode.notice
                  ? tamperMode.notice
                  : `Every SHA-256 block hash and previous-hash link verified at ${formatDateTime(
                      validation.checkedAt
                    )}.`}
              </p>
            </div>
          </div>

          {/* Admin-only Non-Destructive Tamper Detection Simulator */}
          {user?.role === 'admin' && ledger && ledger.blocks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label htmlFor="tamper-block-select" className="text-xs text-slate-300">
                Test block:
              </label>
              <select
                id="tamper-block-select"
                value={selectedTamperBlock}
                onChange={(e) => setSelectedTamperBlock(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-[#060B18] border border-[#2B3F66] rounded-lg text-white focus:outline-none focus:border-cyan-400"
              >
                {ledger.blocks.map((b) => (
                  <option key={b.blockNumber} value={String(b.blockNumber)}>
                    Block #{b.blockNumber}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={checking}
                onClick={handleSimulateTamper}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-rose-200 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 rounded-lg transition-colors whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Simulate Tamper Test</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Optional Solidity Smart Contract Viewer */}
      {showContract && (
        <section className="rounded-xl overflow-hidden bg-[#0B1325] border border-[#1E2D4A]">
          <div className="px-5 py-3.5 border-b border-[#1E2D4A] flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-purple-300">
              contracts/SecureVoting.sol · Solidity ^0.8.20 (Hardhat Reference Contract)
            </span>
            <span className="text-xs text-slate-400">Read-only preview</span>
          </div>
          <pre className="p-5 overflow-x-auto max-h-96 text-xs font-mono leading-relaxed text-slate-200 bg-[#060B18]">
            {contractSource || 'Loading contract source...'}
          </pre>
        </section>
      )}

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Visual Linked Blocks Timeline */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-36 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
          <div className="h-36 rounded-xl bg-[#0B1325] border border-[#1E2D4A] animate-pulse" />
        </div>
      ) : !ledger || ledger.blocks.length === 0 ? (
        <div className="p-12 rounded-xl bg-[#0B1325] border border-[#1E2D4A] text-center text-sm text-slate-400">
          No blocks recorded yet.
        </div>
      ) : (
        <div className="space-y-0">
          {ledger.blocks.map((block, index) => {
            const detail = detailByBlock.get(block.blockNumber);
            const isValid = detail ? detail.valid : true;
            const isTamperedTarget =
              tamperMode.active && tamperMode.tamperedBlockNumber === block.blockNumber;

            return (
              <div key={block.blockNumber}>
                {/* Chain Link Connector */}
                {index > 0 && (
                  <div className="flex items-center justify-center py-2">
                    <div
                      className={`flex items-center gap-2 text-xs font-mono ${
                        detail && !detail.previousLinkMatches
                          ? 'text-rose-400'
                          : 'text-cyan-400/80'
                      }`}
                    >
                      <span className="h-4 w-px bg-current" aria-hidden="true" />
                      <Link2 className="w-3.5 h-3.5" />
                      <span>
                        {detail && !detail.previousLinkMatches
                          ? 'Broken Link'
                          : `Linked to Block #${block.blockNumber - 1}`}
                      </span>
                    </div>
                  </div>
                )}

                <article
                  className={`p-5 sm:p-6 rounded-xl border transition-colors ${
                    isValid
                      ? 'bg-[#0B1325] border-[#1E2D4A]'
                      : 'bg-rose-950/25 border-rose-500/50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#1E2D4A]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-mono text-base font-semibold text-white tabular-nums">
                        Block #{block.blockNumber}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-xs font-medium text-purple-300">
                        {block.blockType === 'genesis' ? 'Genesis Block' : 'Anonymous Ballot Block'}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-400">{block.electionTitle}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
                      {isValid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span className="text-emerald-400">Hash Valid</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-400" />
                          <span className="text-rose-300">
                            {isTamperedTarget ? 'Tampered Payload' : 'Invalid Hash'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-xs">
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Transaction ID</p>
                      <p className="font-mono text-cyan-300 truncate" title={block.txId}>
                        {truncateHash(block.txId, 12, 8)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Timestamp</p>
                      <p className="font-mono text-slate-200 tabular-nums">
                        {formatDateTime(block.timestamp)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Nonce · Difficulty</p>
                      <p className="font-mono text-slate-200 tabular-nums">
                        {block.nonce} · {block.difficulty} zeros
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Ballot Commitment</p>
                      <p
                        className="font-mono text-purple-300 truncate"
                        title={block.ballotCommitmentHash}
                      >
                        {truncateHash(block.ballotCommitmentHash, 10, 8)}
                      </p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4 pt-4 mt-4 border-t border-[#1E2D4A]/70 text-xs">
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Previous Block Hash</p>
                      <p
                        className="font-mono text-slate-300 break-all"
                        title={block.previousHash}
                      >
                        {block.previousHash}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-400 mb-1">Current Block Hash (SHA-256)</p>
                      <p
                        className={`font-mono break-all ${
                          isValid ? 'text-white' : 'text-rose-300'
                        }`}
                        title={block.currentHash}
                      >
                        {block.currentHash}
                      </p>
                    </div>
                  </div>

                  {!isValid && detail?.reason && (
                    <p className="mt-3 text-xs text-rose-200 font-medium">
                      Validation error: {detail.reason}
                    </p>
                  )}
                </article>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
