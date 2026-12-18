// Copies what the website needs out of the build: npm run export
import { readFileSync, writeFileSync } from "node:fs";

const read = (name) => JSON.parse(readFileSync(new URL(`../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url), "utf8"));
const out = (file, body) => writeFileSync(new URL(`../../src/lib/${file}`, import.meta.url), `// Made by onchain/scripts/export.mjs. Do not edit.\n${body}`);
const launcher = read("ZeuraLauncher");
const locker = read("LiquidityLocker");
const profiles = read("ZeuraProfiles");
const drop = read("ZeuraDrop");

out(
  "abi.ts",
  `export const launcherAbi = ${JSON.stringify(launcher.abi, null, 2)} as const;\n\nexport const lockerAbi = ${JSON.stringify(locker.abi, null, 2)} as const;\n\nexport const profilesAbi = ${JSON.stringify(profiles.abi, null, 2)} as const;\n\nexport const dropAbi = ${JSON.stringify(drop.abi, null, 2)} as const;\n`,
);
out(
  "bytecode.ts",
  `export const launcherBytecode = "${launcher.bytecode}" as const;\nexport const lockerBytecode = "${locker.bytecode}" as const;\nexport const profilesBytecode = "${profiles.bytecode}" as const;\nexport const dropBytecode = "${drop.bytecode}" as const;\n`,
);
