import React from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'

const Profile = ({ isMobile = false }) => {
    return (
        <div className={isMobile ? 'flex flex-col gap-3 min-w-full' : ''}>
            <ConnectButton
                showBalance={false}
                chainStatus={isMobile ? 'none' : 'icon'}
                accountStatus={isMobile ? 'full' : 'avatar'}
            />
        </div>
    )
}

export default Profile