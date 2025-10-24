import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Eip1193Provider, ethers } from "ethers";

interface ProviderConnectInfo { readonly chainId: string; }
interface ProviderRpcError extends Error { message: string; code: number; data?: unknown; }
type ConnectListenerFn = (connectInfo: ProviderConnectInfo) => void;
type DisconnectListenerFn = (error: ProviderRpcError) => void;
type ChainChangedListenerFn = (chainId: string) => void;
type AccountsChangedListenerFn = (accounts: string[]) => void;

type Eip1193EventMap = {
  connect: ConnectListenerFn;
  chainChanged: ChainChangedListenerFn;
  accountsChanged: AccountsChangedListenerFn;
  disconnect: DisconnectListenerFn;
};
type Eip1193EventFn = <E extends keyof Eip1193EventMap>(event: E, fn: Eip1193EventMap[E]) => void;
interface Eip1193ProviderWithEvent extends ethers.Eip1193Provider { on?: Eip1193EventFn; off?: Eip1193EventFn; addListener?: Eip1193EventFn; removeListener?: Eip1193EventFn; }

export interface UseMetaMaskState {
  provider: Eip1193Provider | undefined;
  chainId: number | undefined;
  accounts: string[] | undefined;
  isConnected: boolean;
  error: Error | undefined;
  connect: () => void;
}

function useMetaMaskInternal(): UseMetaMaskState {
  const [_currentProvider, _setCurrentProvider] = useState<Eip1193ProviderWithEvent | undefined>(undefined);
  const [chainId, _setChainId] = useState<number | undefined>(undefined);
  const [accounts, _setAccounts] = useState<string[] | undefined>(undefined);

  const connectListenerRef = useRef<ConnectListenerFn | undefined>(undefined);
  const disconnectListenerRef = useRef<DisconnectListenerFn | undefined>(undefined);
  const chainChangedListenerRef = useRef<ChainChangedListenerFn | undefined>(undefined);
  const accountsChangedListenerRef = useRef<AccountsChangedListenerFn | undefined>(undefined);

  const metaMaskProviderRef = useRef<Eip1193ProviderWithEvent | undefined>(undefined);

  const hasProvider = Boolean(_currentProvider);
  const hasAccounts = (accounts?.length ?? 0) > 0;
  const hasChain = typeof chainId === "number";
  const isConnected = hasProvider && hasAccounts && hasChain;

  const connect = useCallback(() => {
    if (!_currentProvider) return;
    if (accounts && accounts.length > 0) return;
    _currentProvider.request({ method: "eth_requestAccounts" });
  }, [_currentProvider, accounts]);

  useEffect(() => {
    const next = (window as any)?.ethereum as Eip1193ProviderWithEvent | undefined;

    const prev = metaMaskProviderRef.current;
    if (prev === next) return;

    if (prev) {
      if (connectListenerRef.current) { prev.off?.("connect", connectListenerRef.current); prev.removeListener?.("connect", connectListenerRef.current); connectListenerRef.current = undefined; }
      if (disconnectListenerRef.current) { prev.off?.("disconnect", disconnectListenerRef.current); prev.removeListener?.("disconnect", disconnectListenerRef.current); disconnectListenerRef.current = undefined; }
      if (chainChangedListenerRef.current) { prev.off?.("chainChanged", chainChangedListenerRef.current); prev.removeListener?.("chainChanged", chainChangedListenerRef.current); chainChangedListenerRef.current = undefined; }
      if (accountsChangedListenerRef.current) { prev.off?.("accountsChanged", accountsChangedListenerRef.current); prev.removeListener?.("accountsChanged", accountsChangedListenerRef.current); accountsChangedListenerRef.current = undefined; }
    }

    _setCurrentProvider(undefined);
    _setChainId(undefined);
    _setAccounts(undefined);

    metaMaskProviderRef.current = next;

    let nextConnectListener: ConnectListenerFn | undefined = undefined;
    let nextDisconnectListener: DisconnectListenerFn | undefined = undefined;
    let nextChainChangedListener: ChainChangedListenerFn | undefined = undefined;
    let nextAccountsChangedListener: AccountsChangedListenerFn | undefined = undefined;

    connectListenerRef.current = undefined;
    disconnectListenerRef.current = undefined;
    chainChangedListenerRef.current = undefined;
    accountsChangedListenerRef.current = undefined;

    if (next) {
      nextConnectListener = (connectInfo: ProviderConnectInfo) => {
        if (next !== metaMaskProviderRef.current) return;
        _setCurrentProvider(next);
        _setChainId(Number.parseInt(connectInfo.chainId, 16));
      };
      connectListenerRef.current = nextConnectListener;

      nextDisconnectListener = (_error: ProviderRpcError) => {
        if (next !== metaMaskProviderRef.current) return;
        _setCurrentProvider(undefined);
        _setChainId(undefined);
        _setAccounts(undefined);
      };
      disconnectListenerRef.current = nextDisconnectListener;

      nextChainChangedListener = (chainId: string) => {
        if (next !== metaMaskProviderRef.current) return;
        _setCurrentProvider(next);
        _setChainId(Number.parseInt(chainId, 16));
      };
      chainChangedListenerRef.current = nextChainChangedListener;

      nextAccountsChangedListener = (accounts: string[]) => {
        if (next !== metaMaskProviderRef.current) return;
        _setCurrentProvider(next);
        _setAccounts(accounts);
      };
      accountsChangedListenerRef.current = nextAccountsChangedListener;

      if ((next as any).on) {
        (next as any).on("connect", nextConnectListener);
        (next as any).on("disconnect", nextDisconnectListener);
        (next as any).on("chainChanged", nextChainChangedListener);
        (next as any).on?.("accountsChanged", nextAccountsChangedListener);
      } else {
        (next as any).addListener?.("connect", nextConnectListener);
        (next as any).addListener?.("disconnect", nextDisconnectListener);
        (next as any).addListener?.("chainChanged", nextChainChangedListener);
        (next as any).addListener?.("accountsChanged", nextAccountsChangedListener);
      }

      const updateChainId = async () => {
        if (next !== metaMaskProviderRef.current) return;
        try {
          const [chainIdHex, accountsArray] = await Promise.all([
            (next as any).request({ method: "eth_chainId" }),
            (next as any).request({ method: "eth_accounts" }),
          ]);
          _setCurrentProvider(next);
          _setChainId(Number.parseInt(chainIdHex, 16));
          _setAccounts(accountsArray);
        } catch {
          _setCurrentProvider(next);
          _setChainId(undefined);
          _setAccounts(undefined);
        }
      };

      updateChainId();
    }
  }, []);

  useEffect(() => {
    return () => {
      const current = metaMaskProviderRef.current;
      if (current) {
        const chainChangedListener = chainChangedListenerRef.current;
        const accountsChangedListener = accountsChangedListenerRef.current;
        const connectListener = connectListenerRef.current;
        const disconnectListener = disconnectListenerRef.current;
        if (connectListener) { (current as any).off?.("connect", connectListener); (current as any).removeListener?.("connect", connectListener); }
        if (disconnectListener) { (current as any).off?.("disconnect", disconnectListener); (current as any).removeListener?.("disconnect", disconnectListener); }
        if (chainChangedListener) { (current as any).off?.("chainChanged", chainChangedListener); (current as any).removeListener?.("chainChanged", chainChangedListener); }
        if (accountsChangedListener) { (current as any).off?.("accountsChanged", accountsChangedListener); (current as any).removeListener?.("accountsChanged", accountsChangedListener); }
      }
      chainChangedListenerRef.current = undefined;
      metaMaskProviderRef.current = undefined;
    };
  }, []);

  return { provider: _currentProvider as unknown as Eip1193Provider, chainId, accounts, isConnected, error: undefined, connect };
}

interface MetaMaskProviderProps { children: ReactNode; }
const MetaMaskContext = createContext<UseMetaMaskState | undefined>(undefined);

export const MetaMaskProvider: React.FC<MetaMaskProviderProps> = ({ children }) => {
  const { provider, chainId, accounts, isConnected, error, connect } = useMetaMaskInternal();
  return (
    <MetaMaskContext.Provider value={{ provider, chainId, accounts, isConnected, error, connect }}>
      {children}
    </MetaMaskContext.Provider>
  );
};

export function useMetaMask() {
  const context = useContext(MetaMaskContext);
  if (context === undefined) {
    throw new Error("useMetaMask must be used within a MetaMaskProvider");
  }
  return context;
}


