// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ZeuraToken} from "./ZeuraToken.sol";
import {LiquidityLocker} from "./LiquidityLocker.sol";
import {IUniswapV2Factory, IUniswapV2Pair, IWETH} from "./interfaces/IUniswapV2.sol";

/// @title Zeura launcher
/// @notice Launches a token in one transaction: creates it, opens a Uniswap V2 pool with the
/// creator's ETH, and locks all of the pool's LP tokens for the creator. Until the lock ends,
/// nobody can pull the liquidity out, so the creator can't "rug" buyers.
contract ZeuraLauncher is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Launch {
        address token;
        address pair;
        address creator;
        uint64 createdAt;
        uint8 creatorShare;
        uint256 supply;
        uint256 ethToPool;
        uint256 lockId;
    }

    uint256 public constant MIN_LOCK = 30 days;
    uint256 public constant MAX_LOCK = 5 * 365 days;
    /// @notice The most a creator can keep for themselves, in percent. The rest goes into the pool.
    uint8 public constant MAX_CREATOR_SHARE = 20;
    uint256 public constant MIN_SUPPLY = 1_000e18;
    uint256 public constant MAX_SUPPLY = 1_000_000_000_000e18;
    uint256 public constant MIN_ETH = 0.0001 ether;

    IUniswapV2Factory public immutable factory;
    address public immutable weth;
    LiquidityLocker public immutable locker;

    Launch[] private _launches;
    mapping(address token => uint256) private _idPlusOne;
    mapping(address creator => uint256[]) private _byCreator;

    event Launched(
        uint256 indexed id,
        address indexed token,
        address indexed creator,
        address pair,
        uint256 supply,
        uint256 tokensToPool,
        uint256 ethToPool,
        uint256 liquidity,
        uint64 unlockAt,
        uint256 lockId
    );

    error BadName();
    error BadSymbol();
    error BadSupply();
    error ShareTooHigh();
    error BadLockTime();
    error NotEnoughEth();
    error NotAZeuraToken();

    constructor(IUniswapV2Factory factory_, address weth_, LiquidityLocker locker_) {
        factory = factory_;
        weth = weth_;
        locker = locker_;
    }

    /// @param supply Whole supply, with 18 decimals.
    /// @param creatorShare Percent of the supply sent to the creator. The rest goes into the pool.
    /// @param lockFor How long the liquidity stays locked, in seconds.
    function launch(string calldata name, string calldata symbol, uint256 supply, uint8 creatorShare, uint64 lockFor)
        external
        payable
        nonReentrant
        returns (uint256 id, address token)
    {
        if (bytes(name).length == 0 || bytes(name).length > 32) revert BadName();
        if (bytes(symbol).length == 0 || bytes(symbol).length > 11) revert BadSymbol();
        if (supply < MIN_SUPPLY || supply > MAX_SUPPLY) revert BadSupply();
        if (creatorShare > MAX_CREATOR_SHARE) revert ShareTooHigh();
        if (lockFor < MIN_LOCK || lockFor > MAX_LOCK) revert BadLockTime();
        if (msg.value < MIN_ETH) revert NotEnoughEth();

        token = address(new ZeuraToken(name, symbol, supply, address(this)));
        uint256 creatorTokens = (supply * creatorShare) / 100;
        uint256 tokensToPool = supply - creatorTokens;

        // Fill the pool directly. The token's address can be predicted, so someone could create
        // its pool early and send WETH to it. That can't block the launch: anything sent early
        // simply joins the pool, and its LP tokens are locked with the rest.
        address pair = factory.getPair(token, weth);
        if (pair == address(0)) pair = factory.createPair(token, weth);
        IERC20(token).safeTransfer(pair, tokensToPool);
        IWETH(weth).deposit{value: msg.value}();
        IERC20(weth).safeTransfer(pair, msg.value);
        uint256 liquidity = IUniswapV2Pair(pair).mint(address(this));

        uint64 unlockAt = uint64(block.timestamp + lockFor);
        IERC20(pair).forceApprove(address(locker), liquidity);
        uint256 lockId = locker.lock(IERC20(pair), liquidity, unlockAt, msg.sender);

        if (creatorTokens > 0) IERC20(token).safeTransfer(msg.sender, creatorTokens);

        id = _launches.length;
        _launches.push(
            Launch({
                token: token,
                pair: pair,
                creator: msg.sender,
                createdAt: uint64(block.timestamp),
                creatorShare: creatorShare,
                supply: supply,
                ethToPool: msg.value,
                lockId: lockId
            })
        );
        _idPlusOne[token] = id + 1;
        _byCreator[msg.sender].push(id);
        emit Launched(id, token, msg.sender, pair, supply, tokensToPool, msg.value, liquidity, unlockAt, lockId);
    }

    function launchCount() external view returns (uint256) {
        return _launches.length;
    }

    function getLaunch(uint256 id) external view returns (Launch memory) {
        return _launches[id];
    }

    /// @notice Finds a launch by its token. Reverts if Zeura didn't make the token.
    function launchOf(address token) external view returns (uint256 id, Launch memory launch_) {
        uint256 n = _idPlusOne[token];
        if (n == 0) revert NotAZeuraToken();
        id = n - 1;
        launch_ = _launches[id];
    }

    function isZeuraToken(address token) external view returns (bool) {
        return _idPlusOne[token] != 0;
    }

    function launchesOf(address creator) external view returns (uint256[] memory) {
        return _byCreator[creator];
    }
}
