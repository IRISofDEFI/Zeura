// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ZeuraLauncher} from "./ZeuraLauncher.sol";

/// @title Zeura profiles
/// @notice A picture, a short description and links for each Zeura token, set by the wallet that
/// launched it. Everything lives on the chain: the picture is stored as the code of a small
/// contract of its own, so any website can show it without trusting a server.
contract ZeuraProfiles {
    struct Profile {
        address image; // where the picture's bytes are stored, or zero for none
        uint64 updatedAt;
        string description;
        string website;
        string x;
    }

    /// @notice The biggest picture, in bytes. A contract's code can hold at most 24,576.
    uint256 public constant MAX_IMAGE = 24_000;
    uint256 public constant MAX_DESCRIPTION = 280;
    uint256 public constant MAX_LINK = 100;
    uint256 public constant MAX_X = 15;

    ZeuraLauncher public immutable launcher;
    mapping(address token => Profile) private _profiles;

    event ProfileSet(address indexed token, address indexed creator, address image);

    error NotTheCreator();
    error ImageTooBig();
    error NotAnImage();
    error DescriptionTooLong();
    error BadWebsite();
    error BadXHandle();

    constructor(ZeuraLauncher launcher_) {
        launcher = launcher_;
    }

    /// @notice Sets the token's profile. Only the wallet that launched it can.
    /// @param image A PNG, JPEG, GIF or WebP picture. Leave it empty to keep the current one.
    /// @param website Empty, or a link starting with https://
    /// @param x An X username without the @, or empty
    function setProfile(address token, bytes calldata image, string calldata description, string calldata website, string calldata x)
        external
    {
        _onlyCreator(token);
        if (bytes(description).length > MAX_DESCRIPTION) revert DescriptionTooLong();
        if (!_okWebsite(bytes(website))) revert BadWebsite();
        if (!_okHandle(bytes(x))) revert BadXHandle();

        Profile storage p = _profiles[token];
        if (image.length != 0) p.image = _store(image);
        p.updatedAt = uint64(block.timestamp);
        p.description = description;
        p.website = website;
        p.x = x;
        emit ProfileSet(token, msg.sender, p.image);
    }

    /// @notice Takes the picture off the token's profile.
    function removeImage(address token) external {
        _onlyCreator(token);
        Profile storage p = _profiles[token];
        p.image = address(0);
        p.updatedAt = uint64(block.timestamp);
        emit ProfileSet(token, msg.sender, address(0));
    }

    /// @notice The profile, without the picture's bytes. Empty for tokens with none.
    function getProfile(address token) external view returns (Profile memory) {
        return _profiles[token];
    }

    /// @notice The picture's bytes, or nothing.
    function imageOf(address token) external view returns (bytes memory data) {
        address pointer = _profiles[token].image;
        if (pointer == address(0)) return "";
        uint256 size = pointer.code.length - 1; // skip the leading stop byte
        data = new bytes(size);
        assembly ("memory-safe") {
            extcodecopy(pointer, add(data, 32), 1, size)
        }
    }

    function _onlyCreator(address token) private view {
        (, ZeuraLauncher.Launch memory l) = launcher.launchOf(token); // reverts for tokens Zeura didn't make
        if (l.creator != msg.sender) revert NotTheCreator();
    }

    /// Stores the bytes as the code of a new contract. The code starts with a stop byte, so
    /// calling it does nothing.
    function _store(bytes calldata image) private returns (address pointer) {
        if (image.length > MAX_IMAGE) revert ImageTooBig();
        if (!_isImage(image)) revert NotAnImage();
        bytes memory init = abi.encodePacked(hex"61", uint16(image.length + 1), hex"80600a3d393df300", image);
        assembly ("memory-safe") {
            pointer := create(0, add(init, 32), mload(init))
        }
        require(pointer != address(0));
    }

    /// Only the four picture formats every browser shows. Their first bytes say which one it is.
    function _isImage(bytes calldata b) private pure returns (bool) {
        if (b.length < 12) return false;
        if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return true; // PNG
        if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return true; // JPEG
        if (b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x38) return true; // GIF
        return bytes4(b[0:4]) == "RIFF" && bytes4(b[8:12]) == "WEBP"; // WebP
    }

    function _okWebsite(bytes calldata w) private pure returns (bool) {
        if (w.length == 0) return true;
        if (w.length > MAX_LINK || w.length < 9 || bytes8(w[0:8]) != "https://") return false;
        for (uint256 i; i < w.length; i++) {
            if (w[i] <= 0x20 || w[i] == 0x22 || w[i] == 0x27 || w[i] == 0x3C || w[i] == 0x3E || w[i] >= 0x7F) return false;
        }
        return true;
    }

    function _okHandle(bytes calldata h) private pure returns (bool) {
        if (h.length > MAX_X) return false;
        for (uint256 i; i < h.length; i++) {
            bytes1 c = h[i];
            bool ok = (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c == "_";
            if (!ok) return false;
        }
        return true;
    }
}
