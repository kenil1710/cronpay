import React, { useContext, useEffect, useState } from 'react'
import { initialTokenList, TokenContext } from '../../constant/constant';
import { useAccount } from 'wagmi';
import { convertBigToSmallDigitWithSpecificDecimal, getTokenBalance } from '../../utils/commonFunction';
import { chevronDownIcon } from '../../constant/icon';
import Loader from '../loader/Loader';

const Token = ({ handleSelectToken, token }) => {

    const { tokenList, setTokenList } = useContext(TokenContext);
    const [isOpenFromDropdown, setIsOpenFromDropdown] = useState(false);

    const { address: walletAddress } = useAccount()

    const toggleFirstDropdown = () => {
        setIsOpenFromDropdown(!isOpenFromDropdown);
    };

    const handleTokenSelect = (item) => {
        handleSelectToken(item)
        setIsOpenFromDropdown(false);
    }


    const fetchTokenBalances = async () => {
        const updatedTokenList = await Promise.all(
            initialTokenList.map(async (token) => {
                try {
                    const balance = await getTokenBalance(token.address, walletAddress);
                    return { ...token, balance };
                } catch (error) {
                    console.error(`Error fetching balance for ${token.symbol}:`, error);
                    return { ...token, balance: '0' }; // Default to 0 if there's an error
                }
            })
        );
        setTokenList(updatedTokenList);
    };

    useEffect(() => {
        fetchTokenBalances();
        // eslint-disable-next-line
    }, [initialTokenList, walletAddress, token]);


    return (
        <div className="relative">
            <div
                onClick={toggleFirstDropdown}
                className="flex justify-between items-center gap-5 rounded-xl border border-slate-700 p-2.5 bg-[#020617]/90 text-slate-100 cursor-pointer transition-colors hover:border-slate-600 focus:ring-2 focus:ring-blue-500/50"
            >
                {token.name ? (
                    <div className="flex items-center justify-between w-full">
                        <div className="flex">
                            <img src={token.logoURI} alt={token.name} className="w-6 h-6 rounded-full bg-slate-800 object-cover me-2" />
                            <span>{token.symbol}</span>
                        </div>
                        <i className={chevronDownIcon}></i>
                    </div>
                ) : (
                    <div className="flex justify-between w-full">
                        <span className="text-slate-500">Select Token</span>
                        <i className={chevronDownIcon}></i>
                    </div>
                )}
            </div>
            {isOpenFromDropdown && (
                <ul className="absolute bg-[#0b1120] border border-slate-700 w-full max-h-52 overflow-y-auto py-2 rounded-xl shadow-xl z-20 mt-1">
                    {tokenList.map((item) => (
                        <li
                            key={item.address}
                            onClick={() => handleTokenSelect(item)}
                            className="flex items-center cursor-pointer hover:bg-slate-800/80 text-slate-200 px-3 py-2.5 transition-colors"
                        >
                            <div className="flex justify-between items-center w-full">
                                <div className="flex">
                                    <img src={item.logoURI} alt={item.name} className="w-7 h-7 rounded-full object-cover me-2" />
                                    <span>{item.symbol}</span>
                                </div>
                                <span className="text-sm text-slate-400">{convertBigToSmallDigitWithSpecificDecimal(item.balance, item.decimals) ?? <Loader size="15px" stroke="#3b82f6" />}</span>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default Token