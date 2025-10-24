"use client";

import { useState } from "react";
import { MetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { MetaMaskEthersSignerProvider, useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { GenericStringInMemoryStorage } from "@/fhevm/GenericStringStorage";
import { useCardPairing } from "@/hooks/useCardPairing";
import { MemoryGame } from "./MemoryGame";

const styles = {
  container: {
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "40px 20px",
    minHeight: "100vh",
  },
  header: {
    textAlign: "center" as const,
    marginBottom: "40px",
    animation: "fadeIn 1s ease-in",
  },
  title: {
    fontSize: "48px",
    fontWeight: "700" as const,
    marginBottom: "10px",
    textShadow: "2px 2px 4px rgba(0,0,0,0.3)",
    background: "linear-gradient(90deg, #fff 0%, #e0e7ff 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  },
  subtitle: {
    fontSize: "18px",
    opacity: 0.9,
    fontWeight: "300" as const,
  },
  connectContainer: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    minHeight: "60vh",
    gap: "30px",
  },
  connectButton: {
    padding: "16px 48px",
    fontSize: "18px",
    fontWeight: "600" as const,
    background: "linear-gradient(135deg, #ffffff 0%, #f0f4ff 100%)",
    color: "#667eea",
    border: "none",
    borderRadius: "50px",
    cursor: "pointer",
    boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
    transition: "all 0.3s ease",
    fontFamily: "'Poppins', sans-serif",
  },
  card: {
    background: "rgba(255, 255, 255, 0.1)",
    backdropFilter: "blur(10px)",
    borderRadius: "20px",
    padding: "30px",
    marginBottom: "20px",
    boxShadow: "0 8px 32px rgba(0,0,0,0.1)",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    transition: "all 0.3s ease",
  },
  statusBar: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "14px",
    padding: "12px 20px",
    background: "rgba(255, 255, 255, 0.08)",
    borderRadius: "12px",
    marginBottom: "20px",
  },
  statusDot: (status: string) => ({
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    background: status === "ready" ? "#4ade80" : status === "loading" ? "#fbbf24" : "#f87171",
    animation: status === "ready" ? "pulse 2s infinite" : "none",
  }),
  button: {
    padding: "12px 24px",
    fontSize: "14px",
    fontWeight: "500" as const,
    background: "rgba(255, 255, 255, 0.2)",
    color: "#fff",
    border: "1px solid rgba(255, 255, 255, 0.3)",
    borderRadius: "12px",
    cursor: "pointer",
    transition: "all 0.3s ease",
    fontFamily: "'Poppins', sans-serif",
  },
  buttonContainer: {
    display: "flex",
    gap: "15px",
    flexWrap: "wrap" as const,
    marginTop: "20px",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "15px",
    marginTop: "20px",
  },
  statCard: {
    background: "rgba(255, 255, 255, 0.08)",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid rgba(255, 255, 255, 0.1)",
  },
  statLabel: {
    fontSize: "12px",
    opacity: 0.7,
    marginBottom: "8px",
    textTransform: "uppercase" as const,
    letterSpacing: "1px",
  },
  statValue: {
    fontSize: "24px",
    fontWeight: "600" as const,
  },
  messageBox: {
    background: "rgba(255, 255, 255, 0.08)",
    padding: "15px",
    borderRadius: "12px",
    fontSize: "14px",
    marginTop: "15px",
    border: "1px solid rgba(255, 255, 255, 0.1)",
  },
};

function GamePanel() {
  const [storage] = useState(new GenericStringInMemoryStorage());
  const { provider, chainId, isConnected, connect, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner } = useMetaMaskEthersSigner();
  const { instance, status, error } = useFhevm({ provider, chainId, initialMockChains: { 31337: "http://localhost:8545" }, enabled: true });

  const cardPairing = useCardPairing({
    instance: instance!,
    fhevmDecryptionSignatureStorage: storage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });

  if (!isConnected) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <h1 style={styles.title}>Memory Card Game</h1>
          <p style={styles.subtitle}>Privacy-preserving gameplay with Zama FHEVM</p>
        </div>
        <div style={styles.connectContainer}>
          <div style={{ fontSize: "64px" }}>🎮</div>
          <h2 style={{ fontSize: "24px", fontWeight: "500" }}>Connect Your Wallet to Start</h2>
          <button 
            style={styles.connectButton}
            onClick={connect}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 12px 32px rgba(0,0,0,0.3)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.2)";
            }}
          >
            Connect MetaMask
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
      
      <div style={styles.header}>
        <h1 style={styles.title}>Memory Card Game</h1>
        <p style={styles.subtitle}>Privacy-preserving gameplay with Zama FHEVM</p>
      </div>

      <div style={styles.statusBar}>
        <div style={styles.statusDot(status)}></div>
        <span><strong>FHEVM Status:</strong> {status}</span>
        {error && <span style={{ color: "#fca5a5" }}>({error.message})</span>}
      </div>

      <div style={styles.card}>
        <MemoryGame cardPairing={cardPairing} />
      </div>

      <div style={styles.card}>
        <h3 style={{ marginTop: 0, marginBottom: "20px", fontSize: "20px", fontWeight: "600" }}>Your Statistics</h3>
        
        <div style={styles.buttonContainer}>
          <button 
            style={{
              ...styles.button,
              opacity: cardPairing.canDecrypt ? 1 : 0.5,
              cursor: cardPairing.canDecrypt ? "pointer" : "not-allowed",
            }}
            onClick={cardPairing.decryptHandles} 
            disabled={!cardPairing.canDecrypt}
            onMouseEnter={(e) => {
              if (cardPairing.canDecrypt) {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
                e.currentTarget.style.transform = "translateY(-2px)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.2)";
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            🔓 Decrypt My Score/Rank
          </button>
          <button 
            style={{
              ...styles.button,
              opacity: cardPairing.address ? 1 : 0.5,
              cursor: cardPairing.address ? "pointer" : "not-allowed",
            }}
            onClick={cardPairing.refresh} 
            disabled={!cardPairing.address}
            onMouseEnter={(e) => {
              if (cardPairing.address) {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
                e.currentTarget.style.transform = "translateY(-2px)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.2)";
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            🔄 Refresh Score/Rank
          </button>
        </div>

        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Score Handle</div>
            <div style={styles.statValue}>{cardPairing.scoreHandle ? `${cardPairing.scoreHandle.slice(0, 10)}...` : "-"}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Rank Handle</div>
            <div style={styles.statValue}>{cardPairing.rankHandle ? `${cardPairing.rankHandle.slice(0, 10)}...` : "-"}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Score</div>
            <div style={styles.statValue}>{cardPairing.score?.toString() ?? "-"}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Rank</div>
            <div style={styles.statValue}>{cardPairing.rank?.toString() ?? "-"}</div>
          </div>
        </div>

        {cardPairing.message && (
          <div style={styles.messageBox}>
            <strong>Message:</strong> {cardPairing.message}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <MetaMaskProvider>
      <MetaMaskEthersSignerProvider initialMockChains={{ 31337: "http://localhost:8545" }}>
        <GamePanel />
      </MetaMaskEthersSignerProvider>
    </MetaMaskProvider>
  );
}


