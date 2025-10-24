// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title CardPairing - Privacy-preserving score submission and ranking using Zama FHEVM
/// @notice Stores encrypted game results (matches and time), computes an encrypted score, and lets users compute an encrypted rank.
///         Frontend encryption and decryption MUST follow Zama template (Relayer SDK, EIP-712 signature for userDecrypt).
contract CardPairing is SepoliaConfig {
    // ---------------------------
    // Admin + rules
    // ---------------------------
    address public owner;
    uint32 public totalPairs;       // number of pairs in the board
    uint32 public maxTimeSeconds;   // upper bound on completion time (clamped)
    uint8 public difficulty;        // arbitrary difficulty level (0..255)

    // ---------------------------
    // Encrypted player state
    // ---------------------------
    mapping(address => euint32) private _matches; // encrypted number of matched pairs
    mapping(address => euint32) private _time;    // encrypted completion time (seconds)
    mapping(address => euint32) private _score;   // encrypted score used for ranking
    mapping(address => euint32) private _rank;    // last computed encrypted rank for user

    // Player registry for ranking loop
    address[] private _players;
    mapping(address => bool) private _seen;

    // ---------------------------
    // Events
    // ---------------------------
    event RulesUpdated(uint32 totalPairs, uint32 maxTimeSeconds, uint8 difficulty);
    event ResultSubmitted(address indexed player);
    event RankComputed(address indexed player);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
        // Sensible defaults; can be changed by the owner later
        totalPairs = 8;       // 16 cards
        maxTimeSeconds = 3600; // 1 hour
        difficulty = 1;
    }

    // ---------------------------
    // Admin
    // ---------------------------
    function setGameRules(uint32 _totalPairs, uint32 _maxTimeSeconds, uint8 _difficulty) external onlyOwner {
        totalPairs = _totalPairs;
        maxTimeSeconds = _maxTimeSeconds;
        difficulty = _difficulty;
        emit RulesUpdated(totalPairs, maxTimeSeconds, difficulty);
    }

    function getRules() external view returns (uint32, uint32, uint8) {
        return (totalPairs, maxTimeSeconds, difficulty);
    }

    // ---------------------------
    // Player API
    // ---------------------------
    /// @notice Submit encrypted game result. Frontend must encrypt with Relayer SDK and provide the proof.
    /// @param matchesInput encrypted number of matched pairs
    /// @param timeInput encrypted completion time in seconds
    /// @param inputProof input ZK proof produced by Relayer SDK encrypt()
    function submitResult(
        externalEuint32 matchesInput,
        externalEuint32 timeInput,
        bytes calldata inputProof
    ) external {
        // Import external encrypted inputs
        euint32 encMatches = FHE.fromExternal(matchesInput, inputProof);
        euint32 encTime = FHE.fromExternal(timeInput, inputProof);

        // Clamp to admin rules without leaking: select-based clamping
        euint32 maxPairs32 = FHE.asEuint32(totalPairs);
        ebool tooManyMatches = FHE.gt(encMatches, maxPairs32);
        euint32 clampedMatches = FHE.select(tooManyMatches, maxPairs32, encMatches);

        euint32 maxTime32 = FHE.asEuint32(maxTimeSeconds);
        ebool tooBigTime = FHE.gt(encTime, maxTime32);
        euint32 clampedTime = FHE.select(tooBigTime, maxTime32, encTime);

        // Compute score = matches * 1_000_000 + (maxTime - time)
        // Higher score = better (more matches, lower time)
        euint32 scaledMatches = FHE.mul(clampedMatches, FHE.asEuint32(1_000_000));
        euint32 complementTime = FHE.sub(maxTime32, clampedTime);
        euint32 score = FHE.add(scaledMatches, complementTime);

        _matches[msg.sender] = clampedMatches;
        _time[msg.sender] = clampedTime;
        _score[msg.sender] = score;

        // Grant ACL for user and contract to access/decrypt their values
        FHE.allowThis(_matches[msg.sender]);
        FHE.allowThis(_time[msg.sender]);
        FHE.allowThis(_score[msg.sender]);
        FHE.allow(_matches[msg.sender], msg.sender);
        FHE.allow(_time[msg.sender], msg.sender);
        FHE.allow(_score[msg.sender], msg.sender);

        if (!_seen[msg.sender]) {
            _seen[msg.sender] = true;
            _players.push(msg.sender);
        }

        emit ResultSubmitted(msg.sender);
    }

    /// @notice Compute and store encrypted rank for msg.sender.
    /// @dev Rank is 1 + number of players having strictly greater score.
    function computeMyRank() external returns (euint32) {
        euint32 myScore = _score[msg.sender];
        euint32 better = FHE.asEuint32(0);

        for (uint256 i = 0; i < _players.length; i++) {
            address p = _players[i];
            if (p == msg.sender) continue;

            euint32 otherScore = _score[p];
            ebool otherBetter = FHE.gt(otherScore, myScore);
            // better = otherBetter ? better + 1 : better
            euint32 betterPlusOne = FHE.add(better, FHE.asEuint32(1));
            better = FHE.select(otherBetter, betterPlusOne, better);
        }

        euint32 rank = FHE.add(better, FHE.asEuint32(1));
        _rank[msg.sender] = rank;

        FHE.allowThis(_rank[msg.sender]);
        FHE.allow(_rank[msg.sender], msg.sender);

        emit RankComputed(msg.sender);
        return _rank[msg.sender];
    }

    // ---------------------------
    // Views returning encrypted handles (frontend must decrypt with userDecrypt)
    // ---------------------------
    function getMyMatches() external view returns (euint32) {
        return _matches[msg.sender];
    }

    function getMyTime() external view returns (euint32) {
        return _time[msg.sender];
    }

    function getMyScore() external view returns (euint32) {
        return _score[msg.sender];
    }

    function getMyRank() external view returns (euint32) {
        return _rank[msg.sender];
    }

    function getPlayersCount() external view returns (uint256) {
        return _players.length;
    }
}


