// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {LiquidityLocker} from "../LiquidityLocker.sol";
import {ZeuraToken} from "../ZeuraToken.sol";

interface Vm {
    function prank(address) external;
    function warp(uint256) external;
    function expectRevert(bytes4) external;
}

/// @notice Random amounts, lock lengths and withdrawal times, checked against the rules that
/// matter: nothing comes out before the unlock time, and what comes out is exactly what went in.
contract LiquidityLockerFuzzTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0xA11CE);

    LiquidityLocker private locker;
    ZeuraToken private token;

    function setUp() public {
        vm.warp(1_800_000_000);
        locker = new LiquidityLocker();
        token = new ZeuraToken("Fuzz", "FUZZ", 1e30, address(this));
        token.approve(address(locker), type(uint256).max);
    }

    function testFuzz_NeverEarlyAlwaysExact(uint256 amount, uint64 lockFor, uint64 waited) public {
        amount = 1 + (amount % 1e30);
        lockFor = uint64(1 + (lockFor % locker.MAX_LOCK()));
        uint64 unlockAt = uint64(block.timestamp) + lockFor;

        uint256 id = locker.lock(IERC20(address(token)), amount, unlockAt, OWNER);
        assert(locker.totalLocked(address(token)) == amount);

        vm.warp(block.timestamp + (waited % (2 * uint256(lockFor))));
        if (block.timestamp < unlockAt) {
            vm.prank(OWNER);
            vm.expectRevert(LiquidityLocker.StillLocked.selector);
            locker.withdraw(id);
            assert(token.balanceOf(address(locker)) == amount);
        } else {
            vm.prank(OWNER);
            locker.withdraw(id);
            assert(token.balanceOf(OWNER) == amount);
            assert(token.balanceOf(address(locker)) == 0);
            assert(locker.totalLocked(address(token)) == 0);
        }
    }

    function testFuzz_OnlyOwnerCanWithdraw(address caller) public {
        if (caller == OWNER) return;
        uint256 id = locker.lock(IERC20(address(token)), 1e18, uint64(block.timestamp + 1), OWNER);
        vm.warp(block.timestamp + 2);
        vm.prank(caller);
        vm.expectRevert(LiquidityLocker.NotOwner.selector);
        locker.withdraw(id);
    }
}
