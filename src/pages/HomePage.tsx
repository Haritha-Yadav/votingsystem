import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Blocks,
  FileCode2,
  Lock,
  SearchCheck,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { MetaResponse, RoutePath } from '../lib/types';
import { apiFetch } from '../lib/api';

interface HomePageProps {
  onNavigate: (route: RoutePath) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_civic_blockchain_1797955872342.jpg';
const VAULT_IMAGE = '/src/assets/images/vault_integrity_shield_1797955875428.jpg';

export function HomePage({ onNavigate }: HomePageProps) {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vaultImgFailed, setVaultImgFailed] = useState(false);

  useEffect(() => {
    apiFetch<MetaResponse>('/api/meta')
      .then(setMeta)
      .catch(() => {
        // Non-fatal on landing page
      });
  }, []);

  return (
    <div className="bg-[#060B18]">
      {/* Hero Section */}
      <section className="relative border-b border-[#1E2D4A] overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-cyan-300 tracking-wide">
              CivicChain Digital Election Infrastructure · Local SHA-256 Simulation
            </p>
            <h1 className="font-display font-bold text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.1] tracking-tight text-white text-balance">
              Blockchain-Based Secure Voting System
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Cast verifiable ballots without compromising voter privacy. CivicChain separates
              voter eligibility tracking from anonymous, hash-chained ballot records so every
              vote stays secret, immutable, and auditable.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#060B18] bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors duration-150 whitespace-nowrap"
              >
                <span>Voter Login</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors duration-150 whitespace-nowrap"
              >
                <span>Register as Voter</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => onNavigate('/verify')}
                className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition-colors"
              >
                <SearchCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>Verify a Transaction ID</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin/login')}
                className="inline-flex items-center gap-1.5 hover:text-purple-300 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                <span>Administrator Portal</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-xl overflow-hidden border border-[#1E2D4A] bg-[#0B1325] min-h-[280px] lg:min-h-full">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Translucent interlocking blockchain glass lattice inside a dark navy civic governance atrium"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#0B1325] via-[#122040] to-[#1E1438] text-center">
                  <Blocks className="w-12 h-12 text-cyan-400 mb-3" />
                  <p className="font-display font-semibold text-white">Tamper-Evident Civic Ledger</p>
                  <p className="text-xs text-slate-400 mt-1">SHA-256 hash-linked anonymous ballot blocks</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B18]/85 via-[#060B18]/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                <span className="font-medium">Privacy-Separated Ballot Architecture</span>
                <span className="font-mono text-cyan-300">SHA-256 · Proof-of-Work Chain</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Ledger Summary Strip */}
      <section className="border-b border-[#1E2D4A] bg-[#0B1325]">
        <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="text-xs text-slate-400">Registered Voters</p>
            <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
              {meta ? meta.stats.totalVoters : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Active Elections</p>
            <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-cyan-300 tabular-nums">
              {meta ? meta.stats.activeElections : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Ledger Blocks Mined</p>
            <p className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-purple-300 tabular-nums">
              {meta ? meta.stats.totalBlocks : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Chain Integrity Check</p>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-emerald-400">
              {meta ? (meta.stats.chainValid ? 'Verified Valid' : 'Check Needed') : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* How Privacy-Preserving Voting Works */}
      <section className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
        <div className="max-w-2xl mb-12 space-y-3">
          <p className="text-xs font-medium text-purple-300">Architecture & Safeguards</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            How CivicChain protects ballot secrecy and vote integrity
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Every stage of the voting lifecycle uses explicit cryptographic separation so no
            administrator or public observer can connect a voter&apos;s identity to their chosen candidate.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-4">
            <UserCheck className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-white">
              01. Eligibility Registry
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Authenticated voters are marked as having participated in a dedicated eligibility
              table. Duplicate vote attempts are immediately rejected at both the API and database level.
            </p>
            <p className="text-xs font-mono text-slate-400 pt-1">
              Stores: voter_id · election_id · voted_at
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-4">
            <Lock className="w-5 h-5 text-purple-400" />
            <h3 className="font-display text-lg font-semibold text-white">
              02. Anonymous Ballot Commitment
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Selected candidates are hashed with a random cryptographic salt into a SHA-256
              commitment. Neither voter identity nor plaintext choices appear on the public ledger.
            </p>
            <p className="text-xs font-mono text-slate-400 pt-1">
              Stores: tx_id · commitment_hash · block_hash
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#0B1325] border border-[#1E2D4A] space-y-4">
            <Blocks className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-white">
              03. Hash-Chained Ledger & Audits
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Each block embeds the previous block&apos;s SHA-256 digest and a mined nonce. Any
              unauthorized alteration invalidates the block hash and breaks every subsequent link.
            </p>
            <p className="text-xs font-mono text-slate-400 pt-1">
              Enforces: immutability · tamper detection
            </p>
          </div>
        </div>
      </section>

      {/* Split Feature: Integrity Verification & Smart Contract */}
      <section className="border-t border-[#1E2D4A] bg-[#0B1325]/60">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-xl overflow-hidden border border-[#1E2D4A] bg-[#060B18] min-h-[260px]">
              {!vaultImgFailed ? (
                <img
                  src={VAULT_IMAGE}
                  alt="Interlocking metallic and frosted glass ledger blocks forming a cryptographic chain"
                  referrerPolicy="no-referrer"
                  onError={() => setVaultImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-slate-400">
                  <ShieldCheck className="w-12 h-12 text-cyan-400" />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-cyan-300">Transparent Verification</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              Built for verifiable demonstrations and Ethereum smart contract portability
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Every ballot generates a unique transaction receipt so voters can independently confirm
              inclusion on the ledger. Interim results remain sealed until an administrator closes
              the election, and the complete Solidity <span className="font-mono text-slate-200">SecureVoting.sol</span> smart
              contract with Hardhat configuration is included alongside the live local simulation.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/ledger')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#131F3A] hover:bg-[#1B2B4E] border border-[#2B3F66] rounded-lg transition-colors"
              >
                <FileCode2 className="w-4 h-4 text-purple-300" />
                <span>Explore Blockchain Ledger</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/results')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
              >
                <span>View Election Results</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-4 border-t border-[#1E2D4A] text-xs text-slate-400 leading-relaxed">
              Academic Prototype Notice: For real-world statutory elections, additional independent
              security audits, zero-knowledge ballot proofs, hardware key management, coercion-resistant
              voter authentication, and formal election integrity testing are required.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
