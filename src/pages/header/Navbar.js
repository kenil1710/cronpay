import React, { useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { CPGABI } from '../../ABI/ABI';
import Profile from '../../Modal/Profile';
import { adminNavigation, navigation } from '../../config/data';
import { CPGAddress, WalletAddressContext } from '../../constant/constant';
import { readContractData } from '../../utils/contractInstance';

const Navbar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const location = useLocation();

    const { adminWalletAddress, setAdminWalletAddress, isAdmin, setIsAdmin } = useContext(WalletAddressContext)

    const { address: walletAddress } = useAccount()

    const closeDialog = () => {
        setIsOpen(false);
    };


    // const getAdminWalletAddress = async () => {
    //     try {
    //         const adminAddress = await readContractData(CPGAddress, CPGABI, 'admin', [])
    //         // setAdminWalletAddress(adminAddress);
    //         setAdminWalletAddress('0xD2B8EFE32f6AF2031D90dEdB3bDAcf54d4DAa09E');


    //     } catch (error) {
    //         console.log(error.message);

    //     }

    // }

    // const checkIfAdmin = () => {
    //     // if (walletAddress === adminWalletAddress) {
    //     setIsAdmin(true);
    //     // } else {
    //     // setIsAdmin(false);
    //     // }
    // }

    // useEffect(() => {
    //     getAdminWalletAddress()
    //     checkIfAdmin();
    //     // eslint-disable-next-line
    // }, [adminWalletAddress]);



    return (
        <div>
            <aside
                id="logo-sidebar"
                /* Change: Added 'hidden' by default and 'lg:block' so it ONLY exists on desktop */
                className="hidden lg:block fixed top-0 left-0 w-64 h-screen z-30"
                aria-label="Sidebar"
            >
                <div className="h-full pb-4 overflow-y-auto flex flex-col justify-between bg-[#020617] border-r border-slate-800 shadow-[6px_0_18px_rgba(0,0,0,0.85)]">
                    <div className="mt-20 px-2">
                        {isAdmin
                            ? adminNavigation.map((item) => {
                                const isActive = location.pathname === item.href;
                                return (
                                    <Link
                                        key={item.id}
                                        to={item.href}
                                        className={`group flex items-center mt-2 rounded-xl py-3 px-3 text-sm font-medium transition-all duration-200
                                        ${isActive
                                                ? 'bg-slate-900 text-blue-200 border border-blue-500/60'
                                                : 'text-slate-300 hover:bg-slate-900/70 hover:text-blue-200'}`}
                                        onClick={() => {
                                            setIsOpen(false);
                                        }}
                                    >
                                        <span
                                            className={`mr-2 h-7 w-7 flex items-center justify-center rounded-lg text-base
                                            ${isActive ? 'bg-blue-900/70 text-blue-200' : 'bg-slate-800 text-slate-400 group-hover:bg-blue-900/70 group-hover:text-blue-200'}`}
                                        >
                                            <i className={`${item.icon}`}></i>
                                        </span>
                                        <span className="ml-1 text-[15px]">{item.name}</span>
                                    </Link>
                                );
                            })
                            : navigation.map((item) => {
                                const isActive =
                                    location.pathname === item.href ||
                                    (item.href === "/dispute" && location.pathname.startsWith("/dispute")) ||
                                    (item.href === "/" && location.pathname === "/");
                                return (
                                    <Link
                                        key={item.id}
                                        to={item.href}
                                        className={`group flex items-center mt-2 rounded-xl py-3 px-3 text-sm font-medium transition-all duration-200
                                        ${isActive
                                                ? 'bg-slate-900 text-blue-200 border border-blue-500/60'
                                                : 'text-slate-300 hover:bg-slate-900/70 hover:text-blue-200'}`}
                                    >
                                        <span
                                            className={`mr-2 h-7 w-7 flex items-center justify-center rounded-lg text-base
                                            ${isActive ? 'bg-blue-900/70 text-blue-200' : 'bg-slate-800 text-slate-400 group-hover:bg-blue-900/70 group-hover:text-blue-200'}`}
                                        >
                                            <i className={`${item.icon}`}></i>
                                        </span>
                                        <span className="ml-1 text-[15px]">{item.name}</span>
                                    </Link>
                                );
                            })}
                    </div>
                </div>
            </aside>
        </div>
    )
}

export default Navbar