// Runs a Python command. It's called "python3" on Macs and Linux and "python" on Windows.
//
//   node tools/python.mjs pipeline/pipeline.py --show 10
import { spawnSync } from "node:child_process";

const command = process.platform === "win32" ? "python" : "python3";
const { status, error } = spawnSync(command, process.argv.slice(2), { stdio: "inherit" });
if (error) {
  console.error(
    `Couldn't start ${command}. Python 3.12 or newer is needed: https://www.python.org/downloads/`,
  );
}
process.exitCode = status ?? 1;
