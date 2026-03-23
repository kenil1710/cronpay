import React, { useContext, useState } from 'react';
import Profile from '../../Modal/Profile';
import { WalletAddressContext } from '../../constant/constant';
import { adminNavigation, navigation } from '../../config/data';
import { Link, useLocation } from 'react-router-dom';

const Header = () => {
    const [isOpen, setIsOpen] = useState(false);
    const location = useLocation();
    const { isAdmin } = useContext(WalletAddressContext);

    const closeDialog = () => setIsOpen(false);

    return (
        <>
            <div className="h-16 w-full lg:hidden"></div> {/* Mobile spacer for fixed header */}
            <div className="hidden lg:block h-16 w-[calc(100%-265px)] ml-[265px]"></div> {/* Desktop spacer matching App.js margin */}
            <header className='fixed top-0 left-0 w-full z-40 bg-[#020617] border-b border-slate-800 shadow-md backdrop-blur-md'>
                <div className='flex justify-between items-center px-4 py-2 lg:px-6 h-16'>
                    {/* LEFT SIDE: Hamburger & Logo */}
                    <div className='flex items-center gap-2'>
                        <button
                            type="button"
                            className="inline-flex items-center justify-center rounded-md p-2 text-slate-400 lg:hidden hover:bg-slate-800 hover:text-white transition-colors"
                            onClick={() => setIsOpen(true)}
                        >
                            <span className="sr-only">Open main menu</span>
                            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h18M3 6h18M3 18h18"></path>
                            </svg>
                        </button>

                        <Link to="/" className="flex-shrink-0">
                            <img
                                src="/asset/images/navLogo5.png"
                                alt="logo"
                                className="w-20 sm:w-28 transition-all hover:opacity-80"
                            />
                        </Link>
                    </div>

                    {/* RIGHT SIDE: Wallet Profile */}
                    <div className='flex items-center'>
                        <Profile />
                    </div>
                </div>
            </header>

            {/* MOBILE DRAWER MENU */}
            <div className={`fixed inset-0 z-[9999] lg:hidden transition-all duration-300 ${isOpen ? 'visible' : 'invisible'}`} role="dialog" aria-modal="true">
                {/* Dark Overlay */}
                <div className={`fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`} onClick={closeDialog}></div>

                {/* Menu Content */}
                <div className={`fixed inset-y-0 left-0 z-[10000] w-full max-w-[300px] bg-[#020617] border-r border-slate-800 shadow-2xl transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                    <div className='flex flex-col h-full'>
                        {/* Header within drawer */}
                        <div className='p-5 border-b border-slate-800/60 flex items-center justify-between'>
                            <img src="/asset/images/navLogo5.png" alt="logo" className="w-24" />
                            <button type="button" className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors" onClick={closeDialog}>
                                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Navigation Links */}
                        <div className='flex-1 overflow-y-auto px-4 py-6'>
                            <nav className="flex flex-col gap-2">
                                {(isAdmin ? adminNavigation : navigation).map((item) => {
                                    const isActive = location.pathname === item.href;
                                    return (
                                        <Link
                                            key={item.id}
                                            to={item.href}
                                            onClick={closeDialog}
                                            className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-[15px] font-bold transition-all
                                            ${isActive
                                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                                    : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}
                                        >
                                            <i className={`${item.icon} text-lg`}></i>
                                            <span>{item.name}</span>
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>

                        {/* Profile Info & Disconnect */}
                        <div className="p-5 border-t border-slate-800/60 bg-slate-900/20">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-4 px-2">Account Management</p>
                            <Profile isMobile={true} />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Header;