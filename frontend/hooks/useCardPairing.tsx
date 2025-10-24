"use client";

import { ethers } from "ethers";
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { CardPairingABI } from "@/abi/CardPairingABI";
import { CardPairingAddresses } from "@/abi/CardPairingAddresses";

type ContractInfo = {
  abi: typeof CardPairingABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

type GameRules = {
  totalPairs: number;
  maxTimeSeconds: number;
  difficulty: number;
};

function resolveContract(chainId: number | undefined): ContractInfo {
  if (!chainId) return { abi: CardPairingABI.abi };
  const entry = CardPairingAddresses[chainId.toString() as keyof typeof CardPairingAddresses];
  if (!("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: CardPairingABI.abi, chainId };
  }
  return { address: entry.address as `0x${string}`, chainId: entry.chainId ?? chainId, chainName: entry.chainName, abi: CardPairingABI.abi };
}

export const useCardPairing = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<(ethersSigner: ethers.JsonRpcSigner | undefined) => boolean>;
}) => {
  const { instance, fhevmDecryptionSignatureStorage, chainId, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner } = parameters;

  const [myScoreHandle, setMyScoreHandle] = useState<string | undefined>(undefined);
  const [myRankHandle, setMyRankHandle] = useState<string | undefined>(undefined);
  const [clearScore, setClearScore] = useState<bigint | undefined>(undefined);
  const [clearRank, setClearRank] = useState<bigint | undefined>(undefined);
  const [message, setMessage] = useState<string>("");

  const isRefreshingRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const isDecryptingRef = useRef<boolean>(false);
  const isRankingRef = useRef<boolean>(false);

  const contractRef = useRef<ContractInfo | undefined>(undefined);

  const contractInfo = useMemo(() => {
    const c = resolveContract(chainId);
    contractRef.current = c;
    if (typeof chainId === "number" && !c.address) {
      setMessage(`CardPairing not deployed for chainId=${chainId}`);
    }
    return c;
  }, [chainId]);

  const canSubmit = useMemo(() => {
    return contractInfo.address && instance && ethersSigner && !isSubmittingRef.current;
  }, [contractInfo.address, instance, ethersSigner]);

  const canDecrypt = useMemo(() => {
    return contractInfo.address && instance && ethersSigner && (myScoreHandle || myRankHandle) && !isDecryptingRef.current;
  }, [contractInfo.address, instance, ethersSigner, myScoreHandle, myRankHandle]);

  const submitResult = useCallback(async (matches: number, timeSeconds: number) => {
    if (!contractInfo.address || !instance || !ethersSigner) return;
    if (isSubmittingRef.current) return;

    const thisChainId = chainId;
    const thisAddress = contractInfo.address;
    const thisSigner = ethersSigner;
    const thisContract = new ethers.Contract(thisAddress, contractInfo.abi, thisSigner);

    isSubmittingRef.current = true;
    setMessage("Prepare encrypted input...");

    await new Promise(r => setTimeout(r, 100));
    const input = instance.createEncryptedInput(thisAddress, thisSigner.address);
    input.add32(matches);
    input.add32(timeSeconds);
    const enc = await input.encrypt();

    if (!sameChain.current(thisChainId) || !sameSigner.current(thisSigner)) {
      setMessage("Ignore submit (stale)");
      isSubmittingRef.current = false;
      return;
    }

    setMessage("Call submitResult...");
    try {
      const tx = await thisContract.submitResult(enc.handles[0], enc.handles[1], enc.inputProof);
      await tx.wait();
      setMessage(`submitResult done: ${tx.hash}`);
      refreshHandles();
    } catch (e: any) {
      setMessage(`submitResult failed: ${e?.message ?? e}`);
    } finally {
      isSubmittingRef.current = false;
    }
  }, [contractInfo.address, contractInfo.abi, instance, ethersSigner, chainId, sameChain, sameSigner]);

  const computeMyRank = useCallback(async () => {
    if (!contractInfo.address || !ethersSigner) return;
    if (isRankingRef.current) return;
    const thisChainId = chainId;
    const thisAddress = contractInfo.address;
    const thisSigner = ethersSigner;
    const thisContract = new ethers.Contract(thisAddress, contractInfo.abi, thisSigner);
    isRankingRef.current = true;
    setMessage("Call computeMyRank...");
    try {
      const tx = await thisContract.computeMyRank();
      await tx.wait();
      setMessage(`computeMyRank done: ${tx.hash}`);
      refreshHandles();
    } catch (e: any) {
      setMessage(`computeMyRank failed: ${e?.message ?? e}`);
    } finally {
      isRankingRef.current = false;
    }
  }, [contractInfo.address, contractInfo.abi, ethersSigner, chainId]);

  const refreshHandles = useCallback(() => {
    if (isRefreshingRef.current) return;
    if (!contractRef.current?.address || !(ethersSigner || ethersReadonlyProvider)) {
      setMyScoreHandle(undefined);
      setMyRankHandle(undefined);
      return;
    }
    isRefreshingRef.current = true;
    const thisChainId = contractRef.current.chainId;
    const thisAddress = contractRef.current.address!;
    const runner = (ethersSigner as ethers.ContractRunner) ?? ethersReadonlyProvider!;
    const contract = new ethers.Contract(thisAddress, contractRef.current.abi, runner);
    Promise.all([contract.getMyScore(), contract.getMyRank()])
      .then(([scoreHandle, rankHandle]: [string, string]) => {
        const chainOk = sameChain.current(thisChainId);
        const signerOk = !ethersSigner || sameSigner.current(ethersSigner);
        if (chainOk && signerOk && thisAddress === contractRef.current?.address) {
          setMyScoreHandle(scoreHandle);
          setMyRankHandle(rankHandle);
        }
      })
      .finally(() => { isRefreshingRef.current = false; });
  }, [ethersReadonlyProvider, ethersSigner, sameChain, sameSigner]);

  useEffect(() => { refreshHandles(); }, [refreshHandles]);

  const refresh = useCallback(() => {
    setClearScore(undefined);
    setClearRank(undefined);
    refreshHandles();
  }, [refreshHandles]);

  const decryptHandles = useCallback(async () => {
    if (!contractInfo.address || !instance || !ethersSigner) return;
    if (isDecryptingRef.current) return;
    const thisChainId = chainId;
    const thisAddress = contractInfo.address;
    const thisSigner = ethersSigner;
    isDecryptingRef.current = true;
    setMessage("Build decryption signature...");
    try {
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [thisAddress],
        thisSigner,
        fhevmDecryptionSignatureStorage
      );
      if (!sig) { setMessage("Unable to build decryption signature"); return; }
      setMessage("userDecrypt...");
      const pairs = [] as { handle: string; contractAddress: string }[];
      if (myScoreHandle && myScoreHandle !== ethers.ZeroHash) pairs.push({ handle: myScoreHandle, contractAddress: thisAddress });
      if (myRankHandle && myRankHandle !== ethers.ZeroHash) pairs.push({ handle: myRankHandle, contractAddress: thisAddress });
      if (pairs.length === 0) { setMessage("Nothing to decrypt"); return; }
      const res = await instance.userDecrypt(
        pairs,
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );
      if (!sameChain.current(thisChainId) || !sameSigner.current(thisSigner)) { setMessage("Ignore decrypt (stale)"); return; }
      if (myScoreHandle) setClearScore(res[myScoreHandle] as bigint);
      if (myRankHandle) setClearRank(res[myRankHandle] as bigint);
      setMessage("Decryption complete");
    } catch (e: any) {
      setMessage(`Decrypt failed: ${e?.message ?? e}`);
    } finally {
      isDecryptingRef.current = false;
    }
  }, [contractInfo.address, instance, ethersSigner, chainId, myScoreHandle, myRankHandle, fhevmDecryptionSignatureStorage, sameChain, sameSigner]);

  const getRules = useCallback(async (): Promise<GameRules | undefined> => {
    if (!contractRef.current?.address || !(ethersSigner || ethersReadonlyProvider)) return undefined;
    const thisChainId = contractRef.current.chainId;
    const thisAddress = contractRef.current.address!;
    const runner = (ethersSigner as ethers.ContractRunner) ?? ethersReadonlyProvider!;
    try {
      const contract = new ethers.Contract(thisAddress, contractRef.current.abi, runner);
      const [totalPairs, maxTimeSeconds, difficulty] = await contract.getRules();
      if (!sameChain.current(thisChainId)) return undefined;
      return {
        totalPairs: Number(totalPairs),
        maxTimeSeconds: Number(maxTimeSeconds),
        difficulty: Number(difficulty),
      };
    } catch {
      return undefined;
    }
  }, [ethersReadonlyProvider, ethersSigner, sameChain]);

  return {
    address: contractInfo.address,
    message,
    canSubmit,
    canDecrypt,
    refresh,
    getRules,
    submitResult,
    computeMyRank,
    decryptHandles,
    scoreHandle: myScoreHandle,
    rankHandle: myRankHandle,
    score: clearScore,
    rank: clearRank,
  };
};


