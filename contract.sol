// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

contract CronPayTaskEscrow {
    IERC20 public immutable paymentToken;
    address public immutable admin;
    uint256 public escrowCount;
    bool private _locked;

    struct Escrow {
        address company;
        address employee;
        uint256 amount;
        string metadataURI;
        bytes32 metadataHash;
        uint64 createdAt;
        uint64 dueDate;
        bool released;
        bool disputed;
        bool refundRequested;
    }

    mapping(uint256 => Escrow) public escrows;

    event EscrowCreated(
        uint256 indexed escrowId,
        address indexed company,
        address indexed employee,
        uint256 amount,
        string metadataURI,
        bytes32 metadataHash,
        uint64 dueDate
    );

    event PaymentReleased(uint256 indexed escrowId, address indexed employee, uint256 amount);
    event RefundRequested(uint256 indexed escrowId, address indexed company);
    event RefundApproved(uint256 indexed escrowId, address indexed company, uint256 amount);
    event DisputeRaised(uint256 indexed escrowId, address indexed raisedBy);
    event DisputeResolved(uint256 indexed escrowId, bool paidToEmployee, uint256 amount);

    modifier nonReentrant() {
        require(!_locked, "CronPay: reentrant call");
        _locked = true;
        _;
        _locked = false;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "CronPay: caller is not admin");
        _;
    }

    constructor(address _paymentToken) {
        require(_paymentToken != address(0), "CronPay: invalid token address");
        paymentToken = IERC20(_paymentToken);
        admin = msg.sender;
    }

    function createEscrow(
        address employee,
        uint256 amount,
        string calldata metadataURI,
        bytes32 metadataHash,
        uint64 dueDate
    ) external nonReentrant returns (uint256 escrowId) {
        require(employee != address(0), "CronPay: invalid employee address");
        require(employee != msg.sender, "CronPay: company cannot be employee");
        require(amount > 0, "CronPay: amount must be greater than zero");
        require(bytes(metadataURI).length > 0, "CronPay: metadata URI required");
        require(metadataHash != bytes32(0), "CronPay: metadata hash required");

        bool success = paymentToken.transferFrom(msg.sender, address(this), amount);
        require(success, "CronPay: token transfer failed");

        escrowId = escrowCount;
        escrows[escrowId] = Escrow({
            company: msg.sender,
            employee: employee,
            amount: amount,
            metadataURI: metadataURI,
            metadataHash: metadataHash,
            createdAt: uint64(block.timestamp),
            dueDate: dueDate,
            released: false,
            disputed: false,
            refundRequested: false
        });

        escrowCount++;

        emit EscrowCreated(
            escrowId,
            msg.sender,
            employee,
            amount,
            metadataURI,
            metadataHash,
            dueDate
        );
    }


    function getEscrowCountByParticipant(address participant)
        public
        view
        returns (uint256 count)
    {
        if (participant == address(0)) {
            return 0;
        }

        for (uint256 i = 0; i < escrowCount; i++) {
            Escrow storage escrow = escrows[i];
            if (
                escrow.company == participant ||
                escrow.employee == participant
            ) {
                count++;
            }
        }
    }

    function getEscrowByParticipant(address participant, uint256 index)
        external
        view
        returns (uint256 escrowId, Escrow memory escrow)
    {
        require(participant != address(0), "CronPay: invalid participant");

        uint256 matched;
        for (uint256 i = 0; i < escrowCount; i++) {
            Escrow storage currentEscrow = escrows[i];
            if (
                currentEscrow.company == participant ||
                currentEscrow.employee == participant
            ) {
                if (matched == index) {
                    return (i, currentEscrow);
                }
                matched++;
            }
        }

        revert("CronPay: participant escrow index out of bounds");
    }

    function releasePayment(uint256 escrowId) external nonReentrant {
        Escrow storage escrow = escrows[escrowId];

        require(msg.sender == escrow.company, "CronPay: caller is not company");
        require(!escrow.released, "CronPay: funds already released");
        require(!escrow.disputed, "CronPay: escrow is disputed");
        require(!escrow.refundRequested, "CronPay: refund already requested");

        escrow.released = true;

        bool success = paymentToken.transfer(escrow.employee, escrow.amount);
        require(success, "CronPay: token transfer failed");

        emit PaymentReleased(escrowId, escrow.employee, escrow.amount);
    }

    function requestRefund(uint256 escrowId) external {
        Escrow storage escrow = escrows[escrowId];

        require(msg.sender == escrow.company, "CronPay: caller is not company");
        require(!escrow.released, "CronPay: funds already released");
        require(!escrow.disputed, "CronPay: escrow is disputed");
        require(!escrow.refundRequested, "CronPay: refund already requested");

        escrow.refundRequested = true;

        emit RefundRequested(escrowId, escrow.company);
    }

    function approveRefund(uint256 escrowId) external nonReentrant {
        Escrow storage escrow = escrows[escrowId];

        require(msg.sender == escrow.employee, "CronPay: caller is not employee");
        require(escrow.refundRequested, "CronPay: refund not requested");
        require(!escrow.released, "CronPay: funds already released");

        escrow.released = true;

        bool success = paymentToken.transfer(escrow.company, escrow.amount);
        require(success, "CronPay: token transfer failed");

        emit RefundApproved(escrowId, escrow.company, escrow.amount);
    }

    function raiseDispute(uint256 escrowId) external {
        Escrow storage escrow = escrows[escrowId];

        require(
            msg.sender == escrow.company || msg.sender == escrow.employee,
            "CronPay: caller is not a party"
        );
        require(!escrow.released, "CronPay: funds already released");
        require(!escrow.disputed, "CronPay: already disputed");

        escrow.disputed = true;

        emit DisputeRaised(escrowId, msg.sender);
    }

    function resolveDispute(uint256 escrowId, bool payEmployee)
        external
        nonReentrant
        onlyAdmin
    {
        Escrow storage escrow = escrows[escrowId];

        require(escrow.disputed, "CronPay: escrow is not disputed");
        require(!escrow.released, "CronPay: funds already released");

        escrow.released = true;

        address recipient = payEmployee ? escrow.employee : escrow.company;

        bool success = paymentToken.transfer(recipient, escrow.amount);
        require(success, "CronPay: token transfer failed");

        emit DisputeResolved(escrowId, payEmployee, escrow.amount);
    }
}
