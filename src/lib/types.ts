export type UserRole = 'voter' | 'admin';

export type ElectionStatus = 'upcoming' | 'active' | 'closed';

export type RoutePath =
  | '/'
  | '/register'
  | '/login'
  | '/admin/login'
  | '/dashboard'
  | '/vote'
  | '/confirmation'
  | '/ledger'
  | '/verify'
  | '/admin'
  | '/admin/elections'
  | '/results';

export interface AuthUser {
  id: number;
  name: string;
  voterId: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface VoterReceiptSummary {
  txId: string;
  receiptCode: string;
  blockNumber: number;
  createdAt: string;
}

export interface VoteConfirmationReceipt {
  electionId: number;
  electionTitle: string;
  txId: string;
  receiptCode: string;
  blockNumber: number;
  timestamp: string;
  previousHash: string;
  currentHash: string;
  ballotCommitmentHash: string;
  nonce: number;
  status: string;
}

export interface ElectionSummary {
  id: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: ElectionStatus;
  createdAt: string;
  candidateCount: number;
  totalVotes: number | null;
  hasVoted: boolean;
  votedAt: string | null;
  receipt: VoterReceiptSummary | null;
}

export interface CandidateItem {
  id: number;
  electionId: number;
  candidateCode: string;
  name: string;
  party: string;
  symbol: string;
  description: string;
  avatarUrl: string;
  createdAt: string;
}

export interface ElectionDetailResponse {
  election: {
    id: number;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    status: ElectionStatus;
    createdAt: string;
    hasVoted: boolean;
    votedAt: string | null;
    receipt: VoterReceiptSummary | null;
  };
  candidates: CandidateItem[];
}

export interface BlockItem {
  blockNumber: number;
  txId: string;
  electionId: number;
  electionTitle: string;
  blockType: 'genesis' | 'ballot';
  ballotCommitmentHash: string;
  nonce: number;
  timestamp: string;
  previousHash: string;
  currentHash: string;
  difficulty: number;
}

export interface BlockValidationDetail {
  block_number: number;
  tx_id: string;
  valid: boolean;
  hashMatches: boolean;
  previousLinkMatches: boolean;
  expectedHash: string;
  storedHash: string;
  expectedPreviousHash: string;
  storedPreviousHash: string;
  reason: string | null;
}

export interface ChainValidationResult {
  valid: boolean;
  totalBlocks: number;
  invalidCount: number;
  firstInvalidBlock: number | null;
  checkedAt: string;
  details: BlockValidationDetail[];
}

export interface BlockchainResponse {
  simulationMode: boolean;
  networkName: string;
  blocks: BlockItem[];
  validation: ChainValidationResult;
}

export interface VerifyVoteResponse {
  verified: boolean;
  confirmationStatus: string;
  chainIntegrityValid: boolean;
  txId: string;
  blockNumber: number;
  timestamp: string;
  previousHash: string;
  currentHash: string;
  ballotCommitmentHash: string;
  nonce: number;
  electionTitle: string;
  electionStatus: string;
  privacyNotice: string;
}

export interface AdminOverviewResponse {
  metrics: {
    totalVoters: number;
    totalVotes: number;
    turnoutPercentage: number;
    totalElections: number;
    activeElections: number;
    closedElections: number;
    totalCandidates: number;
    totalBlocks: number;
    chainValid: boolean;
  };
  voters: Array<{
    id: number;
    name: string;
    voterId: string;
    email: string;
    createdAt: string;
  }>;
  recentBlocks: Array<{
    blockNumber: number;
    txId: string;
    blockType: 'genesis' | 'ballot';
    electionId: number;
    timestamp: string;
    currentHash: string;
    previousHash: string;
    nonce: number;
  }>;
  validation: ChainValidationResult;
}

export interface ElectionResultItem {
  candidateId: number;
  candidateCode: string;
  name: string;
  party: string;
  symbol: string;
  avatarUrl: string;
  votes: number;
  percentage: number;
}

export interface ElectionResultsResponse {
  sealed: false;
  election: {
    id: number;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    status: ElectionStatus;
  };
  totalVotes: number;
  totalRegisteredVoters: number;
  turnoutPercentage: number;
  isTie: boolean;
  winner: ElectionResultItem | null;
  winners: ElectionResultItem[];
  results: ElectionResultItem[];
}

export interface MetaResponse {
  adminEmail: string;
  simulationMode: boolean;
  networkName: string;
  stats: {
    totalVoters: number;
    totalVotes: number;
    totalBlocks: number;
    activeElections: number;
    chainValid: boolean;
  };
}
