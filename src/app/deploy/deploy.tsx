"use client";
import { useState } from "react";
import type { Abi, Address, Hash, Hex } from "viem";
import { useConnection } from "wagmi";
import { deployContract, waitForTransactionReceipt } from "wagmi/actions";
import { wrap } from "@/lib/ui";
import { WalletButton } from "@/components/wallet";
import { dropAbi, launcherAbi, lockerAbi, profilesAbi } from "@/lib/abi";
import { dropBytecode, launcherBytecode, lockerBytecode, profilesBytecode } from "@/lib/bytecode";
import { CHAIN, DROP, FACTORY, LAUNCHER, LOCKER, PROFILES, WETH, errorText } from "@/lib/onchain";
import { chain, wagmi } from "@/lib/wagmi";

type Key = "locker" | "launcher" | "profiles" | "drop";
const NAMES: Record<Key, string> = { locker: "Liquidity locker", launcher: "Launcher", profiles: "Profiles (pictures and links)", drop: "Airdrops" };

/**
 * Deploys whichever of Zeura's contracts this chain doesn't have yet, from the connected wallet,
 * so no private key is ever typed into a file. Only on `npm run dev`.
 */
export function Deploy() {
  const { address, chainId } = useConnection();
  const [made, setMade] = useState<Partial<Record<Key, Address>>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const have = { locker: made.locker ?? LOCKER, launcher: made.launcher ?? LAUNCHER, profiles: made.profiles ?? PROFILES, drop: made.drop ?? DROP };
  const todo = (["locker", "launcher", "profiles", "drop"] as Key[]).filter((k) => !have[k]);

  async function wait(hash: Hash): Promise<Address> {
    setNote(`Waiting for ${CHAIN.name} to confirm…`);
    const r = await waitForTransactionReceipt(wagmi, { hash, chainId: chain.id });
    if (r.status !== "success" || !r.contractAddress) throw new Error("Deployment failed");
    return r.contractAddress;
  }
  async function go() {
    setBusy(true);
    const got = { ...made };
    try {
      for (const [i, k] of todo.entries()) {
        setNote(`Step ${i + 1} of ${todo.length}: confirm the ${NAMES[k].toLowerCase()} in your wallet.`);
        const plan: { abi: Abi; bytecode: Hex; args?: unknown[] } =
          k === "locker" ? { abi: lockerAbi, bytecode: lockerBytecode }
          : k === "launcher" ? { abi: launcherAbi, bytecode: launcherBytecode, args: [FACTORY, WETH, got.locker ?? LOCKER] }
          : k === "profiles" ? { abi: profilesAbi, bytecode: profilesBytecode, args: [got.launcher ?? LAUNCHER] }
          : { abi: dropAbi, bytecode: dropBytecode, args: [got.launcher ?? LAUNCHER] };
        got[k] = await wait(await deployContract(wagmi, { ...plan, chainId: chain.id } as never));
        setMade({ ...got });
      }
      setNote(`Done. Put the new address${todo.length > 1 ? "es" : ""} in src/chains/${CHAIN.key}.ts, or send ${todo.length > 1 ? "them" : "it"} to Claude.`);
    } catch (e) {
      setNote(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div className={`${wrap} max-w-2xl py-12`}>
      <h1 className="font-display text-5xl leading-none">Put Zeura on {CHAIN.name}</h1>
      <p className="mb-6 mt-4 text-mute">
        {todo.length
          ? `Your wallet will ask you to confirm ${todo.length === 1 ? "once" : `${todo.length} times`}. None of these contracts has an owner, so nobody controls them after this.`
          : "Every contract is in place on this chain."}
      </p>
      {todo.length > 0 && (!address || chainId !== chain.id ? <WalletButton wide /> : (
        <button type="button" disabled={busy} onClick={go} className="min-h-14 w-full rounded-full bg-lime text-[17px] font-semibold text-black hover:bg-lime-up disabled:opacity-60">
          Deploy {todo.map((k) => NAMES[k].split(" (")[0]!.toLowerCase()).join(", ")}
        </button>
      ))}
      <p role="status" className="mt-4">{note}</p>
      <dl className="mt-6 space-y-4 break-all border-t border-line pt-6">
        {(Object.keys(NAMES) as Key[]).map((k) => (
          <div key={k}>
            <dt className="text-mute">{NAMES[k]}{made[k] ? " (new)" : ""}</dt>
            <dd id={k} className="font-mono text-[15px]">{have[k] ?? "Not deployed yet"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
