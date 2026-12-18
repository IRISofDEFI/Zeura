"use client";
import { useState } from "react";
import type { Address, Hash } from "viem";
import { useConnection } from "wagmi";
import { deployContract, waitForTransactionReceipt } from "wagmi/actions";
import { WalletButton } from "@/components/wallet";
import { launcherAbi, lockerAbi } from "@/lib/abi";
import { launcherBytecode, lockerBytecode } from "@/lib/bytecode";
import { FACTORY, WETH, errorText } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";

/** Deploys from the connected wallet, so its private key never leaves the wallet. */
export function Deploy() {
  const { address, chainId } = useConnection();
  const [locker, setLocker] = useState<Address | null>(null);
  const [launcher, setLauncher] = useState<Address | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function made(hash: Hash): Promise<Address> {
    setNote("Waiting for Base to confirm…");
    const r = await waitForTransactionReceipt(wagmi, { hash, chainId: chain.id });
    if (r.status !== "success" || !r.contractAddress) throw new Error("Deployment failed");
    return r.contractAddress;
  }
  async function go() {
    setBusy(true);
    try {
      let lk = locker; // kept, so a retry after a cancelled second step doesn't deploy it twice
      if (!lk) {
        setNote("Step 1 of 2: confirm the liquidity locker in your wallet.");
        lk = await made(await deployContract(wagmi, { abi: lockerAbi, bytecode: lockerBytecode, chainId: chain.id }));
        setLocker(lk);
      }
      setNote("Step 2 of 2: confirm the launcher in your wallet.");
      setLauncher(await made(await deployContract(wagmi, { abi: launcherAbi, bytecode: launcherBytecode, args: [FACTORY, WETH, lk], chainId: chain.id })));
      setNote("Done. Copy both addresses and send them to Claude.");
    } catch (e) {
      setNote(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto w-full max-w-xl py-10">
      <h1 className="font-display text-4xl">Put Zeura on Base Sepolia</h1>
      <p className="mb-5 mt-2 text-mute">Your wallet will ask you to confirm twice. It costs only test ETH. Neither contract has an owner, so nobody controls them after this.</p>
      {!address || chainId !== chain.id ? <WalletButton wide /> : !launcher && (
        <button type="button" disabled={busy} onClick={go} className="min-h-12 w-full rounded-full bg-lime font-semibold text-black hover:bg-lime-up disabled:opacity-60">{locker ? "Continue with step 2" : "Start"}</button>
      )}
      <p role="status" className="mt-4">{note}</p>
      <dl className="mt-4 space-y-3 break-all">
        {locker && <div><dt className="text-mute">Liquidity locker</dt><dd id="locker">{locker}</dd></div>}
        {launcher && <div><dt className="text-mute">Launcher</dt><dd id="launcher">{launcher}</dd></div>}
      </dl>
    </div>
  );
}
