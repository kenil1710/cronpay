import React from 'react';
import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import { shortenWalletAddress } from '../utils/commonFunction';
import { targetChainId } from '../constant/constant';

const Profile = ({ isMobile = false }) => {
    const { address, isConnected, chainId } = useAccount();
    const { disconnect } = useDisconnect();
    const { connect, connectors, isPending, pendingConnector } = useConnect();
    const { switchChain, isPending: isSwitchingChain } = useSwitchChain();

    const getConnectorLabel = (connector) => {
        if (connector.name?.toLowerCase().includes('walletconnect')) return 'WalletConnect';
        if (connector.name?.toLowerCase().includes('metamask')) return 'MetaMask';
        if (connector.name?.toLowerCase().includes('injected')) return 'Browser Wallet';
        return connector.name;
    };

    if (!isConnected) {
        return (
            <div className={isMobile ? 'flex flex-col gap-3 min-w-full' : ''}>
                <div className={isMobile ? 'flex flex-col gap-3' : 'flex items-center gap-3'}>
                    {connectors.map((connector) => (
                        <button
                            key={connector.uid || connector.id}
                            type="button"
                            onClick={() => connect({ connector })}
                            disabled={isPending}
                            className="rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                        >
                            {isPending && pendingConnector?.id === connector.id ? `Opening ${getConnectorLabel(connector)}...` : `Connect ${getConnectorLabel(connector)}`}
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    const wrongNetwork = chainId !== targetChainId;

    return (
        <div className={isMobile ? 'flex flex-col gap-3 min-w-full' : 'flex items-center gap-3'}>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2 text-sm font-semibold text-white">
                {shortenWalletAddress(address || '')}
            </div>
            {wrongNetwork && (
                <button
                    type="button"
                    onClick={() => switchChain({ chainId: targetChainId })}
                    disabled={isSwitchingChain}
                    className="rounded-2xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                >
                    {isSwitchingChain ? 'Switching...' : 'Switch Network'}
                </button>
            )}
            <button
                type="button"
                onClick={() => disconnect()}
                className="rounded-2xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
                Disconnect
            </button>
        </div>
    );
};

export default Profile;
