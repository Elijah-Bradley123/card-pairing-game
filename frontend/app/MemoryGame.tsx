import { useEffect, useMemo, useRef, useState } from "react";
import { useCardPairing } from "@/hooks/useCardPairing";

type Card = {
  id: number;
  pairId: number;
  revealed: boolean;
  matched: boolean;
};

function shuffle<T>(array: T[]): T[] {
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const cardSymbols = ["🌟", "🎨", "🎭", "🎪", "🎯", "🎲"];
const cardColors = [
  "#FF6B6B", "#4ECDC4", "#45B7D1", "#FFA07A", "#98D8C8", "#F7DC6F"
];

const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "24px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "20px",
  },
  infoBox: {
    background: "rgba(255, 255, 255, 0.1)",
    padding: "15px 20px",
    borderRadius: "12px",
    border: "1px solid rgba(255, 255, 255, 0.2)",
  },
  infoLabel: {
    fontSize: "12px",
    opacity: 0.8,
    marginBottom: "5px",
    textTransform: "uppercase" as const,
    letterSpacing: "1px",
  },
  infoValue: {
    fontSize: "20px",
    fontWeight: "600" as const,
  },
  progressBar: {
    display: "flex",
    gap: "15px",
    alignItems: "center",
    padding: "20px",
    background: "rgba(255, 255, 255, 0.08)",
    borderRadius: "12px",
    border: "1px solid rgba(255, 255, 255, 0.1)",
  },
  progressItem: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  cardsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "15px",
    padding: "20px 0",
  },
  cardWrapper: {
    perspective: "1000px",
    aspectRatio: "1",
  },
  card: (revealed: boolean, matched: boolean) => ({
    position: "relative" as const,
    width: "100%",
    height: "100%",
    transformStyle: "preserve-3d" as const,
    transition: "transform 0.6s ease",
    transform: revealed || matched ? "rotateY(180deg)" : "rotateY(0deg)",
    cursor: matched ? "default" : "pointer",
  }),
  cardFace: {
    position: "absolute" as const,
    width: "100%",
    height: "100%",
    backfaceVisibility: "hidden" as const,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "16px",
    fontSize: "48px",
    fontWeight: "bold" as const,
    boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
    border: "2px solid rgba(255, 255, 255, 0.3)",
  },
  cardBack: {
    background: "linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.1) 100%)",
    backdropFilter: "blur(10px)",
  },
  cardFront: (color: string, matched: boolean) => ({
    background: matched 
      ? "linear-gradient(135deg, #4ade80 0%, #22c55e 100%)"
      : `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
    transform: "rotateY(180deg)",
    animation: matched ? "matchPulse 0.6s ease" : "none",
  }),
  submitButton: {
    padding: "16px 32px",
    fontSize: "16px",
    fontWeight: "600" as const,
    background: "linear-gradient(135deg, #4ade80 0%, #22c55e 100%)",
    color: "#fff",
    border: "none",
    borderRadius: "12px",
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(74, 222, 128, 0.3)",
    transition: "all 0.3s ease",
    fontFamily: "'Poppins', sans-serif",
    marginTop: "10px",
  },
  completionMessage: {
    textAlign: "center" as const,
    padding: "30px",
    background: "linear-gradient(135deg, rgba(74, 222, 128, 0.2) 0%, rgba(34, 197, 94, 0.2) 100%)",
    borderRadius: "16px",
    border: "2px solid rgba(74, 222, 128, 0.4)",
    animation: "fadeIn 0.5s ease",
  },
  timer: {
    fontSize: "28px",
    fontWeight: "700" as const,
    fontFamily: "monospace",
  },
};

export const MemoryGame: React.FC<{ cardPairing: ReturnType<typeof useCardPairing> }>
  = ({ cardPairing }) => {
  const [totalPairs, setTotalPairs] = useState<number>(6);
  const [maxTimeSeconds, setMaxTimeSeconds] = useState<number>(3600);
  const [difficulty, setDifficulty] = useState<number>(1);

  const [cards, setCards] = useState<Card[]>([]);
  const [firstIdx, setFirstIdx] = useState<number | null>(null);
  const [secondIdx, setSecondIdx] = useState<number | null>(null);

  const [matchedPairs, setMatchedPairs] = useState<number>(0);
  const [elapsed, setElapsed] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const rules = await cardPairing.getRules?.();
      if (!mounted) return;
      if (rules) {
        setMaxTimeSeconds(rules.maxTimeSeconds);
        setDifficulty(rules.difficulty);
      }
      const pairsCount = 6;
      const generated: Card[] = [];
      let idCounter = 0;
      for (let p = 0; p < pairsCount; p++) {
        const a: Card = { id: idCounter++, pairId: p, revealed: false, matched: false };
        const b: Card = { id: idCounter++, pairId: p, revealed: false, matched: false };
        generated.push(a, b);
      }
      setCards(shuffle(generated));
      setMatchedPairs(0);
      setElapsed(0);
      setRunning(false);
    })();
    return () => { mounted = false; };
  }, [cardPairing]);

  useEffect(() => {
    if (!running) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    if (!timerRef.current) {
      timerRef.current = window.setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running]);

  useEffect(() => {
    if (matchedPairs >= totalPairs) {
      setRunning(false);
    }
  }, [matchedPairs, totalPairs]);

  const onCardClick = (idx: number) => {
    if (matchedPairs >= totalPairs) return;
    if (cards[idx].matched || cards[idx].revealed) return;
    if (!running) setRunning(true);

    const next = cards.slice();
    next[idx] = { ...next[idx], revealed: true };

    if (firstIdx === null) {
      setCards(next);
      setFirstIdx(idx);
      return;
    }
    if (secondIdx === null && idx !== firstIdx) {
      setCards(next);
      setSecondIdx(idx);
      const a = next[firstIdx];
      const b = next[idx];
      if (a.pairId === b.pairId) {
        window.setTimeout(() => {
          const done = next.slice();
          done[firstIdx] = { ...done[firstIdx], matched: true };
          done[idx] = { ...done[idx], matched: true };
          setCards(done);
          setFirstIdx(null);
          setSecondIdx(null);
          setMatchedPairs((m) => m + 1);
        }, 400);
      } else {
        window.setTimeout(() => {
          const back = next.slice();
          back[firstIdx] = { ...back[firstIdx], revealed: false };
          back[idx] = { ...back[idx], revealed: false };
          setCards(back);
          setFirstIdx(null);
          setSecondIdx(null);
        }, 800);
      }
    }
  };

  const submitCurrent = async () => {
    const clampedMatches = Math.min(matchedPairs, totalPairs);
    const clampedTime = Math.min(elapsed, maxTimeSeconds);
    await cardPairing.submitResult(clampedMatches, clampedTime);
    cardPairing.refresh?.();
  };

  const allMatched = useMemo(() => matchedPairs >= totalPairs, [matchedPairs, totalPairs]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes matchPulse {
          0%, 100% { transform: rotateY(180deg) scale(1); }
          50% { transform: rotateY(180deg) scale(1.1); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes shake {
          0%, 100% { transform: rotateY(180deg) translateX(0); }
          25% { transform: rotateY(180deg) translateX(-5px); }
          75% { transform: rotateY(180deg) translateX(5px); }
        }
      `}</style>

      <div style={styles.header}>
        <div style={styles.infoBox}>
          <div style={styles.infoLabel}>Game Rules</div>
          <div style={styles.infoValue}>
            {totalPairs} Pairs · {maxTimeSeconds}s Max · Level {difficulty}
          </div>
        </div>
        <div style={styles.infoBox}>
          <div style={styles.infoLabel}>Timer</div>
          <div style={{ ...styles.infoValue, ...styles.timer }}>
            {formatTime(elapsed)}
          </div>
        </div>
        <div style={styles.infoBox}>
          <div style={styles.infoLabel}>Progress</div>
          <div style={styles.infoValue}>
            {matchedPairs} / {totalPairs} Matched
          </div>
        </div>
      </div>

      {allMatched && (
        <div style={styles.completionMessage}>
          <div style={{ fontSize: "48px", marginBottom: "10px" }}>🎉</div>
          <h2 style={{ margin: "0 0 10px 0", fontSize: "28px" }}>Congratulations!</h2>
          <p style={{ margin: 0, fontSize: "16px", opacity: 0.9 }}>
            You completed the game in {formatTime(elapsed)}!
          </p>
        </div>
      )}

      <div style={styles.cardsGrid}>
        {cards.map((c, i) => (
          <div key={c.id} style={styles.cardWrapper}>
            <div 
              style={styles.card(c.revealed, c.matched)}
              onClick={() => onCardClick(i)}
            >
              <div style={{
                ...styles.cardFace,
                ...styles.cardBack,
              }}>
                <div style={{ 
                  fontSize: "32px",
                  opacity: 0.6,
                  userSelect: "none" as const,
                }}>
                  ❓
                </div>
              </div>
              <div style={{
                ...styles.cardFace,
                ...styles.cardFront(cardColors[c.pairId], c.matched),
              }}>
                <div style={{ userSelect: "none" as const }}>
                  {cardSymbols[c.pairId]}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ textAlign: "center" as const }}>
        <button 
          style={{
            ...styles.submitButton,
            opacity: cardPairing.canSubmit ? 1 : 0.5,
            cursor: cardPairing.canSubmit ? "pointer" : "not-allowed",
          }}
          onClick={submitCurrent} 
          disabled={!cardPairing.canSubmit}
          onMouseEnter={(e) => {
            if (cardPairing.canSubmit) {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 6px 20px rgba(74, 222, 128, 0.4)";
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 4px 12px rgba(74, 222, 128, 0.3)";
          }}
        >
          📊 Submit Current Score
        </button>
      </div>
    </div>
  );
};
