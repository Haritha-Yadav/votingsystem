import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, sha256 } from './crypto.ts';
import { GENESIS_PREVIOUS_HASH, mineBlock } from './blockchain.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'civicchain.sqlite');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  db.exec(`PRAGMA journal_mode = WAL;`);
  db.exec(`PRAGMA foreign_keys = ON;`);

  // 1. Registered accounts (Voters & Administrators)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      voter_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('voter', 'admin')),
      created_at TEXT NOT NULL
    );
  `);

  // 2. Elections metadata
  db.exec(`
    CREATE TABLE IF NOT EXISTS elections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('upcoming', 'active', 'closed')),
      created_by INTEGER,
      created_at TEXT NOT NULL
    );
  `);

  // 3. Candidates per election
  db.exec(`
    CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      candidate_code TEXT NOT NULL,
      name TEXT NOT NULL,
      party TEXT NOT NULL,
      symbol TEXT NOT NULL,
      description TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
      UNIQUE (election_id, candidate_code)
    );
  `);

  // 4. Privacy-Preserving Eligibility Registry
  //    Tracks ONLY whether a voter has participated in an election.
  //    NEVER stores candidate_id, tx_id, or block_number!
  db.exec(`
    CREATE TABLE IF NOT EXISTS voter_eligibility (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      voted_at TEXT NOT NULL,
      UNIQUE (election_id, user_id),
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 5. Private Voter Receipt Reference (scoped per voter, NO candidate_id stored)
  //    Allows a returning voter to retrieve their transaction receipt ID privately
  //    without publicly linking their identity to any candidate selection.
  db.exec(`
    CREATE TABLE IF NOT EXISTS private_receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      tx_id TEXT NOT NULL,
      receipt_code TEXT NOT NULL,
      block_number INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (election_id, user_id),
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 6. Anonymous Ballot Tally Box (NO voter identity columns exist!)
  //    Only aggregated after election.status === 'closed'.
  db.exec(`
    CREATE TABLE IF NOT EXISTS anonymous_ballots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL,
      candidate_id INTEGER NOT NULL,
      ballot_commitment_hash TEXT NOT NULL UNIQUE,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
    );
  `);

  // 7. Public Immutable Blockchain Ledger (NO voter identity & NO plaintext candidate_id!)
  db.exec(`
    CREATE TABLE IF NOT EXISTS blockchain_blocks (
      block_number INTEGER PRIMARY KEY,
      tx_id TEXT NOT NULL UNIQUE,
      election_id INTEGER NOT NULL,
      block_type TEXT NOT NULL CHECK (block_type IN ('genesis', 'ballot')),
      ballot_commitment_hash TEXT NOT NULL,
      nonce INTEGER NOT NULL,
      timestamp TEXT NOT NULL,
      previous_hash TEXT NOT NULL,
      current_hash TEXT NOT NULL,
      difficulty INTEGER NOT NULL
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const nowIso = new Date().toISOString();

  // Seed Administrator (supports optional environment override)
  const adminEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@civicchain.edu').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || 'Admin@1234';
  const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get() as
    | { id: number }
    | undefined;

  let adminId: number;
  if (!existingAdmin) {
    const res = db
      .prepare(
        `INSERT INTO users (name, voter_id, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, 'admin', ?)`
      )
      .run('Dr. Sarah Mitchell', 'ADM-0001', adminEmail, hashPassword(adminPassword), nowIso);
    adminId = Number(res.lastInsertRowid);
  } else {
    adminId = existingAdmin.id;
  }

  // Seed Demo Voter 1
  const voter1 = db.prepare(`SELECT id FROM users WHERE email = ?`).get('voter1@civicchain.edu');
  if (!voter1) {
    db.prepare(
      `INSERT INTO users (name, voter_id, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'voter', ?)`
    ).run('Aarav Sharma', 'VTR-2026-001', 'voter1@civicchain.edu', hashPassword('Voter@1234'), nowIso);
  }

  // Seed Demo Voter 2
  const voter2 = db.prepare(`SELECT id FROM users WHERE email = ?`).get('voter2@civicchain.edu');
  if (!voter2) {
    db.prepare(
      `INSERT INTO users (name, voter_id, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'voter', ?)`
    ).run('Maya Krishnan', 'VTR-2026-002', 'voter2@civicchain.edu', hashPassword('Voter@1234'), nowIso);
  }

  // Seed Sample Election + 3 Candidates
  const electionCountRow = db.prepare(`SELECT COUNT(*) as count FROM elections`).get() as {
    count: number;
  };
  if (electionCountRow.count === 0) {
    const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const elRes = db
      .prepare(
        `INSERT INTO elections (title, description, start_date, end_date, status, created_by, created_at)
         VALUES (?, ?, ?, ?, 'active', ?, ?)`
      )
      .run(
        '2026 Civic Council General Election',
        'Official digital ballot for selecting the next Council Representative. Every eligible voter may cast one immutable, privacy-preserving vote recorded on the CivicChain ledger.',
        startDate,
        endDate,
        adminId,
        nowIso
      );

    const electionId = Number(elRes.lastInsertRowid);

    const insertCandidate = db.prepare(
      `INSERT INTO candidates (election_id, candidate_code, name, party, symbol, description, avatar_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertCandidate.run(
      electionId,
      'CND-101',
      'Elena Lin',
      'Progressive Technology Coalition',
      'Compass',
      'Focused on expanding open digital public infrastructure, transparent municipal budgets, and verifiable citizen services across every district.',
      '/src/assets/images/candidate_elena_rostova_1797955872814.jpg',
      nowIso
    );

    insertCandidate.run(
      electionId,
      'CND-102',
      'Marcus Chen',
      'Civic Accountability Alliance',
      'Scale',
      'Committed to independent public audits, balanced fiscal planning, modern transit investments, and accessible community town halls.',
      '/src/assets/images/candidate_marcus_chen_1797955873986.jpg',
      nowIso
    );

    insertCandidate.run(
      electionId,
      'CND-103',
      'Amara Patel',
      'Sustainable Innovation Front',
      'Leaf',
      'Advocates for clean energy grids, STEM scholarships, green urban parks, and stronger partnerships with local universities and researchers.',
      '/src/assets/images/candidate_amara_patel_1797955874562.jpg',
      nowIso
    );
  }

  // Seed Genesis Block (Block #0) if ledger is empty
  const blockCountRow = db.prepare(`SELECT COUNT(*) as count FROM blockchain_blocks`).get() as {
    count: number;
  };
  if (blockCountRow.count === 0) {
    const genesisTimestamp = new Date().toISOString();
    const genesisCommitment = sha256('CIVICCHAIN_GENESIS_BLOCK_2026');
    const genesisTxId = '0x00000000000000000000000000000000';
    const mined = mineBlock({
      block_number: 0,
      tx_id: genesisTxId,
      election_id: 0,
      block_type: 'genesis',
      ballot_commitment_hash: genesisCommitment,
      timestamp: genesisTimestamp,
      previous_hash: GENESIS_PREVIOUS_HASH,
    });

    db.prepare(
      `INSERT INTO blockchain_blocks (block_number, tx_id, election_id, block_type, ballot_commitment_hash, nonce, timestamp, previous_hash, current_hash, difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      0,
      genesisTxId,
      0,
      'genesis',
      genesisCommitment,
      mined.nonce,
      genesisTimestamp,
      GENESIS_PREVIOUS_HASH,
      mined.current_hash,
      mined.difficulty
    );
  }
}

export function getDemoAccountCredentials() {
  return {
    adminEmail: (process.env.ADMIN_EMAIL?.trim() || 'admin@civicchain.edu').toLowerCase(),
    simulationMode: true,
    networkName: 'CivicChain Local Ledger (Simulated SHA-256 Chain)',
  };
}
