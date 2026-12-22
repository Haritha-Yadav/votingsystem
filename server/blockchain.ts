import { sha256 } from './crypto.ts';

export interface BlockRecord {
  block_number: number;
  tx_id: string;
  election_id: number;
  block_type: 'genesis' | 'ballot';
  ballot_commitment_hash: string;
  nonce: number;
  timestamp: string;
  previous_hash: string;
  current_hash: string;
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

export const GENESIS_PREVIOUS_HASH = '0'.repeat(64);
export const POW_DIFFICULTY = 2; // Lightweight "00" prefix for instant live college demo

export function calculateBlockHash(input: {
  block_number: number;
  tx_id: string;
  election_id: number;
  block_type: 'genesis' | 'ballot';
  ballot_commitment_hash: string;
  nonce: number;
  timestamp: string;
  previous_hash: string;
}): string {
  const payload = [
    input.block_number,
    input.tx_id,
    input.election_id,
    input.block_type,
    input.ballot_commitment_hash,
    input.nonce,
    input.timestamp,
    input.previous_hash,
  ].join('|');
  return sha256(payload);
}

export function mineBlock(input: {
  block_number: number;
  tx_id: string;
  election_id: number;
  block_type: 'genesis' | 'ballot';
  ballot_commitment_hash: string;
  timestamp: string;
  previous_hash: string;
  difficulty?: number;
}): { nonce: number; current_hash: string; difficulty: number } {
  const difficulty = input.difficulty ?? POW_DIFFICULTY;
  const targetPrefix = '0'.repeat(difficulty);
  let nonce = 0;

  while (nonce < 500000) {
    const candidateHash = calculateBlockHash({
      ...input,
      nonce,
    });
    if (candidateHash.startsWith(targetPrefix)) {
      return { nonce, current_hash: candidateHash, difficulty };
    }
    nonce += 1;
  }

  // Deterministic fallback (should never hit for difficulty 2)
  const fallbackHash = calculateBlockHash({ ...input, nonce });
  return { nonce, current_hash: fallbackHash, difficulty: 0 };
}

export function validateChain(blocks: BlockRecord[]): ChainValidationResult {
  const details: BlockValidationDetail[] = [];
  let firstInvalidBlock: number | null = null;
  let invalidCount = 0;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const expectedPreviousHash = i === 0 ? GENESIS_PREVIOUS_HASH : blocks[i - 1].current_hash;
    const expectedHash = calculateBlockHash({
      block_number: block.block_number,
      tx_id: block.tx_id,
      election_id: block.election_id,
      block_type: block.block_type,
      ballot_commitment_hash: block.ballot_commitment_hash,
      nonce: block.nonce,
      timestamp: block.timestamp,
      previous_hash: block.previous_hash,
    });

    const previousLinkMatches = block.previous_hash === expectedPreviousHash;
    const hashMatches = block.current_hash === expectedHash;
    const valid = previousLinkMatches && hashMatches;

    let reason: string | null = null;
    if (!hashMatches && !previousLinkMatches) {
      reason = 'Block payload hash mismatch and broken link to previous block.';
    } else if (!hashMatches) {
      reason = 'Stored block hash does not match recomputed SHA-256 digest (payload tampered).';
    } else if (!previousLinkMatches) {
      reason = 'Previous block hash mismatch — chain link broken by an earlier modification.';
    }

    if (!valid) {
      invalidCount += 1;
      if (firstInvalidBlock === null) {
        firstInvalidBlock = block.block_number;
      }
    }

    details.push({
      block_number: block.block_number,
      tx_id: block.tx_id,
      valid,
      hashMatches,
      previousLinkMatches,
      expectedHash,
      storedHash: block.current_hash,
      expectedPreviousHash,
      storedPreviousHash: block.previous_hash,
      reason,
    });
  }

  return {
    valid: invalidCount === 0,
    totalBlocks: blocks.length,
    invalidCount,
    firstInvalidBlock,
    checkedAt: new Date().toISOString(),
    details,
  };
}

export function simulateTamperValidation(
  blocks: BlockRecord[],
  targetBlockNumber: number,
  alteredPayloadText: string
): {
  simulatedBlocks: BlockRecord[];
  validation: ChainValidationResult;
  tamperedBlockNumber: number;
} {
  const simulatedBlocks = blocks.map((b) => ({ ...b }));
  const target = simulatedBlocks.find((b) => b.block_number === targetBlockNumber);
  if (target) {
    // Non-destructive simulation: alter the commitment hash in-memory only
    target.ballot_commitment_hash = sha256(`TAMPERED|${targetBlockNumber}|${alteredPayloadText}`);
  }
  const validation = validateChain(simulatedBlocks);
  return {
    simulatedBlocks,
    validation,
    tamperedBlockNumber: targetBlockNumber,
  };
}
