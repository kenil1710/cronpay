import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { createPublicClient, defineChain } from 'viem';
import { http } from 'wagmi';

const chainId = Number(process.env.REACT_APP_CHAIN_ID);
const rpcUrlRaw = process.env.REACT_APP_RPC_URL;
const rpcUrl = typeof rpcUrlRaw === 'string' ? rpcUrlRaw.replace(/^"|"$/g, '') : undefined;
const chainNameRaw = process.env.REACT_APP_CHAIN_NAME;
const chainName = typeof chainNameRaw === 'string' ? chainNameRaw.replace(/^"|"$/g, '') : 'Custom';
const explorerUrlRaw = process.env.REACT_APP_BLOCK_EXPLORER_URL;
const explorerUrl = typeof explorerUrlRaw === 'string' ? explorerUrlRaw.replace(/^"|"$/g, '') : undefined;
const nativeSymbolRaw = process.env.REACT_APP_NATIVE_TOKEN_SYMBOL;
const nativeSymbol = typeof nativeSymbolRaw === 'string' ? nativeSymbolRaw.replace(/^"|"$/g, '') : 'ETH';
const nativeDecimals = Number(process.env.REACT_APP_NATIVE_TOKEN_DECIMAL || 18);

export const chain = defineChain({
  id: chainId,
  name: chainName,
  nativeCurrency: {
    name: nativeSymbol,
    symbol: nativeSymbol,
    decimals: nativeDecimals,
  },
  rpcUrls: {
    default: { http: rpcUrl ? [rpcUrl] : [] },
    public: { http: rpcUrl ? [rpcUrl] : [] },
  },
  blockExplorers: explorerUrl
    ? {
        default: {
          name: 'Explorer',
          url: explorerUrl,
        },
      }
    : undefined,
  testnet: true,
});

export const publicClient = createPublicClient({
  chain,
  transport: http(rpcUrl),
});

// Set up wagmi config with RainbowKit
export const config = getDefaultConfig({
  appName: 'CronPay - Crypto Payment Gateway',
  projectId: process.env.REACT_APP_WALLETCONNECT_PROJECT_ID || 'YOUR_PROJECT_ID',
  chains: [chain],
  transports: {
    [chain.id]: http(rpcUrl),
  },
});
