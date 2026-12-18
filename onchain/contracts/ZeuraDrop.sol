// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ZeuraLauncher} from "./ZeuraLauncher.sol";

/// @title Zeura drops
/// @notice Lets the wallet that launched a Zeura token send part of its share to many wallets at
/// once, and keeps a public record of it, so buyers can see how much the creator gave away.
contract ZeuraDrop {
    using SafeERC20 for IERC20;

    struct Drop {
        address token;
        address creator;
        uint64 sentAt;
        uint32 wallets;
        uint256 each;
    }

    uint256 public constant MAX_WALLETS = 500;

    ZeuraLauncher public immutable launcher;
    Drop[] private _drops;
    mapping(address token => uint256[]) private _byToken;
    mapping(address token => uint256) public totalDropped;

    event Dropped(uint256 indexed id, address indexed token, address indexed creator, uint256 wallets, uint256 each);

    error NotTheCreator();
    error NoWallets();
    error TooManyWallets();
    error ZeroAmount();
    /// @notice Wallets must be listed in increasing order, so none can appear twice, and must not
    /// include the creator's own wallet.
    error BadWalletList();

    constructor(ZeuraLauncher launcher_) {
        launcher = launcher_;
    }

    /// @notice Sends `each` tokens to every wallet in `to`. Approve this contract for
    /// `each * to.length` tokens first.
    /// @param to Wallets sorted from lowest to highest address, with no repeats.
    function drop(address token, address[] calldata to, uint256 each) external returns (uint256 id) {
        (, ZeuraLauncher.Launch memory l) = launcher.launchOf(token); // reverts for tokens Zeura didn't make
        if (l.creator != msg.sender) revert NotTheCreator();
        if (to.length == 0) revert NoWallets();
        if (to.length > MAX_WALLETS) revert TooManyWallets();
        if (each == 0) revert ZeroAmount();

        address last = address(0);
        for (uint256 i; i < to.length; ++i) {
            address w = to[i];
            if (w <= last || w == msg.sender) revert BadWalletList();
            last = w;
            IERC20(token).safeTransferFrom(msg.sender, w, each);
        }

        id = _drops.length;
        _drops.push(Drop(token, msg.sender, uint64(block.timestamp), uint32(to.length), each));
        _byToken[token].push(id);
        totalDropped[token] += each * to.length;
        emit Dropped(id, token, msg.sender, to.length, each);
    }

    function getDrop(uint256 id) external view returns (Drop memory) {
        return _drops[id];
    }

    function dropCount() external view returns (uint256) {
        return _drops.length;
    }

    /// @notice Every drop of one token, oldest first.
    function dropsOf(address token) external view returns (Drop[] memory out) {
        uint256[] storage ids = _byToken[token];
        out = new Drop[](ids.length);
        for (uint256 i; i < ids.length; ++i) out[i] = _drops[ids[i]];
    }
}
