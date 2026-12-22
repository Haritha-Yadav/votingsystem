# CivicChain — Blockchain-Based Secure Voting System

Final-year college project implementing a full-stack, privacy-preserving digital voting platform using **React**, **Node.js/Express**, **SQLite (`node:sqlite`)**, **SHA-256 hash-chained blockchain simulation**, and an accompanying **Solidity (`^0.8.20`) + Hardhat** smart contract.

> **Simulation Notice**: When no local Ethereum/Hardhat node is attached, this web application operates in **Local Blockchain Simulation Mode** backed by SQLite and genuine SHA-256 proof-of-work block chaining.

---

## 1. Project Folder Structure

```text
├── contracts/
│   └── SecureVoting.sol          # Solidity ^0.8.20 smart contract
├── scripts/
│   └── deploy.ts                 # Hardhat deployment script
├── server/
│   ├── crypto.ts                 # SHA-256, scrypt password hashing, signed tokens
│   ├── blockchain.ts             # Mining, chain validator, non-destructive tamper sim
│   └── db.ts                     # SQLite schema & sample data seeding
├── server.ts                     # Express API + Vite dev middleware (Port 3000)
├── src/
│   ├── assets/images/            # Generated institutional portraits & visuals
│   ├── components/               # Reusable layout, icons, modals, navigation
│   ├── pages/                    # All 12 application pages
│   ├── lib/api.ts                # Typed REST API client
│   ├── lib/types.ts              # Shared TypeScript interfaces
│   ├── App.tsx                   # SPA Router & auth state (in-memory Bearer token)
│   └── index.css                 # Tailwind v4 theme & typography tokens
├── docs/
│   └── SETUP_AND_DEMO_GUIDE.md   # This guide
├── hardhat.config.ts             # Hardhat network & compiler configuration
├── package.json                  # Dependencies & scripts
└── .env.example                  # Optional environment overrides
```

---

## 2. Installation & Execution

### Prerequisites
- Node.js **22+** (uses built-in `node:sqlite` and `node:crypto`)
- npm or bun

### Run the Web Application
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### Build for Production
```bash
npm run build
npm start
```

### Compile & Deploy Solidity Smart Contract (Optional Hardhat Environment)
```bash
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox
npx hardhat compile
npx hardhat node
# In a second terminal:
npx hardhat run scripts/deploy.ts --network localhost
```

---

## 3. Demo Login Credentials

| Role | Email | Voter ID | Password |
| :--- | :--- | :--- | :--- |
| Administrator | `admin@civicchain.edu` | `ADM-0001` | `Admin@1234` |
| Voter 1 | `voter1@civicchain.edu` | `VTR-2026-001` | `Voter@1234` |
| Voter 2 | `voter2@civicchain.edu` | `VTR-2026-002` | `Voter@1234` |

*(You can override the admin credentials by setting `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your environment.)*

---

## 4. 18-Step Demonstration Workflow

1. Open the Home Page (`/`).
2. Click **Register** and create a new voter account (duplicate emails/Voter IDs are rejected).
3. Or sign in via **Voter Login** using Voter 1 (`voter1@civicchain.edu` / `Voter@1234`).
4. Inspect the **Voter Dashboard** showing voter profile, active election, and voting status.
5. Open **Cast Vote / Candidates** to review the three sample candidates.
6. Select a candidate card.
7. Click **Cast Vote** and confirm inside the pre-submission modal.
8. View the **Vote Confirmation** receipt screen.
9. Copy the generated **Transaction ID** and optional **Receipt Code**.
10. Observe the **Block Number**, **Timestamp**, **Previous Hash**, **Current Hash**, and **Ballot Commitment Hash**.
11. Click **Log Out**, then log back in as the same voter.
12. Attempt to vote again and observe the **Duplicate Voting Prevented** rejection message.
13. Open **Admin Login** and sign in (`admin@civicchain.edu` / `Admin@1234`).
14. Open the **Admin Dashboard**.
15. Review **Total Registered Voters**, **Total Votes Cast**, and **Blockchain Status**.
16. Go to **Election Management** and click **Close Election** (note: recorded votes cannot be edited or deleted).
17. Open **Election Results** to see the winning candidate, **Bar Chart**, **Pie Chart**, and candidate percentages.
18. Open **Blockchain Ledger**, run **Verify Full Chain**, and use **Run Tamper Simulation** to demonstrate how altering a single block breaks its SHA-256 hash and every subsequent chain link without touching real database records.

---

## 5. Privacy-Preserving Database Design & Security Disclosures

- **Separate Eligibility & Ballot Tables**: `voter_eligibility` stores ONLY `(election_id, user_id, voted_at)`. `anonymous_ballots` stores `(election_id, candidate_id, ballot_commitment_hash)` with no voter identity. `blockchain_blocks` stores ONLY the hashed commitment, transaction ID, block number, nonce, timestamp, and chain hashes.
- **Sealed Results**: Candidate-wise vote counts are strictly withheld from voters while an election is active or upcoming.
- **Password & Token Security**: Passwords are salted and hashed with `scrypt` and verified with constant-time comparison. Sessions use HMAC-SHA256 signed Bearer tokens held in React memory.
- **Real-World Deployment Note**: This system is an academic prototype. Production statutory elections require independent security audits, zero-knowledge ballot proofs, coercion-resistant authentication, hardware security modules (HSMs), distributed validator consensus, and formal election integrity testing.

---

## 6. Troubleshooting

- **`ExperimentalWarning: SQLite`**: Normal in Node 22.x when using built-in `node:sqlite`.
- **Port 3000 already in use**: Stop any existing Node process on port 3000 or set `PORT=3001`.
- **Resetting demo data**: Stop the server, delete `data/civicchain.sqlite`, and restart the server to re-seed fresh sample data.
- **MetaMask button says not detected**: MetaMask is optional; install the browser extension to test wallet linking, or continue seamlessly in Local Blockchain Simulation Mode.
