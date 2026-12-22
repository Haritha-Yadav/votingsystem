import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db, getDemoAccountCredentials, initDatabase } from './server/db.ts';
import {
  computeBallotCommitment,
  generateReceiptCode,
  generateSalt,
  generateTransactionId,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './server/crypto.ts';
import {
  GENESIS_PREVIOUS_HASH,
  mineBlock,
  simulateTamperValidation,
  validateChain,
  type BlockRecord,
} from './server/blockchain.ts';

declare global {
  namespace Express {
    interface Request {
      authUser?: SessionPayload;
    }
  }
}

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Minimal security headers compatible with iframe embedding
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Authentication helpers
function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  req.authUser = payload;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required for this action.' });
      return;
    }
    next();
  });
}

function getOptionalAuth(req: Request): SessionPayload | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifySessionToken(token);
}

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  voterId: z
    .string()
    .trim()
    .min(4, 'Voter ID must be at least 4 characters.')
    .max(30)
    .regex(/^[A-Za-z0-9-]+$/, 'Voter ID may only contain letters, numbers, and hyphens.'),
  email: z.string().trim().email('Please provide a valid email address.').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(100),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Email or Voter ID is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const createElectionSchema = z.object({
  title: z.string().trim().min(4, 'Election title must be at least 4 characters.').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(600),
  startDate: z.string().trim().min(8, 'Valid start date is required.'),
  endDate: z.string().trim().min(8, 'Valid end date is required.'),
});

const addCandidateSchema = z.object({
  candidateCode: z
    .string()
    .trim()
    .min(2, 'Candidate ID is required.')
    .max(24)
    .regex(/^[A-Za-z0-9-]+$/, 'Candidate ID may only contain letters, numbers, and hyphens.'),
  name: z.string().trim().min(2, 'Candidate name is required.').max(80),
  party: z.string().trim().min(2, 'Party or organization is required.').max(80),
  symbol: z.string().trim().min(2, 'Symbol name is required.').max(30),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(400),
  avatarUrl: z.string().trim().optional().default(''),
});

const castVoteSchema = z.object({
  electionId: z.number().int().positive(),
  candidateId: z.number().int().positive(),
});

const statusUpdateSchema = z.object({
  status: z.enum(['upcoming', 'active', 'closed']),
});

const tamperSimSchema = z.object({
  blockNumber: z.number().int().nonnegative(),
  alteredNote: z.string().trim().min(1).max(100).default('Modified ballot payload'),
});

// Safe candidate avatar URL validator (only allows relative paths under /src/assets/ or empty)
function sanitizeAvatarUrl(raw?: string): string {
  if (!raw) return '';
  if (raw.startsWith('/src/assets/images/') && !raw.includes('..')) {
    return raw;
  }
  return '';
}

// ---------- SYSTEM INFO ----------
app.get('/api/meta', (_req, res) => {
  const totalVoters = (
    db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'voter'`).get() as { count: number }
  ).count;
  const totalVotes = (
    db.prepare(`SELECT COUNT(*) as count FROM anonymous_ballots`).get() as { count: number }
  ).count;
  const totalBlocks = (
    db.prepare(`SELECT COUNT(*) as count FROM blockchain_blocks`).get() as { count: number }
  ).count;
  const activeElections = (
    db.prepare(`SELECT COUNT(*) as count FROM elections WHERE status = 'active'`).get() as {
      count: number;
    }
  ).count;
  const blocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];
  const integrity = validateChain(blocks);
  const demoInfo = getDemoAccountCredentials();

  res.json({
    ...demoInfo,
    stats: {
      totalVoters,
      totalVotes,
      totalBlocks,
      activeElections,
      chainValid: integrity.valid,
    },
  });
});

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const name = parsed.data.name;
  const voterId = parsed.data.voterId.toUpperCase();
  const email = parsed.data.email.toLowerCase();
  const passwordHash = hashPassword(parsed.data.password);

  const dupEmail = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (dupEmail) {
    res.status(409).json({ error: 'An account with this email address is already registered.' });
    return;
  }

  const dupVoterId = db.prepare(`SELECT id FROM users WHERE voter_id = ?`).get(voterId);
  if (dupVoterId) {
    res.status(409).json({ error: 'This Voter ID is already registered. Duplicate registrations are blocked.' });
    return;
  }

  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO users (name, voter_id, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'voter', ?)`
    )
    .run(name, voterId, email, passwordHash, createdAt);

  const userId = Number(result.lastInsertRowid);
  const token = signSessionToken({
    sub: userId,
    role: 'voter',
    voterId,
    name,
    email,
  });

  res.status(201).json({
    message: 'Voter registration successful.',
    token,
    user: { id: userId, name, voterId, email, role: 'voter', createdAt },
  });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const identifier = parsed.data.identifier.trim();
  const password = parsed.data.password;

  const user = db
    .prepare(
      `SELECT id, name, voter_id, email, password_hash, role, created_at
       FROM users
       WHERE LOWER(email) = LOWER(?) OR UPPER(voter_id) = UPPER(?)`
    )
    .get(identifier, identifier) as
    | {
        id: number;
        name: string;
        voter_id: string;
        email: string;
        password_hash: string;
        role: 'voter' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email/Voter ID or password.' });
    return;
  }

  const token = signSessionToken({
    sub: user.id,
    role: user.role,
    voterId: user.voter_id,
    name: user.name,
    email: user.email,
  });

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      voterId: user.voter_id,
      email: user.email,
      role: user.role,
      createdAt: user.created_at,
    },
  });
});

app.post('/api/auth/admin/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin credentials.' });
    return;
  }

  const identifier = parsed.data.identifier.trim();
  const password = parsed.data.password;

  const user = db
    .prepare(
      `SELECT id, name, voter_id, email, password_hash, role, created_at
       FROM users
       WHERE role = 'admin' AND (LOWER(email) = LOWER(?) OR UPPER(voter_id) = UPPER(?))`
    )
    .get(identifier, identifier) as
    | {
        id: number;
        name: string;
        voter_id: string;
        email: string;
        password_hash: string;
        role: 'admin';
        created_at: string;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const token = signSessionToken({
    sub: user.id,
    role: 'admin',
    voterId: user.voter_id,
    name: user.name,
    email: user.email,
  });

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      voterId: user.voter_id,
      email: user.email,
      role: user.role,
      createdAt: user.created_at,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db
    .prepare(`SELECT id, name, voter_id, email, role, created_at FROM users WHERE id = ?`)
    .get(req.authUser!.sub) as
    | {
        id: number;
        name: string;
        voter_id: string;
        email: string;
        role: 'voter' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  res.json({
    user: {
      id: user.id,
      name: user.name,
      voterId: user.voter_id,
      email: user.email,
      role: user.role,
      createdAt: user.created_at,
    },
  });
});

// ---------- ELECTIONS & CANDIDATES ----------
app.get('/api/elections', (req, res) => {
  const auth = getOptionalAuth(req);
  const elections = db
    .prepare(`SELECT * FROM elections ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END, id DESC`)
    .all() as unknown as Array<{
      id: number;
      title: string;
      description: string;
      start_date: string;
      end_date: string;
      status: 'upcoming' | 'active' | 'closed';
      created_at: string;
    }>;

  const enriched = elections.map((el) => {
    const candidateCount = (
      db.prepare(`SELECT COUNT(*) as count FROM candidates WHERE election_id = ?`).get(el.id) as {
        count: number;
      }
    ).count;

    const totalVotes = (
      db.prepare(`SELECT COUNT(*) as count FROM anonymous_ballots WHERE election_id = ?`).get(el.id) as {
        count: number;
      }
    ).count;

    let hasVoted = false;
    let votedAt: string | null = null;
    let receipt: { txId: string; receiptCode: string; blockNumber: number; createdAt: string } | null = null;

    if (auth && auth.role === 'voter') {
      const eligibility = db
        .prepare(`SELECT voted_at FROM voter_eligibility WHERE election_id = ? AND user_id = ?`)
        .get(el.id, auth.sub) as { voted_at: string } | undefined;
      if (eligibility) {
        hasVoted = true;
        votedAt = eligibility.voted_at;
        const recRow = db
          .prepare(
            `SELECT tx_id, receipt_code, block_number, created_at
             FROM private_receipts WHERE election_id = ? AND user_id = ?`
          )
          .get(el.id, auth.sub) as
          | { tx_id: string; receipt_code: string; block_number: number; created_at: string }
          | undefined;
        if (recRow) {
          receipt = {
            txId: recRow.tx_id,
            receiptCode: recRow.receipt_code,
            blockNumber: recRow.block_number,
            createdAt: recRow.created_at,
          };
        }
      }
    }

    return {
      id: el.id,
      title: el.title,
      description: el.description,
      startDate: el.start_date,
      endDate: el.end_date,
      status: el.status,
      createdAt: el.created_at,
      candidateCount,
      // Only expose total ballots cast (never per-candidate breakdown during active election)
      totalVotes: auth?.role === 'admin' || el.status === 'closed' ? totalVotes : null,
      hasVoted,
      votedAt,
      receipt,
    };
  });

  res.json({ elections: enriched });
});

app.get('/api/elections/:id', (req, res) => {
  const electionId = Number(req.params.id);
  if (!Number.isInteger(electionId) || electionId <= 0) {
    res.status(400).json({ error: 'Invalid election ID.' });
    return;
  }

  const election = db.prepare(`SELECT * FROM elections WHERE id = ?`).get(electionId) as
    | {
        id: number;
        title: string;
        description: string;
        start_date: string;
        end_date: string;
        status: 'upcoming' | 'active' | 'closed';
        created_at: string;
      }
    | undefined;

  if (!election) {
    res.status(404).json({ error: 'Election not found.' });
    return;
  }

  const candidates = db
    .prepare(`SELECT id, election_id, candidate_code, name, party, symbol, description, avatar_url, created_at FROM candidates WHERE election_id = ? ORDER BY id ASC`)
    .all(electionId) as unknown as Array<{
      id: number;
      election_id: number;
      candidate_code: string;
      name: string;
      party: string;
      symbol: string;
      description: string;
      avatar_url: string;
      created_at: string;
    }>;

  const auth = getOptionalAuth(req);
  let hasVoted = false;
  let votedAt: string | null = null;
  let receipt: { txId: string; receiptCode: string; blockNumber: number; createdAt: string } | null = null;

  if (auth && auth.role === 'voter') {
    const eligibility = db
      .prepare(`SELECT voted_at FROM voter_eligibility WHERE election_id = ? AND user_id = ?`)
      .get(electionId, auth.sub) as { voted_at: string } | undefined;
    if (eligibility) {
      hasVoted = true;
      votedAt = eligibility.voted_at;
      const recRow = db
        .prepare(
          `SELECT tx_id, receipt_code, block_number, created_at
           FROM private_receipts WHERE election_id = ? AND user_id = ?`
        )
        .get(electionId, auth.sub) as
        | { tx_id: string; receipt_code: string; block_number: number; created_at: string }
        | undefined;
      if (recRow) {
        receipt = {
          txId: recRow.tx_id,
          receiptCode: recRow.receipt_code,
          blockNumber: recRow.block_number,
          createdAt: recRow.created_at,
        };
      }
    }
  }

  res.json({
    election: {
      id: election.id,
      title: election.title,
      description: election.description,
      startDate: election.start_date,
      endDate: election.end_date,
      status: election.status,
      createdAt: election.created_at,
      hasVoted,
      votedAt,
      receipt,
    },
    candidates: candidates.map((c) => ({
      id: c.id,
      electionId: c.election_id,
      candidateCode: c.candidate_code,
      name: c.name,
      party: c.party,
      symbol: c.symbol,
      description: c.description,
      avatarUrl: c.avatar_url,
      createdAt: c.created_at,
    })),
  });
});

// ---------- SECURE VOTING ROUTE (Privacy-Preserving Dual Write) ----------
app.post('/api/votes/cast', requireAuth, (req, res) => {
  if (req.authUser!.role !== 'voter') {
    res.status(403).json({ error: 'Only registered voters can cast a ballot.' });
    return;
  }

  const parsed = castVoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a valid election and candidate.' });
    return;
  }

  const { electionId, candidateId } = parsed.data;
  const userId = req.authUser!.sub;

  const election = db.prepare(`SELECT id, title, status FROM elections WHERE id = ?`).get(electionId) as
    | { id: number; title: string; status: 'upcoming' | 'active' | 'closed' }
    | undefined;

  if (!election) {
    res.status(404).json({ error: 'Election not found.' });
    return;
  }

  if (election.status !== 'active') {
    res.status(400).json({
      error:
        election.status === 'closed'
          ? 'This election has closed and is no longer accepting votes.'
          : 'This election has not started yet.',
    });
    return;
  }

  const candidate = db
    .prepare(`SELECT id, candidate_code, name, party FROM candidates WHERE id = ? AND election_id = ?`)
    .get(candidateId, electionId) as
    | { id: number; candidate_code: string; name: string; party: string }
    | undefined;

  if (!candidate) {
    res.status(404).json({ error: 'Selected candidate does not belong to this election.' });
    return;
  }

  // Duplicate voting check (one-person-one-vote enforcement)
  const existingVote = db
    .prepare(`SELECT voted_at FROM voter_eligibility WHERE election_id = ? AND user_id = ?`)
    .get(electionId, userId) as { voted_at: string } | undefined;

  if (existingVote) {
    res.status(409).json({
      error: 'Duplicate vote rejected. Your voter account has already cast a ballot in this election.',
      votedAt: existingVote.voted_at,
    });
    return;
  }

  // Atomic SQLite transaction separating voter eligibility from anonymous ballot & ledger block
  const timestamp = new Date().toISOString();
  const txId = generateTransactionId();
  const receiptCode = generateReceiptCode();
  const salt = generateSalt();
  const commitmentHash = computeBallotCommitment(electionId, candidateId, salt, txId);

  try {
    db.exec('BEGIN IMMEDIATE;');

    // Double-check eligibility inside transaction
    const checkAgain = db
      .prepare(`SELECT id FROM voter_eligibility WHERE election_id = ? AND user_id = ?`)
      .get(electionId, userId);
    if (checkAgain) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: 'Duplicate vote rejected. Your voter account has already cast a ballot in this election.',
      });
      return;
    }

    // 1. Record participation in eligibility table (NO candidate_id, NO tx_id!)
    db.prepare(
      `INSERT INTO voter_eligibility (election_id, user_id, voted_at)
       VALUES (?, ?, ?)`
    ).run(electionId, userId, timestamp);

    // 2. Record anonymous ballot in separate tally table (NO user_id, NO voter_id!)
    db.prepare(
      `INSERT INTO anonymous_ballots (election_id, candidate_id, ballot_commitment_hash, recorded_at)
       VALUES (?, ?, ?, ?)`
    ).run(electionId, candidateId, commitmentHash, timestamp);

    // 3. Append mined block to public immutable blockchain ledger (NO user_id, NO candidate_id!)
    const latestBlock = db
      .prepare(`SELECT block_number, current_hash FROM blockchain_blocks ORDER BY block_number DESC LIMIT 1`)
      .get() as { block_number: number; current_hash: string } | undefined;

    const nextBlockNumber = latestBlock ? latestBlock.block_number + 1 : 0;
    const previousHash = latestBlock ? latestBlock.current_hash : GENESIS_PREVIOUS_HASH;

    const mined = mineBlock({
      block_number: nextBlockNumber,
      tx_id: txId,
      election_id: electionId,
      block_type: 'ballot',
      ballot_commitment_hash: commitmentHash,
      timestamp,
      previous_hash: previousHash,
    });

    db.prepare(
      `INSERT INTO blockchain_blocks (block_number, tx_id, election_id, block_type, ballot_commitment_hash, nonce, timestamp, previous_hash, current_hash, difficulty)
       VALUES (?, ?, ?, 'ballot', ?, ?, ?, ?, ?, ?)`
    ).run(
      nextBlockNumber,
      txId,
      electionId,
      commitmentHash,
      mined.nonce,
      timestamp,
      previousHash,
      mined.current_hash,
      mined.difficulty
    );

    // 4. Store voter's private receipt reference (NO candidate_id stored!)
    db.prepare(
      `INSERT INTO private_receipts (election_id, user_id, tx_id, receipt_code, block_number, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(electionId, userId, txId, receiptCode, nextBlockNumber, timestamp);

    db.exec('COMMIT;');

    res.status(201).json({
      message: 'Your vote has been securely recorded on the CivicChain ledger.',
      receipt: {
        electionId,
        electionTitle: election.title,
        txId,
        receiptCode,
        blockNumber: nextBlockNumber,
        timestamp,
        previousHash,
        currentHash: mined.current_hash,
        ballotCommitmentHash: commitmentHash,
        nonce: mined.nonce,
        status: 'Confirmed on Ledger',
      },
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback errors if not in transaction
    }
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE')) {
      res.status(409).json({
        error: 'Duplicate vote rejected. Your voter account has already cast a ballot in this election.',
      });
      return;
    }
    res.status(500).json({ error: 'Unable to record vote safely. Please try again.' });
  }
});

// ---------- BLOCKCHAIN LEDGER & VOTE VERIFICATION ----------
app.get('/api/blockchain', (_req, res) => {
  const blocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];

  const electionRows = db.prepare(`SELECT id, title FROM elections`).all() as unknown as Array<{
    id: number;
    title: string;
  }>;
  const electionTitleMap = new Map<number, string>();
  for (const row of electionRows) {
    electionTitleMap.set(row.id, row.title);
  }

  const validation = validateChain(blocks);

  res.json({
    simulationMode: true,
    networkName: 'CivicChain Local SHA-256 Ledger (Simulation)',
    blocks: blocks.map((b) => ({
      blockNumber: b.block_number,
      txId: b.tx_id,
      electionId: b.election_id,
      electionTitle: b.block_type === 'genesis' ? 'System Genesis' : electionTitleMap.get(b.election_id) || `Election #${b.election_id}`,
      blockType: b.block_type,
      ballotCommitmentHash: b.ballot_commitment_hash,
      nonce: b.nonce,
      timestamp: b.timestamp,
      previousHash: b.previous_hash,
      currentHash: b.current_hash,
      difficulty: b.difficulty,
    })),
    validation,
  });
});

app.get('/api/blockchain/validate', (_req, res) => {
  const blocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];
  const validation = validateChain(blocks);
  res.json({ validation });
});

app.post('/api/blockchain/simulate-tamper', requireAdmin, (req, res) => {
  const parsed = tamperSimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid block number to run the tamper simulation.' });
    return;
  }

  const blocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];

  const exists = blocks.some((b) => b.block_number === parsed.data.blockNumber);
  if (!exists) {
    res.status(404).json({ error: 'Block number not found on the ledger.' });
    return;
  }

  // Non-destructive simulation: real database blocks remain completely untouched!
  const result = simulateTamperValidation(blocks, parsed.data.blockNumber, parsed.data.alteredNote);
  res.json({
    simulationOnly: true,
    notice: 'Simulation ran on a temporary memory copy. Real database records remain untouched and immutable.',
    tamperedBlockNumber: result.tamperedBlockNumber,
    validation: result.validation,
  });
});

app.get('/api/votes/verify/:txId', (req, res) => {
  const txId = req.params.txId.trim();
  if (!txId || txId.length < 6) {
    res.status(400).json({ error: 'Please enter a valid Transaction ID.' });
    return;
  }

  // Privacy safeguard: lookup ONLY touches public blockchain_blocks (NO voter identity, NO candidate choice!)
  const block = db
    .prepare(`SELECT * FROM blockchain_blocks WHERE LOWER(tx_id) = LOWER(?) AND block_type = 'ballot'`)
    .get(txId) as BlockRecord | undefined;

  if (!block) {
    res.status(404).json({
      verified: false,
      error: 'No recorded ballot transaction found matching this Transaction ID.',
    });
    return;
  }

  const allBlocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];
  const validation = validateChain(allBlocks);
  const blockDetail = validation.details.find((d) => d.block_number === block.block_number);

  const election = db.prepare(`SELECT title, status FROM elections WHERE id = ?`).get(block.election_id) as
    | { title: string; status: string }
    | undefined;

  res.json({
    verified: true,
    confirmationStatus: blockDetail?.valid ? 'Confirmed & Integrity Verified' : 'Integrity Warning Detected',
    chainIntegrityValid: blockDetail?.valid ?? false,
    txId: block.tx_id,
    blockNumber: block.block_number,
    timestamp: block.timestamp,
    previousHash: block.previous_hash,
    currentHash: block.current_hash,
    ballotCommitmentHash: block.ballot_commitment_hash,
    nonce: block.nonce,
    electionTitle: election?.title || `Election #${block.election_id}`,
    electionStatus: election?.status || 'unknown',
    privacyNotice: 'For ballot secrecy, neither the voter identity nor the selected candidate is exposed by transaction verification.',
  });
});

// ---------- ELECTION RESULTS (Sealed until Closed) ----------
app.get('/api/elections/:id/results', (req, res) => {
  const electionId = Number(req.params.id);
  if (!Number.isInteger(electionId) || electionId <= 0) {
    res.status(400).json({ error: 'Invalid election ID.' });
    return;
  }

  const election = db.prepare(`SELECT * FROM elections WHERE id = ?`).get(electionId) as
    | {
        id: number;
        title: string;
        description: string;
        start_date: string;
        end_date: string;
        status: 'upcoming' | 'active' | 'closed';
      }
    | undefined;

  if (!election) {
    res.status(404).json({ error: 'Election not found.' });
    return;
  }

  const totalRegisteredVoters = (
    db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'voter'`).get() as { count: number }
  ).count;

  const totalVotes = (
    db.prepare(`SELECT COUNT(*) as count FROM anonymous_ballots WHERE election_id = ?`).get(electionId) as {
      count: number;
    }
  ).count;

  // Strictly prohibit disclosing candidate-wise interim results before closure
  if (election.status !== 'closed') {
    const auth = getOptionalAuth(req);
    res.status(403).json({
      error: 'Election results are sealed while voting is still open or upcoming to prevent bias.',
      sealed: true,
      election: {
        id: election.id,
        title: election.title,
        status: election.status,
        startDate: election.start_date,
        endDate: election.end_date,
      },
      // Admin may monitor aggregate turnout count only (not candidate breakdown)
      totalVotes: auth?.role === 'admin' ? totalVotes : null,
      totalRegisteredVoters: auth?.role === 'admin' ? totalRegisteredVoters : null,
    });
    return;
  }

  const candidates = db
    .prepare(
      `SELECT c.id, c.candidate_code, c.name, c.party, c.symbol, c.avatar_url,
              COUNT(b.id) as vote_count
       FROM candidates c
       LEFT JOIN anonymous_ballots b
         ON b.candidate_id = c.id AND b.election_id = c.election_id
       WHERE c.election_id = ?
       GROUP BY c.id
       ORDER BY vote_count DESC, c.id ASC`
    )
    .all(electionId) as unknown as Array<{
      id: number;
      candidate_code: string;
      name: string;
      party: string;
      symbol: string;
      avatar_url: string;
      vote_count: number;
    }>;

  const results = candidates.map((c) => ({
    candidateId: c.id,
    candidateCode: c.candidate_code,
    name: c.name,
    party: c.party,
    symbol: c.symbol,
    avatarUrl: c.avatar_url,
    votes: Number(c.vote_count),
    percentage: totalVotes > 0 ? Number(((Number(c.vote_count) / totalVotes) * 100).toFixed(1)) : 0,
  }));

  const topVotes = results[0]?.votes ?? 0;
  const winners = topVotes > 0 ? results.filter((r) => r.votes === topVotes) : [];
  const isTie = winners.length > 1;

  res.json({
    sealed: false,
    election: {
      id: election.id,
      title: election.title,
      description: election.description,
      startDate: election.start_date,
      endDate: election.end_date,
      status: election.status,
    },
    totalVotes,
    totalRegisteredVoters,
    turnoutPercentage:
      totalRegisteredVoters > 0 ? Number(((totalVotes / totalRegisteredVoters) * 100).toFixed(1)) : 0,
    isTie,
    winner: winners.length === 1 ? winners[0] : null,
    winners,
    results,
  });
});

// ---------- ADMIN DASHBOARD & ELECTION MANAGEMENT ----------
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalVoters = (
    db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'voter'`).get() as { count: number }
  ).count;
  const totalVotes = (
    db.prepare(`SELECT COUNT(*) as count FROM anonymous_ballots`).get() as { count: number }
  ).count;
  const totalElections = (
    db.prepare(`SELECT COUNT(*) as count FROM elections`).get() as { count: number }
  ).count;
  const activeElections = (
    db.prepare(`SELECT COUNT(*) as count FROM elections WHERE status = 'active'`).get() as {
      count: number;
    }
  ).count;
  const closedElections = (
    db.prepare(`SELECT COUNT(*) as count FROM elections WHERE status = 'closed'`).get() as {
      count: number;
    }
  ).count;
  const totalCandidates = (
    db.prepare(`SELECT COUNT(*) as count FROM candidates`).get() as { count: number }
  ).count;

  const voters = db
    .prepare(`SELECT id, name, voter_id, email, created_at FROM users WHERE role = 'voter' ORDER BY id DESC LIMIT 50`)
    .all() as unknown as Array<{
      id: number;
      name: string;
      voter_id: string;
      email: string;
      created_at: string;
    }>;

  const blocks = db
    .prepare(`SELECT * FROM blockchain_blocks ORDER BY block_number ASC`)
    .all() as unknown as BlockRecord[];
  const validation = validateChain(blocks);

  res.json({
    metrics: {
      totalVoters,
      totalVotes,
      turnoutPercentage: totalVoters > 0 ? Number(((totalVotes / totalVoters) * 100).toFixed(1)) : 0,
      totalElections,
      activeElections,
      closedElections,
      totalCandidates,
      totalBlocks: blocks.length,
      chainValid: validation.valid,
    },
    voters: voters.map((v) => ({
      id: v.id,
      name: v.name,
      voterId: v.voter_id,
      email: v.email,
      createdAt: v.created_at,
    })),
    recentBlocks: blocks.slice(-6).reverse().map((b) => ({
      blockNumber: b.block_number,
      txId: b.tx_id,
      blockType: b.block_type,
      electionId: b.election_id,
      timestamp: b.timestamp,
      currentHash: b.current_hash,
      previousHash: b.previous_hash,
      nonce: b.nonce,
    })),
    validation,
  });
});

app.post('/api/admin/elections', requireAdmin, (req, res) => {
  const parsed = createElectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid election details.' });
    return;
  }

  const { title, description, startDate, endDate } = parsed.data;
  if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
    res.status(400).json({ error: 'Election end date must be after the start date.' });
    return;
  }

  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO elections (title, description, start_date, end_date, status, created_by, created_at)
       VALUES (?, ?, ?, ?, 'upcoming', ?, ?)`
    )
    .run(title, description, startDate, endDate, req.authUser!.sub, createdAt);

  res.status(201).json({
    message: 'Election created successfully.',
    election: {
      id: Number(result.lastInsertRowid),
      title,
      description,
      startDate,
      endDate,
      status: 'upcoming',
      createdAt,
      candidateCount: 0,
      totalVotes: 0,
    },
  });
});

app.post('/api/admin/elections/:id/candidates', requireAdmin, (req, res) => {
  const electionId = Number(req.params.id);
  if (!Number.isInteger(electionId) || electionId <= 0) {
    res.status(400).json({ error: 'Invalid election ID.' });
    return;
  }

  const election = db.prepare(`SELECT id, status FROM elections WHERE id = ?`).get(electionId) as
    | { id: number; status: 'upcoming' | 'active' | 'closed' }
    | undefined;

  if (!election) {
    res.status(404).json({ error: 'Election not found.' });
    return;
  }
  if (election.status === 'closed') {
    res.status(400).json({ error: 'Cannot add candidates to a closed election.' });
    return;
  }

  const parsed = addCandidateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid candidate details.' });
    return;
  }

  const code = parsed.data.candidateCode.toUpperCase();
  const duplicate = db
    .prepare(`SELECT id FROM candidates WHERE election_id = ? AND UPPER(candidate_code) = ?`)
    .get(electionId, code);
  if (duplicate) {
    res.status(409).json({ error: 'A candidate with this Candidate ID already exists in this election.' });
    return;
  }

  const createdAt = new Date().toISOString();
  const avatarUrl = sanitizeAvatarUrl(parsed.data.avatarUrl);

  const result = db
    .prepare(
      `INSERT INTO candidates (election_id, candidate_code, name, party, symbol, description, avatar_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      electionId,
      code,
      parsed.data.name,
      parsed.data.party,
      parsed.data.symbol,
      parsed.data.description,
      avatarUrl,
      createdAt
    );

  res.status(201).json({
    message: 'Candidate added successfully.',
    candidate: {
      id: Number(result.lastInsertRowid),
      electionId,
      candidateCode: code,
      name: parsed.data.name,
      party: parsed.data.party,
      symbol: parsed.data.symbol,
      description: parsed.data.description,
      avatarUrl,
      createdAt,
    },
  });
});

app.patch('/api/admin/elections/:id/status', requireAdmin, (req, res) => {
  const electionId = Number(req.params.id);
  if (!Number.isInteger(electionId) || electionId <= 0) {
    res.status(400).json({ error: 'Invalid election ID.' });
    return;
  }

  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }

  const election = db.prepare(`SELECT id, title, status FROM elections WHERE id = ?`).get(electionId) as
    | { id: number; title: string; status: 'upcoming' | 'active' | 'closed' }
    | undefined;

  if (!election) {
    res.status(404).json({ error: 'Election not found.' });
    return;
  }

  if (election.status === 'closed' && parsed.data.status !== 'closed') {
    res.status(400).json({ error: 'Closed elections are final and cannot be reopened to protect integrity.' });
    return;
  }

  if (parsed.data.status === 'active') {
    const candidateCount = (
      db.prepare(`SELECT COUNT(*) as count FROM candidates WHERE election_id = ?`).get(electionId) as {
        count: number;
      }
    ).count;
    if (candidateCount < 2) {
      res.status(400).json({ error: 'Add at least two candidates before starting an election.' });
      return;
    }
  }

  db.prepare(`UPDATE elections SET status = ? WHERE id = ?`).run(parsed.data.status, electionId);

  res.json({
    message: `Election status updated to "${parsed.data.status}".`,
    status: parsed.data.status,
  });
});

// Serve Solidity smart contract source for inspection in UI
app.get('/api/contract/source', (_req, res) => {
  const contractPath = path.resolve(process.cwd(), 'contracts', 'SecureVoting.sol');
  if (!fs.existsSync(contractPath)) {
    res.status(404).json({ error: 'Smart contract source file not found.' });
    return;
  }
  const source = fs.readFileSync(contractPath, 'utf8');
  res.json({
    filename: 'contracts/SecureVoting.sol',
    compiler: 'Solidity ^0.8.20',
    source,
  });
});

// Catch unknown /api routes with JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicChain server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CivicChain server:', err);
  process.exit(1);
});
