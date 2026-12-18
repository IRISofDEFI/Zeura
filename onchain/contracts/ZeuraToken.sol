// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title A plain token made by Zeura
/// @notice The whole supply is created once, in the constructor. There is no owner, no way to
/// create more, no fees on transfers and no way to block a wallet. Buyers can check this: every
/// Zeura token runs this exact code.
contract ZeuraToken is ERC20 {
    constructor(string memory name_, string memory symbol_, uint256 supply, address to) ERC20(name_, symbol_) {
        _mint(to, supply);
    }
}
