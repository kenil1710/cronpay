import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const navigate = useNavigate();
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    const handleLaunch = () => {
        localStorage.setItem("userData", JSON.stringify({ landing: true }));
        navigate('/home');
    };

    useEffect(() => {
        const handleMouse = (e) => {
            setMousePos({ x: e.clientX, y: e.clientY });
        };
        window.addEventListener('mousemove', handleMouse);
        return () => window.removeEventListener('mousemove', handleMouse);
    }, []);

    const features = [
        {
            icon: 'fa-solid fa-bolt',
            title: 'Direct Payments',
            description: 'Send and receive crypto payments directly on-chain with zero intermediaries.',
            gradient: 'from-blue-500 to-cyan-400',
        },
        {
            icon: 'fa-solid fa-wallet',
            title: 'Claim & Track',
            description: 'Claim pending payments and track every transaction from one unified dashboard.',
            gradient: 'from-violet-500 to-blue-400',
        },
        {
            icon: 'fa-solid fa-shield-halved',
            title: 'Dispute Resolution',
            description: 'Built-in dispute mechanism with transparent arbitration secured on-chain.',
            gradient: 'from-cyan-500 to-emerald-400',
        },
    ];

    const steps = [
        { num: '01', title: 'Connect Wallet', desc: 'Link your wallet in one click using WalletConnect, MetaMask, or any supported provider.' },
        { num: '02', title: 'Send or Request', desc: 'Create direct or milestone-tracked payments with any ERC-20 token.' },
        { num: '03', title: 'Settle On-Chain', desc: 'Funds are held by the smart contract and released upon confirmation or milestone completion.' },
    ];

    const stats = [
        { label: 'Protocol', value: 'Decentralized', icon: 'fa-solid fa-diagram-project' },
        { label: 'Settlement', value: 'Instant', icon: 'fa-solid fa-bolt' },
        { label: 'Security', value: 'On-Chain', icon: 'fa-solid fa-lock' },
        { label: 'Disputes', value: 'Trustless', icon: 'fa-solid fa-scale-balanced' },
    ];

    return (
        <div className="min-h-screen bg-[#050816] text-slate-100 overflow-hidden">

            {/* ===== ANIMATED BACKGROUND ===== */}
            <div className="fixed inset-0 pointer-events-none z-0">
                {/* Grid pattern */}
                <div className="landing-grid absolute inset-0 opacity-[0.03]"></div>
                {/* Floating orbs */}
                <div className="landing-orb landing-orb-1"></div>
                <div className="landing-orb landing-orb-2"></div>
                <div className="landing-orb landing-orb-3"></div>
                {/* Mouse-follow spotlight */}
                <div
                    className="absolute w-[600px] h-[600px] rounded-full opacity-[0.07] pointer-events-none transition-all duration-700 ease-out"
                    style={{
                        background: 'radial-gradient(circle, rgba(59,130,246,0.5), transparent 70%)',
                        left: mousePos.x - 300,
                        top: mousePos.y - 300,
                    }}
                />
            </div>

            <div className="relative z-10">

                {/* ===== HERO SECTION ===== */}
                <div className="relative">
                    {/* Hero glow behind heading */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none"></div>

                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 sm:pt-28 sm:pb-32">
                        <div className="text-center max-w-3xl mx-auto">
                            <div
                                className="landing-hero-item"
                                style={{ animationDelay: '0.1s' }}
                            >
                                <img
                                    src="/asset/images/navLogo5.png"
                                    alt="CronPay"
                                    className="landing-float mx-auto h-16 sm:h-20 w-auto mb-8 drop-shadow-[0_0_30px_rgba(59,130,246,0.3)]"
                                />
                            </div>

                            <div
                                className="landing-hero-item inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-full px-5 py-2 mb-6"
                                style={{ animationDelay: '0.2s' }}
                            >
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-400"></span>
                                </span>
                                <span className="text-[11px] font-semibold tracking-[0.2em] uppercase text-blue-300">CronPay Protocol &mdash; Live</span>
                            </div>

                            <h1
                                className="landing-hero-item text-4xl sm:text-5xl lg:text-7xl font-bold text-white mb-6 leading-[1.08] tracking-tight"
                                style={{ animationDelay: '0.35s' }}
                            >
                                On-chain payments,{' '}
                                <span className="landing-gradient-text">simplified</span>
                            </h1>

                            <p
                                className="landing-hero-item text-base sm:text-xl text-slate-400 mb-10 max-w-xl mx-auto leading-relaxed"
                                style={{ animationDelay: '0.5s' }}
                            >
                                Send, receive, and settle crypto payments with a secure, transparent flow &mdash; powered by CronPay smart contracts.
                            </p>

                            <div
                                className="landing-hero-item flex flex-col sm:flex-row items-center justify-center gap-4"
                                style={{ animationDelay: '0.65s' }}
                            >
                                <button
                                    type="button"
                                    onClick={handleLaunch}
                                    className="landing-cta-btn group relative inline-flex items-center justify-center gap-2.5 rounded-2xl bg-blue-600 text-white font-semibold px-10 py-4 text-base overflow-hidden"
                                >
                                    <span className="relative z-10 flex items-center gap-2.5">
                                        Launch App
                                        <i className="fa-solid fa-arrow-right text-sm transition-transform duration-300 group-hover:translate-x-1.5" />
                                    </span>
                                </button>
                                <a
                                    href="#how-it-works"
                                    className="inline-flex items-center gap-2 text-slate-400 hover:text-blue-300 text-sm font-medium transition-colors duration-200"
                                >
                                    How it works
                                    <i className="fa-solid fa-chevron-down text-xs landing-bounce" />
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===== STATS RIBBON ===== */}
                <div className="border-y border-slate-800/60 bg-[#020617]/60 backdrop-blur-sm">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-slate-800/60">
                            {stats.map((stat, i) => (
                                <div
                                    key={i}
                                    className="landing-hero-item py-6 sm:py-8 px-4 sm:px-6 text-center group"
                                    style={{ animationDelay: `${0.8 + i * 0.1}s` }}
                                >
                                    <i className={`${stat.icon} text-blue-500/60 text-sm mb-2 block group-hover:text-blue-400 transition-colors`}></i>
                                    <p className="text-lg sm:text-xl font-bold text-white mb-0.5">{stat.value}</p>
                                    <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ===== FEATURES ===== */}
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
                    <div className="text-center mb-14 sm:mb-16">
                        <p className="landing-hero-item text-[11px] font-semibold tracking-[0.25em] uppercase text-blue-400 mb-3" style={{ animationDelay: '0.15s' }}>Core Features</p>
                        <h2 className="landing-hero-item text-3xl sm:text-4xl font-bold text-white" style={{ animationDelay: '0.3s' }}>
                            Everything you need for<br className="hidden sm:block" /> crypto payments
                        </h2>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-6 sm:gap-8">
                        {features.map((item, index) => (
                            <div
                                key={index}
                                className="landing-feature-card group relative rounded-2xl border border-slate-800 bg-[#0a0f1e]/80 p-7 sm:p-8 text-center sm:text-left overflow-hidden"
                                style={{ animationDelay: `${0.15 * index + 0.2}s` }}
                            >
                                {/* Hover glow */}
                                <div className={`absolute -top-20 -right-20 w-40 h-40 bg-gradient-to-br ${item.gradient} rounded-full opacity-0 group-hover:opacity-10 blur-3xl transition-opacity duration-500`}></div>

                                <div className={`relative inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br ${item.gradient} bg-opacity-10 mb-5`}
                                    style={{ background: `linear-gradient(135deg, rgba(59,130,246,0.12), rgba(56,189,248,0.08))` }}
                                >
                                    <i className={`${item.icon} text-xl text-blue-400 group-hover:scale-110 transition-transform duration-300`} />
                                </div>
                                <h3 className="relative text-lg font-semibold text-slate-100 mb-2.5">{item.title}</h3>
                                <p className="relative text-slate-400 text-sm leading-relaxed">{item.description}</p>

                                {/* Bottom border glow on hover */}
                                <div className={`absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r ${item.gradient} opacity-0 group-hover:opacity-60 transition-opacity duration-500`}></div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ===== HOW IT WORKS ===== */}
                <div id="how-it-works" className="border-t border-slate-800/60">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
                        <div className="text-center mb-14 sm:mb-16">
                            <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-blue-400 mb-3">How It Works</p>
                            <h2 className="text-3xl sm:text-4xl font-bold text-white">Three steps to get started</h2>
                        </div>
                        <div className="grid sm:grid-cols-3 gap-8 sm:gap-6 relative">
                            {/* Connecting line (desktop only) */}
                            <div className="hidden sm:block absolute top-10 left-[16.5%] right-[16.5%] h-[1px] bg-gradient-to-r from-transparent via-slate-700 to-transparent"></div>

                            {steps.map((step, i) => (
                                <div key={i} className="landing-hero-item relative text-center" style={{ animationDelay: `${0.2 + i * 0.15}s` }}>
                                    <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-[#0a0f1e] border border-slate-800 mb-6 group hover:border-blue-500/40 transition-colors duration-300">
                                        <span className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-blue-400 to-cyan-300">{step.num}</span>
                                        <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-blue-500 landing-pulse-dot"></div>
                                    </div>
                                    <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
                                    <p className="text-sm text-slate-400 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ===== BOTTOM CTA ===== */}
                <div className="border-t border-slate-800/60">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
                        <div className="relative rounded-3xl border border-slate-800 bg-[#0a0f1e]/80 p-10 sm:p-16 text-center overflow-hidden">
                            {/* Background glow */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-blue-600/8 blur-[100px] rounded-full pointer-events-none"></div>

                            <p className="relative text-[11px] font-semibold tracking-[0.25em] uppercase text-blue-400 mb-4">Ready to begin?</p>
                            <h2 className="relative text-3xl sm:text-4xl font-bold text-white mb-4">Start using CronPay today</h2>
                            <p className="relative text-slate-400 text-base mb-8 max-w-md mx-auto">Connect your wallet and make your first on-chain payment in under a minute.</p>
                            <button
                                type="button"
                                onClick={handleLaunch}
                                className="relative landing-cta-btn group inline-flex items-center justify-center gap-2.5 rounded-2xl bg-blue-600 text-white font-semibold px-10 py-4 text-base overflow-hidden"
                            >
                                <span className="relative z-10 flex items-center gap-2.5">
                                    Get Started
                                    <i className="fa-solid fa-arrow-right text-sm transition-transform duration-300 group-hover:translate-x-1.5" />
                                </span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* ===== FOOTER ===== */}
                <div className="border-t border-slate-800/40">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <img src="/asset/images/navLogo5.png" alt="CronPay" className="h-7 w-auto opacity-60" />
                            </div>
                            <p className="text-slate-600 text-xs">&copy; {new Date().getFullYear()} CronPay. All rights reserved.</p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default Login;
