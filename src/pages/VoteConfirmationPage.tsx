import { useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  SearchCheck,
} from 'lucide-react';
import type { RoutePath, VoteConfirmationReceipt } from '../lib/types';
import { formatDateTime } from '../lib/api';

interface VoteConfirmationPageProps {
  receipt: VoteConfirmationReceipt | null;
  onNavigate: (route: RoutePath) => void;
  onVerifyTx: (txId: string) => void;
}

export function VoteConfirmationPage({
  receipt,
  onNavigate,
  onVerifyTx,
}: VoteConfirmationPageProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyValue = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }).catch(() => {
      // Ignore clipboard permission errors inside restricted sandboxes
    });
  };

  const handleDownloadReceipt = () => {
    if (!receipt) return;
    const content = JSON.stringify(
      {
        network: 'CivicChain Local SHA-256 Simulation',
        electionTitle: receipt.electionTitle,
        receiptCode: receipt.receiptCode,
        txId: receipt.txId,
        blockNumber: receipt.blockNumber,
        timestamp: receipt.timestamp,
        previousHash: receipt.previousHash,
        currentHash: receipt.currentHash,
        ballotCommitmentHash: receipt.ballotCommitmentHash,
        nonce: receipt.nonce,
        privacyNote: 'Candidate choice and voter identity are omitted from public receipts.',
      },
      null,
      2
    );
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civicchain-receipt-block-${receipt.blockNumber}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (!receipt) {
    return (
      <div className="max-w-xl mx-auto p-10 rounded-xl bg-[#0B1325] border border-[#1E2D4A] text-center space-y-4">
        <Lock className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="font-display text-xl font-semibold text-white">No recent vote receipt</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Cast your ballot to generate a cryptographic transaction ID and block confirmation receipt.
          If you already voted, view your Transaction ID on the Voter Dashboard.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-[#131F3A] border border-[#2B3F66] rounded-lg"
          >
            Voter Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/verify')}
            className="px-4 py-2.5 text-xs font-semibold text-[#060B18] bg-cyan-400 rounded-lg"
          >
            Verify Existing ID
          </button>
        </div>
      </div>
    );
  }

  const hashRows = [
    { key: 'txId', label: 'Transaction ID', value: receipt.txId, accent: 'text-cyan-300' },
    { key: 'currentHash', label: 'Block Hash (SHA-256)', value: receipt.currentHash, accent: 'text-white' },
    { key: 'previousHash', label: 'Previous Block Hash', value: receipt.previousHash, accent: 'text-slate-300' },
    { key: 'commitment', label: 'Anonymous Ballot Commitment Hash', value: receipt.ballotCommitmentHash, accent: 'text-purple-300' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="p-6 sm:p-8 rounded-xl bg-[#0B1325] border border-emerald-500/35 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-400">
              Vote Confirmed · Recorded on Blockchain Ledger
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Your vote has been securely recorded
            </h2>
            <p className="text-sm text-slate-300">
              {receipt.electionTitle} — Save your Transaction ID below to verify inclusion on the ledger at any time.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[#1E2D4A]">
          <div>
            <p className="text-xs text-slate-400">Block Number</p>
            <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              #{receipt.blockNumber}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Receipt Code</p>
            <p className="mt-1 font-mono text-base font-semibold text-cyan-300">
              {receipt.receiptCode}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Timestamp · Nonce</p>
            <p className="mt-1 text-xs font-mono text-slate-200 tabular-nums">
              {formatDateTime(receipt.timestamp)} · #{receipt.nonce}
            </p>
          </div>
        </div>
      </div>

      {/* Cryptographic Hashes */}
      <div className="rounded-xl bg-[#0B1325] border border-[#1E2D4A] divide-y divide-[#1E2D4A]">
        {hashRows.map((row) => (
          <div key={row.key} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-slate-400">{row.label}</p>
              <p className={`font-mono text-xs sm:text-sm break-all ${row.accent}`}>
                {row.value}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyValue(row.key, row.value)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg shrink-0 self-start sm:self-center"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedKey === row.key ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-400 leading-relaxed flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-purple-300 shrink-0 mt-0.5" />
        <span>
          Privacy Safeguard: Neither your voter identity nor your selected candidate appears on this
          receipt or on the public blockchain ledger.
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onVerifyTx(receipt.txId)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors"
        >
          <SearchCheck className="w-4 h-4" />
          <span>Verify Transaction</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/ledger')}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors"
        >
          <Blocks className="w-4 h-4 text-purple-300" />
          <span>View Blockchain Ledger</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadReceipt}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white border border-[#1E2D4A] rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Download Receipt JSON</span>
        </button>
      </div>
    </div>
  );
}
