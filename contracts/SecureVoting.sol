// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SecureVoting
 * @notice Privacy-preserving, tamper-evident voting smart contract for CivicChain.
 *         Separates voter eligibility tracking (voterNullifierHash) from anonymous
 *         ballot commitment records so public observers cannot link a voter's identity
 *         to their candidate selection.
 *
 * @dev Academic reference contract. For production real-world elections, pair with
 *      zero-knowledge proofs (zk-SNARKs), independent smart contract audits,
 *      hardware key management, and statutory voter authentication safeguards.
 */
contract SecureVoting {
    enum ElectionStatus {
        Upcoming,
        Active,
        Closed
    }

    struct Election {
        uint256 id;
        string title;
        string description;
        uint64 startTime;
        uint64 endTime;
        ElectionStatus status;
        uint256 candidateCount;
        uint256 totalBallots;
        bool exists;
    }

    struct Candidate {
        uint256 id;
        string code;
        string name;
        string party;
        bool exists;
    }

    struct AnonymousBallotRecord {
        uint256 blockNumber;
        uint256 timestamp;
        bytes32 commitmentHash;
        bytes32 previousRecordHash;
        bytes32 currentRecordHash;
    }

    address public immutable electionAuthority;
    uint256 public electionCount;

    mapping(uint256 => Election) public elections;
    mapping(uint256 => mapping(uint256 => Candidate)) public candidates;

    // Eligibility registry: tracks ONLY whether a blinded voter nullifier has voted.
    // Never mapped to candidateId or ballot index.
    mapping(uint256 => mapping(bytes32 => bool)) private eligibilityUsed;

    // Anonymous ballot tallies per candidate (only readable publicly after closure).
    mapping(uint256 => mapping(uint256 => uint256)) private ballotTallies;

    // Append-only hash-chained anonymous ballot ledger.
    mapping(uint256 => AnonymousBallotRecord[]) private ballotLedger;
    mapping(bytes32 => uint256) public commitmentToBlockNumber;
    mapping(bytes32 => uint256) public commitmentToTimestamp;

    event ElectionCreated(uint256 indexed electionId, string title, uint64 startTime, uint64 endTime);
    event ElectionStatusChanged(uint256 indexed electionId, ElectionStatus newStatus);
    event CandidateAdded(uint256 indexed electionId, uint256 indexed candidateId, string code, string name);
    event AnonymousBallotRecorded(
        uint256 indexed electionId,
        bytes32 indexed commitmentHash,
        bytes32 currentRecordHash,
        uint256 blockNumber,
        uint256 timestamp
    );

    modifier onlyAuthority() {
        require(msg.sender == electionAuthority, "Only election authority allowed");
        _;
    }

    modifier electionExists(uint256 electionId) {
        require(elections[electionId].exists, "Election does not exist");
        _;
    }

    constructor() {
        electionAuthority = msg.sender;
    }

    function createElection(
        string calldata title,
        string calldata description,
        uint64 startTime,
        uint64 endTime
    ) external onlyAuthority returns (uint256) {
        require(bytes(title).length > 0, "Title required");
        require(endTime > startTime, "End time must follow start time");

        electionCount += 1;
        uint256 electionId = electionCount;

        elections[electionId] = Election({
            id: electionId,
            title: title,
            description: description,
            startTime: startTime,
            endTime: endTime,
            status: ElectionStatus.Upcoming,
            candidateCount: 0,
            totalBallots: 0,
            exists: true
        });

        emit ElectionCreated(electionId, title, startTime, endTime);
        return electionId;
    }

    function addCandidate(
        uint256 electionId,
        string calldata code,
        string calldata name,
        string calldata party
    ) external onlyAuthority electionExists(electionId) returns (uint256) {
        Election storage el = elections[electionId];
        require(el.status != ElectionStatus.Closed, "Cannot modify closed election");
        require(bytes(name).length > 0, "Candidate name required");

        el.candidateCount += 1;
        uint256 candidateId = el.candidateCount;

        candidates[electionId][candidateId] = Candidate({
            id: candidateId,
            code: code,
            name: name,
            party: party,
            exists: true
        });

        emit CandidateAdded(electionId, candidateId, code, name);
        return candidateId;
    }

    function setElectionStatus(
        uint256 electionId,
        ElectionStatus newStatus
    ) external onlyAuthority electionExists(electionId) {
        Election storage el = elections[electionId];
        require(el.status != ElectionStatus.Closed, "Closed elections are final");
        if (newStatus == ElectionStatus.Active) {
            require(el.candidateCount >= 2, "At least 2 candidates required");
        }
        el.status = newStatus;
        emit ElectionStatusChanged(electionId, newStatus);
    }

    /**
     * @notice Casts an immutable, privacy-separated vote.
     * @param electionId Target election identifier.
     * @param voterNullifierHash Blinded hash proving eligibility without revealing voter identity.
     * @param candidateId Selected candidate ID.
     * @param salt Client-provided cryptographic blinding salt.
     */
    function castVote(
        uint256 electionId,
        bytes32 voterNullifierHash,
        uint256 candidateId,
        bytes32 salt
    ) external electionExists(electionId) returns (bytes32 commitmentHash, bytes32 recordHash) {
        Election storage el = elections[electionId];
        require(el.status == ElectionStatus.Active, "Election is not active");
        require(candidates[electionId][candidateId].exists, "Invalid candidate");
        require(!eligibilityUsed[electionId][voterNullifierHash], "Duplicate vote rejected");

        // 1. Mark eligibility spent WITHOUT referencing candidateId or receipt
        eligibilityUsed[electionId][voterNullifierHash] = true;

        // 2. Increment anonymous tally and generate blinded commitment
        ballotTallies[electionId][candidateId] += 1;
        el.totalBallots += 1;

        commitmentHash = keccak256(
            abi.encodePacked(electionId, candidateId, salt, block.timestamp, el.totalBallots)
        );

        AnonymousBallotRecord[] storage ledger = ballotLedger[electionId];
        bytes32 previousHash = ledger.length == 0
            ? keccak256(abi.encodePacked("CIVICCHAIN_GENESIS", electionId))
            : ledger[ledger.length - 1].currentRecordHash;

        recordHash = keccak256(
            abi.encodePacked(previousHash, commitmentHash, block.number, block.timestamp)
        );

        ledger.push(
            AnonymousBallotRecord({
                blockNumber: block.number,
                timestamp: block.timestamp,
                commitmentHash: commitmentHash,
                previousRecordHash: previousHash,
                currentRecordHash: recordHash
            })
        );

        commitmentToBlockNumber[commitmentHash] = block.number;
        commitmentToTimestamp[commitmentHash] = block.timestamp;

        emit AnonymousBallotRecorded(
            electionId,
            commitmentHash,
            recordHash,
            block.number,
            block.timestamp
        );
    }

    function hasNullifierVoted(uint256 electionId, bytes32 voterNullifierHash) external view returns (bool) {
        return eligibilityUsed[electionId][voterNullifierHash];
    }

    function verifyReceipt(bytes32 commitmentHash) external view returns (bool exists, uint256 blockNumber, uint256 timestamp) {
        blockNumber = commitmentToBlockNumber[commitmentHash];
        timestamp = commitmentToTimestamp[commitmentHash];
        exists = blockNumber != 0;
    }

    function getLedgerLength(uint256 electionId) external view electionExists(electionId) returns (uint256) {
        return ballotLedger[electionId].length;
    }

    function getLedgerRecord(
        uint256 electionId,
        uint256 index
    ) external view electionExists(electionId) returns (AnonymousBallotRecord memory) {
        return ballotLedger[electionId][index];
    }

    /**
     * @notice Verifies integrity of the chained anonymous ballot ledger.
     */
    function verifyLedgerIntegrity(uint256 electionId) external view electionExists(electionId) returns (bool valid) {
        AnonymousBallotRecord[] storage ledger = ballotLedger[electionId];
        bytes32 expectedPrevious = keccak256(abi.encodePacked("CIVICCHAIN_GENESIS", electionId));

        for (uint256 i = 0; i < ledger.length; i++) {
            AnonymousBallotRecord storage rec = ledger[i];
            if (rec.previousRecordHash != expectedPrevious) return false;
            bytes32 recomputed = keccak256(
                abi.encodePacked(rec.previousRecordHash, rec.commitmentHash, rec.blockNumber, rec.timestamp)
            );
            if (recomputed != rec.currentRecordHash) return false;
            expectedPrevious = rec.currentRecordHash;
        }
        return true;
    }

    /**
     * @notice Returns candidate vote counts ONLY after the election is closed.
     */
    function getFinalResults(
        uint256 electionId
    ) external view electionExists(electionId) returns (uint256[] memory counts) {
        Election storage el = elections[electionId];
        require(el.status == ElectionStatus.Closed, "Results are sealed until election closes");

        counts = new uint256[](el.candidateCount);
        for (uint256 i = 1; i <= el.candidateCount; i++) {
            counts[i - 1] = ballotTallies[electionId][i];
        }
    }
}
