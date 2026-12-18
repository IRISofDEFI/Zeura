// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Liquidity locker
/// @notice Holds tokens, usually a pool's LP tokens, until a set time. Nobody can take them out
/// early: not the owner of the lock, and not Zeura. The owner can only make a lock longer.
contract LiquidityLocker is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Lock {
        IERC20 token;
        address owner;
        uint64 unlockAt;
        bool withdrawn;
        uint256 amount;
    }

    /// @notice Locks can last at most this long, so a typing mistake can't lock something forever.
    uint256 public constant MAX_LOCK = 10 * 365 days;

    Lock[] private _locks;
    mapping(address token => uint256[]) private _byToken;
    mapping(address owner => uint256[]) private _byOwner;

    /// @notice Amount of each token that is still locked.
    mapping(address token => uint256) public totalLocked;

    event Locked(uint256 indexed id, address indexed token, address indexed owner, uint256 amount, uint64 unlockAt);
    event Extended(uint256 indexed id, uint64 unlockAt);
    event Withdrawn(uint256 indexed id, address indexed owner, uint256 amount);

    error ZeroAmount();
    error ZeroOwner();
    error BadUnlockTime();
    error NotOwner();
    error StillLocked();
    error AlreadyWithdrawn();
    error NoSuchLock();

    /// @notice Takes `amount` of `token` from the caller and locks it for `owner` until `unlockAt`.
    function lock(IERC20 token, uint256 amount, uint64 unlockAt, address owner) external nonReentrant returns (uint256 id) {
        if (amount == 0) revert ZeroAmount();
        if (owner == address(0)) revert ZeroOwner();
        if (unlockAt <= block.timestamp || unlockAt > block.timestamp + MAX_LOCK) revert BadUnlockTime();

        // Count what actually arrived, in case the token takes a fee on transfers.
        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = token.balanceOf(address(this)) - before;
        if (received == 0) revert ZeroAmount();

        id = _locks.length;
        _locks.push(Lock({token: token, owner: owner, unlockAt: unlockAt, withdrawn: false, amount: received}));
        _byToken[address(token)].push(id);
        _byOwner[owner].push(id);
        totalLocked[address(token)] += received;
        emit Locked(id, address(token), owner, received, unlockAt);
    }

    /// @notice Makes a lock last longer. It can never be made shorter.
    function extend(uint256 id, uint64 unlockAt) external {
        Lock storage l = _get(id);
        if (msg.sender != l.owner) revert NotOwner();
        if (l.withdrawn) revert AlreadyWithdrawn();
        if (unlockAt <= l.unlockAt || unlockAt > block.timestamp + MAX_LOCK) revert BadUnlockTime();
        l.unlockAt = unlockAt;
        emit Extended(id, unlockAt);
    }

    /// @notice Gives the tokens back to the lock's owner, once the unlock time has passed.
    function withdraw(uint256 id) external nonReentrant {
        Lock storage l = _get(id);
        if (msg.sender != l.owner) revert NotOwner();
        if (l.withdrawn) revert AlreadyWithdrawn();
        if (block.timestamp < l.unlockAt) revert StillLocked();
        l.withdrawn = true;
        totalLocked[address(l.token)] -= l.amount;
        emit Withdrawn(id, l.owner, l.amount);
        l.token.safeTransfer(l.owner, l.amount);
    }

    function getLock(uint256 id) external view returns (Lock memory) {
        return _get(id);
    }

    function lockCount() external view returns (uint256) {
        return _locks.length;
    }

    function locksOfToken(address token) external view returns (uint256[] memory) {
        return _byToken[token];
    }

    function locksOfOwner(address owner) external view returns (uint256[] memory) {
        return _byOwner[owner];
    }

    function _get(uint256 id) private view returns (Lock storage) {
        if (id >= _locks.length) revert NoSuchLock();
        return _locks[id];
    }
}
