export const TARGET_ESCROW_FLOWS = [
    {
        title: 'Create Job',
        description: 'Company assigns a worker wallet and locks the task budget inside the escrow contract.',
        icon: 'fa-solid fa-briefcase'
    },
    {
        title: 'Complete Task',
        description: 'Employee finishes the agreed work while the payment stays protected on-chain.',
        icon: 'fa-solid fa-list-check'
    },
    {
        title: 'Release Or Resolve',
        description: 'Company releases payment, requests refund, or enters admin-backed dispute resolution.',
        icon: 'fa-solid fa-shield-halved'
    }
];

export const resolveEscrowStatus = (escrow) => {
    if (escrow.released) return 'Released';
    if (escrow.disputed) return 'Disputed';
    if (escrow.refundRequested) return 'Refund Requested';
    return 'Awaiting release';
};
