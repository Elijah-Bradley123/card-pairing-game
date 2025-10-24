# CardPairing Frontend (FHEVM / Relayer SDK)

## Prerequisites
- Node 18+
- MetaMask (or EIP-1193 compatible wallet)
- Contracts deployed via `../backend` to Sepolia or localhost

## Scripts
- `npm run genabi`: generate `abi/CardPairingABI.ts` and `abi/CardPairingAddresses.ts` from `../backend/deployments`
- `npm run dev`: Next.js dev using real Relayer SDK (Sepolia)
- `npm run dev:mock`: Next.js dev using local Hardhat + mock FHEVM

## Local (Mock) development
1. In `../backend`: `npm run deploy` (starts localhost 31337 deployments)
2. In this folder: `npm run dev:mock`

## Sepolia (Real Relayer SDK)
1. In `../backend`: `npm run deploy:sepolia` (requires env for mnemonic / RPC)
2. In this folder: `npm run dev`

The app dynamically loads the Relayer SDK from CDN and initializes an instance bound to Sepolia config. Decryption uses EIP-712 signatures and `userDecrypt` via the Relayer.

## Notes
- The front-end aligns with the official template architecture (`RelayerSDKLoader`, `createFhevmInstance`, `FhevmDecryptionSignature`).
- Public key/params are cached in IndexedDB (see `fhevm/internal/PublicKeyStorage.ts`).
