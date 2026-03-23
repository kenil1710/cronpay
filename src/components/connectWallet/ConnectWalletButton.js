import React from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';

const ConnectWalletButton = () => {
    return (
        <div className='flex justify-center mt-10'>
            <ConnectButton showBalance={false} />
        </div>
    )
}

export default ConnectWalletButton