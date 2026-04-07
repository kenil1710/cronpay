import React, { useEffect, useMemo, useState } from 'react';
import { ethers } from 'ethers';
import { useAccount, useWriteContract } from 'wagmi';
import ConnectWalletButton from '../../components/connectWallet/ConnectWalletButton';
import SwitchNetworkButton from '../../components/connectWallet/SwitchNetworkButton';
import { ERC20ABI, TaskEscrowABI } from '../../ABI/ABI';
import {
    IPFS_GATEWAY,
    PINATA_JWT,
    TASK_ESCROW_ADDRESS,
    targetChainId,
} from '../../constant/constant';
import {
    copyToClipboard,
    fireErrorToast,
    fireInfoToast,
    fireSuccessToast,
    formatNumber,
    shortenWalletAddress,
} from '../../utils/commonFunction';
import { publicClient } from '../../utils/wagmiConfig';
import { readContractData } from '../../utils/contractInstance';
import {
    createTaskMetadataHash,
    fetchTaskMetadataFromIpfs,
    ipfsUriToHttp,
    serializeTaskMetadata,
    uploadTaskMetadataToPinata,
} from '../../utils/ipfsTaskMetadata';
import { TARGET_ESCROW_FLOWS, resolveEscrowStatus } from './helpers';

const emptyForm = {
    companyName: '',
    taskTitle: '',
    taskSummary: '',
    employeeAddress: '',
    amount: '',
    dueDate: '',
    category: '',
    skills: '',
    acceptanceCriteria: '',
};

const formatTimestamp = (value) => {
    if (!value || Number(value) === 0) return 'Not set';
    return new Date(Number(value) * 1000).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
};

const CompanyJob = () => {
    const { isConnected, address: walletAddress, chainId } = useAccount();
    const { writeContractAsync } = useWriteContract();

    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [activeAction, setActiveAction] = useState('');
    const [escrows, setEscrows] = useState([]);
    const [allEscrows, setAllEscrows] = useState([]);
    const [tokenInfo, setTokenInfo] = useState({
        address: '',
        name: 'Payment Token',
        symbol: 'TOKEN',
        decimals: 6,
        allowance: 0n,
        balance: 0n,
    });
    const [adminAddress, setAdminAddress] = useState('');
    const [jobForm, setJobForm] = useState(emptyForm);

    const contractAddress = TASK_ESCROW_ADDRESS?.replace(/^['"]|['"]$/g, '');
    const contractConfigured = Boolean(
        contractAddress && ethers.isAddress(contractAddress),
    );
    const normalizedWallet = walletAddress?.toLowerCase();
    const normalizedAdmin = adminAddress?.toLowerCase();
    const isAdmin = Boolean(
        normalizedWallet &&
        normalizedAdmin &&
        normalizedWallet === normalizedAdmin,
    );
    const pinataConfigured = Boolean(PINATA_JWT);

    const requestedAmount = useMemo(() => {
        try {
            if (!jobForm.amount) return 0n;
            return ethers.parseUnits(jobForm.amount || '0', tokenInfo.decimals);
        } catch (error) {
            return 0n;
        }
    }, [jobForm.amount, tokenInfo.decimals]);

    const hasEnoughAllowance =
        requestedAmount > 0n && tokenInfo.allowance >= requestedAmount;
    const hasEnoughBalance =
        requestedAmount > 0n && tokenInfo.balance >= requestedAmount;

    const updateForm = (event) => {
        const { name, value } = event.target;
        setJobForm((current) => ({ ...current, [name]: value }));
    };

    const getReadableError = (error) =>
        error?.shortMessage ||
        error?.details ||
        error?.message ||
        'Transaction failed';

    const safeReadContractData = async (address, abi, functionName, args = []) => {
        try {
            return await readContractData(address, abi, functionName, args);
        } catch (error) {
            console.log(`Failed to read ${functionName}`, error);
            return null;
        }
    };

    const normalizeEscrowRead = (readResult, fallbackEscrowId) => {
        if (!readResult) return null;

        if (readResult.rawEscrow && readResult.escrowId !== undefined) {
            return readResult;
        }

        const escrowId = Number(
            readResult.escrowId ?? readResult[0] ?? fallbackEscrowId,
        );
        const rawEscrow = readResult.escrow ?? readResult[1] ?? readResult;

        if (!rawEscrow) return null;
        return { rawEscrow, escrowId };
    };

    const hydrateEscrows = async (rawEscrows, decimals) => {
        const hydratedResults = await Promise.allSettled(
            rawEscrows.map(async ({ rawEscrow, escrowId }) => {
                let metadata = null;
                try {
                    metadata = await fetchTaskMetadataFromIpfs(
                        rawEscrow.metadataURI,
                        rawEscrow.metadataHash,
                    );
                } catch (error) {
                    metadata = null;
                }

                const formattedAmount = Number(
                    ethers.formatUnits(rawEscrow.amount || 0n, decimals),
                );

                return {
                    escrowId,
                    company: rawEscrow.company,
                    employee: rawEscrow.employee,
                    amount: rawEscrow.amount,
                    amountFormatted: formattedAmount,
                    amountLabel: formatNumber(formattedAmount),
                    metadataURI: rawEscrow.metadataURI,
                    metadataHash: rawEscrow.metadataHash,
                    createdAt: Number(rawEscrow.createdAt || 0),
                    dueDate: Number(rawEscrow.dueDate || 0),
                    released: rawEscrow.released,
                    disputed: rawEscrow.disputed,
                    refundRequested: rawEscrow.refundRequested,
                    status: resolveEscrowStatus(rawEscrow),
                    metadata,
                    taskTitle: metadata?.title || `Task #${escrowId}`,
                    taskSummary:
                        metadata?.description ||
                        'IPFS task details unavailable',
                    companyName: metadata?.companyName || '',
                    category: metadata?.category || '',
                    skills: Array.isArray(metadata?.skills)
                        ? metadata.skills
                        : [],
                    acceptanceCriteria: Array.isArray(
                        metadata?.acceptanceCriteria,
                    )
                        ? metadata.acceptanceCriteria
                        : [],
                };
            }),
        );

        return hydratedResults
            .filter((result) => result.status === 'fulfilled')
            .map((result) => result.value)
            .sort((a, b) => b.escrowId - a.escrowId);
    };

    const refreshEscrows = async () => {
        if (
            !contractConfigured ||
            !isConnected ||
            chainId !== targetChainId ||
            !walletAddress
        ) {
            return;
        }

        try {
            setLoading(true);

            const [countValue, tokenAddress, admin] = await Promise.all([
                readContractData(
                    contractAddress,
                    TaskEscrowABI,
                    'escrowCount',
                    [],
                ),
                readContractData(
                    contractAddress,
                    TaskEscrowABI,
                    'paymentToken',
                    [],
                ),
                safeReadContractData(contractAddress, TaskEscrowABI, 'admin', []),
            ]);

            const normalizedTokenAddress =
                typeof tokenAddress === 'string' ? tokenAddress.trim() : '';
            const hasValidTokenAddress = ethers.isAddress(normalizedTokenAddress);

            const [name, symbol, decimalsValue, allowance, balance] =
                hasValidTokenAddress
                    ? await Promise.all([
                          safeReadContractData(
                              normalizedTokenAddress,
                              ERC20ABI,
                              'name',
                              [],
                          ),
                          safeReadContractData(
                              normalizedTokenAddress,
                              ERC20ABI,
                              'symbol',
                              [],
                          ),
                          safeReadContractData(
                              normalizedTokenAddress,
                              ERC20ABI,
                              'decimals',
                              [],
                          ),
                          safeReadContractData(
                              normalizedTokenAddress,
                              ERC20ABI,
                              'allowance',
                              [walletAddress, contractAddress],
                          ),
                          safeReadContractData(
                              normalizedTokenAddress,
                              ERC20ABI,
                              'balanceOf',
                              [walletAddress],
                          ),
                      ])
                    : [null, null, null, null, null];

            const decimals = Number(decimalsValue ?? tokenInfo.decimals ?? 6);
            const totalEscrows = Number(countValue);
            const escrowReads =
                totalEscrows > 0
                    ? await Promise.allSettled(
                          Array.from({ length: totalEscrows }, (_, index) =>
                              readContractData(
                                  contractAddress,
                                  TaskEscrowABI,
                                  'escrows',
                                  [index],
                              ),
                          ),
                      )
                    : [];

            const validEscrows = escrowReads
                .map((result, index) =>
                    result.status === 'fulfilled'
                        ? normalizeEscrowRead(result.value, index)
                        : null,
                )
                .filter(Boolean);

            const hydratedAllEscrows = await hydrateEscrows(validEscrows, decimals);

            const participantCountValue = normalizedWallet
                ? await safeReadContractData(
                      contractAddress,
                      TaskEscrowABI,
                      'getEscrowCountByParticipant',
                      [walletAddress],
                  )
                : null;

            const participantReads =
                participantCountValue !== null
                    ? await Promise.allSettled(
                          Array.from(
                              { length: Number(participantCountValue) },
                              (_, index) =>
                                  readContractData(
                                      contractAddress,
                                      TaskEscrowABI,
                                      'getEscrowByParticipant',
                                      [walletAddress, index],
                                  ),
                          ),
                      )
                    : [];

            const participantEscrows = participantReads.length
                ? participantReads
                      .map((result, index) =>
                          result.status === 'fulfilled'
                              ? normalizeEscrowRead(result.value, index)
                              : null,
                      )
                      .filter(Boolean)
                : validEscrows.filter(
                      (item) =>
                          item.rawEscrow.company?.toLowerCase() === normalizedWallet ||
                          item.rawEscrow.employee?.toLowerCase() === normalizedWallet,
                  );

            const hydratedParticipantEscrows = await hydrateEscrows(
                participantEscrows,
                decimals,
            );

            setEscrows(hydratedParticipantEscrows);
            setAllEscrows(hydratedAllEscrows);
            setAdminAddress(admin || '');
            setTokenInfo({
                address: hasValidTokenAddress ? normalizedTokenAddress : '',
                name: name || 'Payment Token',
                symbol: symbol || 'TOKEN',
                decimals,
                allowance: allowance ?? 0n,
                balance: balance ?? 0n,
            });
        } catch (error) {
            console.log('Unable to load company job escrow data', error);
            setEscrows([]);
            setAllEscrows([]);
            fireErrorToast(
                getReadableError(error) || 'Unable to load company job escrow data.',
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        refreshEscrows();
    }, [contractAddress, isConnected, walletAddress, chainId]);

    const myEscrows = useMemo(() => {
        if (!normalizedWallet) return [];
        return escrows.filter(
            (item) =>
                item.company?.toLowerCase() === normalizedWallet ||
                item.employee?.toLowerCase() === normalizedWallet,
        );
    }, [escrows, normalizedWallet]);

    const companyEscrows = useMemo(() => {
        if (!normalizedWallet) return [];
        return escrows.filter(
            (item) => item.company?.toLowerCase() === normalizedWallet,
        );
    }, [escrows, normalizedWallet]);

    const employeeEscrows = useMemo(() => {
        if (!normalizedWallet) return [];
        return escrows.filter(
            (item) => item.employee?.toLowerCase() === normalizedWallet,
        );
    }, [escrows, normalizedWallet]);

    const disputedEscrows = useMemo(
        () => escrows.filter((item) => item.disputed && !item.released),
        [escrows],
    );

    const stats = useMemo(() => {
        const totalLocked = companyEscrows
            .filter((item) => !item.released)
            .reduce((sum, item) => sum + item.amountFormatted, 0);
        const totalEarned = employeeEscrows
            .filter((item) => item.released)
            .reduce((sum, item) => sum + item.amountFormatted, 0);
        const awaitingRelease = employeeEscrows.filter(
            (item) => item.status === 'Awaiting release',
        ).length;
        const openDisputes = myEscrows.filter(
            (item) => item.disputed && !item.released,
        ).length;
        return { totalLocked, totalEarned, awaitingRelease, openDisputes };
    }, [companyEscrows, employeeEscrows, myEscrows]);

    const runTransaction = async ({
        key,
        address,
        abi,
        functionName,
        args,
        successMessage,
    }) => {
        try {
            setActiveAction(key);
            const hash = await writeContractAsync({
                address,
                abi,
                functionName,
                args,
                chainId: targetChainId,
            });
            await publicClient.waitForTransactionReceipt({ hash });
            fireSuccessToast(successMessage);
            await refreshEscrows();
        } catch (error) {
            console.log(error);
            fireErrorToast(getReadableError(error));
        } finally {
            setActiveAction('');
        }
    };

    const handleApprove = async () => {
        if (!contractConfigured) {
            fireInfoToast(
                'Add REACT_APP_TASK_ESCROW_ADDRESS before approving token access.',
            );
            return;
        }
        if (requestedAmount <= 0n) {
            fireInfoToast('Enter a valid task payment amount first.');
            return;
        }

        await runTransaction({
            key: 'approve',
            address: tokenInfo.address,
            abi: ERC20ABI,
            functionName: 'approve',
            args: [contractAddress, requestedAmount],
            successMessage: `${tokenInfo.symbol} allowance updated for task escrow.`,
        });
    };

    const handleCreateEscrow = async (event) => {
        event.preventDefault();

        const employeeAddress = jobForm.employeeAddress.trim();

        if (!contractConfigured) {
            fireInfoToast(
                'Deploy the new task escrow contract and set REACT_APP_TASK_ESCROW_ADDRESS first.',
            );
            return;
        }
        if (!pinataConfigured) {
            fireInfoToast(
                'Add REACT_APP_PINATA_JWT before creating IPFS-backed tasks.',
            );
            return;
        }
        if (!ethers.isAddress(employeeAddress)) {
            fireInfoToast('Enter a valid employee wallet address.');
            return;
        }
        if (employeeAddress.toLowerCase() === normalizedWallet) {
            fireInfoToast('Company and employee wallet must be different.');
            return;
        }
        if (requestedAmount <= 0n) {
            fireInfoToast('Enter a valid token amount.');
            return;
        }
        if (!hasEnoughBalance) {
            fireInfoToast(
                `Your wallet balance is lower than the requested ${tokenInfo.symbol} amount.`,
            );
            return;
        }
        if (!hasEnoughAllowance) {
            fireInfoToast(
                'Approve the token amount before creating the escrow.',
            );
            return;
        }

        try {
            setSubmitting(true);
            const dueDateTimestamp = jobForm.dueDate
                ? Math.floor(new Date(jobForm.dueDate).getTime() / 1000)
                : 0;
            const taskPayload = {
                title: jobForm.taskTitle.trim(),
                description: jobForm.taskSummary.trim(),
                companyName: jobForm.companyName.trim(),
                category: jobForm.category.trim(),
                skills: jobForm.skills
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean),
                acceptanceCriteria: jobForm.acceptanceCriteria
                    .split('\n')
                    .map((item) => item.trim())
                    .filter(Boolean),
                createdBy: walletAddress,
                employee: employeeAddress,
                amount: requestedAmount.toString(),
                tokenSymbol: tokenInfo.symbol,
                tokenAddress: tokenInfo.address,
                chainId,
                dueDate: dueDateTimestamp,
                createdAt: Math.floor(Date.now() / 1000),
            };
            const metadataText = serializeTaskMetadata(taskPayload);
            const metadataHash = createTaskMetadataHash(metadataText);
            const simulationMetadataUri = 'ipfs://pending-upload';

            if (metadataHash === ethers.ZeroHash) {
                fireErrorToast('Task metadata hash is invalid.');
                return;
            }

            if (ethers.isAddress(tokenInfo.address)) {
                const [latestAllowance, latestBalance] = await Promise.all([
                    safeReadContractData(tokenInfo.address, ERC20ABI, 'allowance', [
                        walletAddress,
                        contractAddress,
                    ]),
                    safeReadContractData(tokenInfo.address, ERC20ABI, 'balanceOf', [
                        walletAddress,
                    ]),
                ]);

                if (latestBalance !== null && latestBalance < requestedAmount) {
                    fireErrorToast(
                        `Transaction would fail: wallet balance is lower than the requested ${tokenInfo.symbol} amount.`,
                    );
                    return;
                }

                if (latestAllowance !== null && latestAllowance < requestedAmount) {
                    fireErrorToast(
                        `Transaction would fail: approved allowance for the escrow contract is lower than ${jobForm.amount || 'the task amount'} ${tokenInfo.symbol}.`,
                    );
                    return;
                }
            }

            await publicClient.simulateContract({
                account: walletAddress,
                address: contractAddress,
                abi: TaskEscrowABI,
                functionName: 'createEscrow',
                args: [
                    employeeAddress,
                    requestedAmount,
                    simulationMetadataUri,
                    metadataHash,
                    dueDateTimestamp,
                ],
                chainId: targetChainId,
            });

            const uploadResult = await uploadTaskMetadataToPinata(taskPayload);
            const metadataURI = uploadResult.metadataURI;

            if (uploadResult.metadataHash !== metadataHash) {
                fireErrorToast('Pinned metadata hash does not match the local task payload.');
                return;
            }

            const hash = await writeContractAsync({
                address: contractAddress,
                abi: TaskEscrowABI,
                functionName: 'createEscrow',
                args: [
                    employeeAddress,
                    requestedAmount,
                    metadataURI,
                    metadataHash,
                    dueDateTimestamp,
                ],
                chainId: targetChainId,
            });

            await publicClient.waitForTransactionReceipt({ hash });
            setJobForm(emptyForm);
            fireSuccessToast(
                'Task escrow created and task metadata stored on IPFS.',
            );
            await refreshEscrows();
        } catch (error) {
            console.log('Create escrow failed', {
                error,
                walletAddress,
                contractAddress,
                employeeAddress,
                requestedAmount: requestedAmount.toString(),
            });
            fireErrorToast(getReadableError(error));
        } finally {
            setSubmitting(false);
        }
    };

    const actionButton = (label, onClick, key, className) => (
        <button
            onClick={onClick}
            disabled={activeAction === key}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all disabled:opacity-60 ${className}`}
        >
            {activeAction === key ? 'Processing...' : label}
        </button>
    );

    const renderEscrowCard = (item) => {
        const companyOwns = item.company?.toLowerCase() === normalizedWallet;
        const employeeOwns = item.employee?.toLowerCase() === normalizedWallet;
        const actionKeyBase = `escrow-${item.escrowId}`;
        const companyLabel = item.companyName || shortenWalletAddress(item.company);
        const employeeLabel = shortenWalletAddress(item.employee);

        return (
            <div
                key={item.escrowId}
                className="rounded-3xl border border-slate-800 bg-slate-900/50 p-5 shadow-xl shadow-slate-950/20"
            >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-300">
                                Escrow #{item.escrowId}
                            </span>
                            <span
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${item.status === 'Released' ? 'bg-emerald-500/10 text-emerald-300' : item.status === 'Disputed' ? 'bg-amber-500/10 text-amber-300' : item.status === 'Refund Requested' ? 'bg-orange-500/10 text-orange-300' : 'bg-slate-800 text-slate-300'}`}
                            >
                                {item.status}
                            </span>
                            <span
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${item.metadata?._metadataHashValid === false ? 'bg-red-500/10 text-red-300' : 'bg-cyan-500/10 text-cyan-300'}`}
                            >
                                {item.metadata?._metadataHashValid === false
                                    ? 'Hash mismatch'
                                    : 'Metadata verified'}
                            </span>
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">
                                {item.taskTitle}
                            </h3>
                            <p className="mt-1 text-sm text-slate-400">
                                {item.taskSummary}
                            </p>
                        </div>
                        <div className="grid gap-3 text-sm text-slate-300 md:grid-cols-2 xl:grid-cols-3">
                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-3">
                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    Company
                                </p>
                                <p className="mt-2 font-medium text-white">
                                    {companyLabel}
                                </p>
                                <button
                                    className="mt-2 text-xs text-blue-300 hover:text-blue-200"
                                    onClick={() =>
                                        item.company && copyToClipboard(item.company)
                                    }
                                    disabled={!item.company}
                                >
                                    Copy wallet
                                </button>
                            </div>
                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-3">
                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    Employee
                                </p>
                                <p className="mt-2 font-medium text-white">
                                    {employeeLabel}
                                </p>
                                <button
                                    className="mt-2 text-xs text-blue-300 hover:text-blue-200"
                                    onClick={() =>
                                        item.employee && copyToClipboard(item.employee)
                                    }
                                    disabled={!item.employee}
                                >
                                    Copy wallet
                                </button>
                            </div>
                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-3">
                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    Due date
                                </p>
                                <p className="mt-2 font-medium text-white">
                                    {formatTimestamp(item.dueDate)}
                                </p>
                                <p className="mt-2 text-xs text-slate-500">
                                    Created {formatTimestamp(item.createdAt)}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                            {item.category && (
                                <span className="rounded-full border border-slate-700 px-3 py-1">
                                    {item.category}
                                </span>
                            )}
                            {item.skills.map((skill) => (
                                <span
                                    key={skill}
                                    className="rounded-full border border-slate-700 px-3 py-1"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                        {!!item.acceptanceCriteria.length && (
                            <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-4">
                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                    Acceptance criteria
                                </p>
                                <div className="mt-3 space-y-2">
                                    {item.acceptanceCriteria.map(
                                        (criterion) => (
                                            <p
                                                key={criterion}
                                                className="text-sm text-slate-300"
                                            >
                                                - {criterion}
                                            </p>
                                        ),
                                    )}
                                </div>
                            </div>
                        )}
                        {item.metadataURI && (
                            <a
                                href={ipfsUriToHttp(item.metadataURI)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex text-sm text-blue-300 hover:text-blue-200"
                            >
                                View task metadata on IPFS
                            </a>
                        )}
                    </div>

                    <div className="min-w-[220px] rounded-3xl border border-slate-800 bg-slate-950/60 p-4">
                        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                            Escrow amount
                        </p>
                        <div className="mt-3 text-3xl font-bold text-white">
                            {item.amountLabel}{' '}
                            <span className="text-base text-cyan-300">
                                {tokenInfo.symbol}
                            </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                            {companyOwns &&
                                !item.released &&
                                !item.disputed &&
                                !item.refundRequested &&
                                actionButton(
                                    'Release Payment',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-release`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'releasePayment',
                                            args: [item.escrowId],
                                            successMessage: `Escrow #${item.escrowId} released to employee.`,
                                        }),
                                    `${actionKeyBase}-release`,
                                    'bg-emerald-600 text-white hover:bg-emerald-500',
                                )}
                            {companyOwns &&
                                !item.released &&
                                !item.disputed &&
                                !item.refundRequested &&
                                actionButton(
                                    'Request Refund',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-refund-request`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'requestRefund',
                                            args: [item.escrowId],
                                            successMessage: `Refund requested for escrow #${item.escrowId}.`,
                                        }),
                                    `${actionKeyBase}-refund-request`,
                                    'bg-orange-600 text-white hover:bg-orange-500',
                                )}
                            {employeeOwns &&
                                item.refundRequested &&
                                !item.released &&
                                actionButton(
                                    'Approve Refund',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-refund-approve`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'approveRefund',
                                            args: [item.escrowId],
                                            successMessage: `Refund approved for escrow #${item.escrowId}.`,
                                        }),
                                    `${actionKeyBase}-refund-approve`,
                                    'bg-orange-600 text-white hover:bg-orange-500',
                                )}
                            {(companyOwns || employeeOwns) &&
                                !item.released &&
                                !item.disputed &&
                                actionButton(
                                    'Raise Dispute',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-dispute`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'raiseDispute',
                                            args: [item.escrowId],
                                            successMessage: `Dispute raised for escrow #${item.escrowId}.`,
                                        }),
                                    `${actionKeyBase}-dispute`,
                                    'bg-amber-600 text-white hover:bg-amber-500',
                                )}
                            {isAdmin &&
                                item.disputed &&
                                !item.released &&
                                actionButton(
                                    'Resolve To Employee',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-resolve-employee`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'resolveDispute',
                                            args: [item.escrowId, true],
                                            successMessage: `Dispute resolved in employee favor for escrow #${item.escrowId}.`,
                                        }),
                                    `${actionKeyBase}-resolve-employee`,
                                    'bg-blue-600 text-white hover:bg-blue-500',
                                )}
                            {isAdmin &&
                                item.disputed &&
                                !item.released &&
                                actionButton(
                                    'Resolve To Company',
                                    () =>
                                        runTransaction({
                                            key: `${actionKeyBase}-resolve-company`,
                                            address: contractAddress,
                                            abi: TaskEscrowABI,
                                            functionName: 'resolveDispute',
                                            args: [item.escrowId, false],
                                            successMessage: `Dispute resolved in company favor for escrow #${item.escrowId}.`,
                                        }),
                                    `${actionKeyBase}-resolve-company`,
                                    'bg-slate-700 text-white hover:bg-slate-600',
                                )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderEscrowSection = (title, description, items, emptyMessage) => (
        <section className="space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-xl font-bold text-white">{title}</h2>
                    <p className="text-sm text-slate-400">{description}</p>
                </div>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    {items.length} record{items.length === 1 ? '' : 's'}
                </p>
            </div>
            {items.length ? (
                <div className="space-y-4">{items.map(renderEscrowCard)}</div>
            ) : (
                <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
                    {emptyMessage}
                </div>
            )}
        </section>
    );

    return (
        <div className="crypto-page relative min-h-[calc(100vh-80px)] overflow-hidden bg-[#020617]">
            <div className="crypto-gradient-bg opacity-20" />
            <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                {!isConnected ? (
                    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
                        <p className="text-sm uppercase tracking-[0.25em] text-blue-400">
                            Company / Job
                        </p>
                        <h1 className="text-center text-4xl font-extrabold text-white">
                            Connect your wallet to manage task escrow payments.
                        </h1>
                        <ConnectWalletButton />
                    </div>
                ) : chainId !== targetChainId ? (
                    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
                        <p className="text-sm text-slate-400">
                            Switch to the configured network to use the company
                            job escrow screen.
                        </p>
                        <SwitchNetworkButton />
                    </div>
                ) : (
                    <div className="space-y-10">
                        <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
                            <div className="rounded-[28px] border border-slate-800 bg-slate-900/45 p-6 shadow-2xl shadow-slate-950/20">
                                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
                                    Task Escrow
                                </div>
                                <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white md:text-5xl">
                                    Company jobs with on-chain escrow and IPFS
                                    metadata
                                </h1>
                                <p className="mt-4 max-w-3xl text-base leading-7 text-slate-400">
                                    Task details are uploaded to Pinata IPFS,
                                    and the contract stores only the escrow
                                    payment plus{' '}
                                    <span className="font-semibold text-slate-200">
                                        metadataURI
                                    </span>{' '}
                                    and{' '}
                                    <span className="font-semibold text-slate-200">
                                        metadataHash
                                    </span>
                                    .
                                </p>
                                <div className="mt-6 grid gap-4 md:grid-cols-3">
                                    {TARGET_ESCROW_FLOWS.map((item) => (
                                        <div
                                            key={item.title}
                                            className="rounded-3xl border border-slate-800 bg-slate-950/60 p-4"
                                        >
                                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-300">
                                                <i className={item.icon}></i>
                                            </div>
                                            <h3 className="mt-4 text-sm font-bold uppercase tracking-[0.18em] text-white">
                                                {item.title}
                                            </h3>
                                            <p className="mt-2 text-sm leading-6 text-slate-400">
                                                {item.description}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                                {[
                                    {
                                        label: 'Locked by Company',
                                        value: `${formatNumber(stats.totalLocked)} ${tokenInfo.symbol}`,
                                        accent: 'text-cyan-300',
                                    },
                                    {
                                        label: 'Released to You',
                                        value: `${formatNumber(stats.totalEarned)} ${tokenInfo.symbol}`,
                                        accent: 'text-emerald-300',
                                    },
                                    {
                                        label: 'Awaiting Release',
                                        value: stats.awaitingRelease,
                                        accent: 'text-blue-300',
                                    },
                                    {
                                        label: 'Open Disputes',
                                        value: stats.openDisputes,
                                        accent: 'text-amber-300',
                                    },
                                ].map((item) => (
                                    <div
                                        key={item.label}
                                        className="rounded-[28px] border border-slate-800 bg-slate-900/45 p-5"
                                    >
                                        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                            {item.label}
                                        </p>
                                        <p
                                            className={`mt-3 text-2xl font-bold ${item.accent}`}
                                        >
                                            {item.value}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {!contractConfigured && (
                            <section className="rounded-[28px] border border-amber-500/30 bg-amber-500/10 p-6">
                                <h2 className="text-xl font-bold text-white">
                                    New escrow contract address needed
                                </h2>
                                <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
                                    Deploy the updated contract with metadata
                                    fields, set{' '}
                                    <span className="font-semibold text-amber-200">
                                        REACT_APP_TASK_ESCROW_ADDRESS
                                    </span>
                                    , then restart the app.
                                </p>
                            </section>
                        )}
                        {!pinataConfigured && (
                            <section className="rounded-[28px] border border-amber-500/30 bg-amber-500/10 p-6">
                                <h2 className="text-xl font-bold text-white">
                                    Pinata JWT needed for task creation
                                </h2>
                                <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
                                    Add{' '}
                                    <span className="font-semibold text-amber-200">
                                        REACT_APP_PINATA_JWT
                                    </span>{' '}
                                    and optionally{' '}
                                    <span className="font-semibold text-amber-200">
                                        REACT_APP_IPFS_GATEWAY
                                    </span>{' '}
                                    in{' '}
                                    <span className="font-semibold text-amber-200">
                                        .env
                                    </span>{' '}
                                    to upload task metadata during escrow
                                    creation.
                                </p>
                            </section>
                        )}

                        {contractConfigured && (
                            <>
                                <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                                    <form
                                        onSubmit={handleCreateEscrow}
                                        className="rounded-[28px] border border-slate-800 bg-slate-900/45 p-6"
                                    >
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                                            <div>
                                                <h2 className="text-2xl font-bold text-white">
                                                    Create Company Job
                                                </h2>
                                                <p className="text-sm text-slate-400">
                                                    Upload task metadata to
                                                    IPFS, then lock funds in the
                                                    escrow contract.
                                                </p>
                                            </div>
                                            <div className="text-right text-xs text-slate-500">
                                                {loading
                                                    ? 'Refreshing data...'
                                                    : `${tokenInfo.name} on ${shortenWalletAddress(tokenInfo.address)}`}
                                            </div>
                                        </div>
                                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Company label
                                                </span>
                                                <input
                                                    type="text"
                                                    name="companyName"
                                                    value={jobForm.companyName}
                                                    onChange={updateForm}
                                                    placeholder="CronPay Labs"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Task title
                                                </span>
                                                <input
                                                    type="text"
                                                    name="taskTitle"
                                                    value={jobForm.taskTitle}
                                                    onChange={updateForm}
                                                    placeholder="Homepage redesign"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                    required
                                                />
                                            </label>
                                            <label className="block md:col-span-2">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Task summary
                                                </span>
                                                <textarea
                                                    name="taskSummary"
                                                    value={jobForm.taskSummary}
                                                    onChange={updateForm}
                                                    rows={4}
                                                    placeholder="Describe expected deliverables, review notes, or acceptance criteria."
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Employee wallet
                                                </span>
                                                <input
                                                    type="text"
                                                    name="employeeAddress"
                                                    value={
                                                        jobForm.employeeAddress
                                                    }
                                                    onChange={updateForm}
                                                    placeholder="0x..."
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                    required
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Escrow amount (
                                                    {tokenInfo.symbol})
                                                </span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    name="amount"
                                                    value={jobForm.amount}
                                                    onChange={updateForm}
                                                    placeholder="150"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                    required
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Due date
                                                </span>
                                                <input
                                                    type="date"
                                                    name="dueDate"
                                                    value={jobForm.dueDate}
                                                    onChange={updateForm}
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Category
                                                </span>
                                                <input
                                                    type="text"
                                                    name="category"
                                                    value={jobForm.category}
                                                    onChange={updateForm}
                                                    placeholder="Frontend"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                            <label className="block md:col-span-2">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Skills (comma separated)
                                                </span>
                                                <input
                                                    type="text"
                                                    name="skills"
                                                    value={jobForm.skills}
                                                    onChange={updateForm}
                                                    placeholder="React, Tailwind, Wallet Integration"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                            <label className="block md:col-span-2">
                                                <span className="mb-2 block text-sm font-medium text-slate-300">
                                                    Acceptance criteria (one per
                                                    line)
                                                </span>
                                                <textarea
                                                    name="acceptanceCriteria"
                                                    value={
                                                        jobForm.acceptanceCriteria
                                                    }
                                                    onChange={updateForm}
                                                    rows={4}
                                                    placeholder="Responsive on mobile&#10;Wallet connection works&#10;Preview link shared"
                                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-black outline-none transition focus:border-blue-500"
                                                />
                                            </label>
                                        </div>
                                        <div className="mt-6 grid gap-4 md:grid-cols-3">
                                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
                                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                                    Wallet balance
                                                </p>
                                                <p className="mt-2 text-lg font-bold text-white">
                                                    {formatNumber(
                                                        Number(
                                                            ethers.formatUnits(
                                                                tokenInfo.balance ||
                                                                    0n,
                                                                tokenInfo.decimals,
                                                            ),
                                                        ),
                                                    )}{' '}
                                                    {tokenInfo.symbol}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
                                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                                    Approved allowance
                                                </p>
                                                <p className="mt-2 text-lg font-bold text-white">
                                                    {formatNumber(
                                                        Number(
                                                            ethers.formatUnits(
                                                                tokenInfo.allowance ||
                                                                    0n,
                                                                tokenInfo.decimals,
                                                            ),
                                                        ),
                                                    )}{' '}
                                                    {tokenInfo.symbol}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
                                                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                                                    IPFS gateway
                                                </p>
                                                <p className="mt-2 text-sm font-bold text-white break-all">
                                                    {IPFS_GATEWAY ||
                                                        'https://gateway.pinata.cloud/ipfs'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="mt-6 flex flex-wrap gap-3">
                                            <button
                                                type="button"
                                                onClick={handleApprove}
                                                disabled={
                                                    activeAction ===
                                                        'approve' ||
                                                    requestedAmount <= 0n
                                                }
                                                className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
                                            >
                                                {activeAction === 'approve'
                                                    ? 'Approving...'
                                                    : `Approve ${tokenInfo.symbol}`}
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={
                                                    submitting ||
                                                    activeAction === 'create'
                                                }
                                                className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                                            >
                                                {submitting ||
                                                activeAction === 'create'
                                                    ? 'Uploading + Creating...'
                                                    : 'Create Task Escrow'}
                                            </button>
                                            {!hasEnoughAllowance &&
                                                requestedAmount > 0n && (
                                                    <p className="self-center text-sm text-amber-300">
                                                        Approve at least the
                                                        task amount before
                                                        creating the escrow.
                                                    </p>
                                                )}
                                        </div>
                                    </form>
                                    <div className="rounded-[28px] border border-slate-800 bg-slate-900/45 p-6">
                                        <h2 className="text-2xl font-bold text-white">
                                            Flow With IPFS
                                        </h2>
                                        <div className="mt-6 space-y-4">
                                            {[
                                                'Frontend uploads task JSON to Pinata and gets an IPFS CID.',
                                                'Frontend hashes the exact JSON text and sends metadataURI plus metadataHash to the contract.',
                                                'Company creates escrow and the payment token moves into the contract.',
                                                'On page load the app reads escrows, fetches metadataURI, and verifies the hash.',
                                                'Company releases funds, requests refund, or both parties can raise a dispute.',
                                                'Admin resolves disputed escrows on-chain while task content stays on IPFS.',
                                            ].map((item, index) => (
                                                <div
                                                    key={item}
                                                    className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-950/40 p-4"
                                                >
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-sm font-bold text-blue-300">
                                                        {index + 1}
                                                    </div>
                                                    <p className="text-sm leading-7 text-slate-300">
                                                        {item}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </section>
                                {renderEscrowSection(
                                    'My Task Escrows',
                                    'Jobs where your connected wallet is either the company or the employee.',
                                    myEscrows,
                                    'No task escrows found for this wallet yet.',
                                )}
                                {renderEscrowSection(
                                    'All Escrows',
                                    'Every escrow currently retrievable from the task escrow contract, without wallet-based filtering.',
                                    allEscrows,
                                    'No task escrows were returned from the contract yet.',
                                )}
                                {isAdmin &&
                                    renderEscrowSection(
                                        'Admin Dispute Queue',
                                        'Disputed task escrows waiting for contract admin resolution.',
                                        disputedEscrows,
                                        'There are no disputed task escrows to resolve right now.',
                                    )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CompanyJob;
