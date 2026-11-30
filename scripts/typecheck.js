// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/* eslint-disable no-console, no-process-exit, no-sync */

const { spawnSync } = require("child_process")
const fs = require("fs")
const path = require("path")

const root = path.resolve(__dirname, "..")
const baselinePath = path.join(root, "typescript-baseline.txt")
const update = process.argv.includes("--update")
const tscBin = path.join(root, "node_modules", "typescript", "bin", "tsc")

const result = spawnSync(
  process.execPath,
  [tscBin, "--pretty", "false", "--noEmit"],
  {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  }
)

const output = `${result.stdout || ""}${result.stderr || ""}`
const diagnosticLines = output
  .split(/\r?\n/)
  .filter((line) => line.includes("error TS"))

const fingerprint = (line) => {
  const positioned = line.match(/^(.+?)\(\d+,\d+\): error (TS\d+): (.*)$/)
  if (positioned) {
    return `${positioned[1]}|${positioned[2]}|${positioned[3]}`
  }
  const global = line.match(/^error (TS\d+): (.*)$/)
  if (global) {
    return `<global>|${global[1]}|${global[2]}`
  }
  return `<unparsed>|${line}`
}

const current = diagnosticLines.map(fingerprint).sort()

const counts = (lines) => {
  const map = new Map()
  for (const line of lines) {
    map.set(line, (map.get(line) || 0) + 1)
  }
  return map
}

const difference = (left, right) => {
  const leftCounts = counts(left)
  const rightCounts = counts(right)
  const missing = []
  for (const [line, count] of leftCounts) {
    const extra = count - (rightCounts.get(line) || 0)
    for (let i = 0; i < extra; i++) {
      missing.push(line)
    }
  }
  return missing.sort()
}

if (result.error) {
  console.error(result.error)
  process.exit(1)
}

if (result.status !== 0 && current.length === 0) {
  console.error("TypeScript compiler exited without emitting diagnostics.")
  console.error(output)
  process.exit(1)
}

if (update) {
  fs.writeFileSync(baselinePath, `${current.join("\n")}\n`)
  console.log(
    `TypeScript baseline updated: ${
      current.length
    } known diagnostics in ${path.basename(baselinePath)}`
  )
  process.exit(diagnosticLines.length === 0 && result.status !== 0 ? 1 : 0)
}

if (!fs.existsSync(baselinePath)) {
  console.error(
    "TypeScript baseline is missing. Run `npm run ts:update-baseline` after reviewing current diagnostics."
  )
  process.exit(1)
}

const baseline = fs
  .readFileSync(baselinePath, "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .sort()

const newDiagnostics = difference(current, baseline)
const fixedDiagnostics = difference(baseline, current)

if (newDiagnostics.length > 0) {
  console.error(
    `TypeScript baseline failed: ${newDiagnostics.length} new diagnostic(s), ${current.length} total current, ${baseline.length} baseline.`
  )
  for (const line of newDiagnostics.slice(0, 50)) {
    console.error(`NEW ${line}`)
  }
  if (newDiagnostics.length > 50) {
    console.error(`... ${newDiagnostics.length - 50} more new diagnostic(s)`)
  }
  console.error(
    "Fix the new diagnostics, or run `npm run ts:update-baseline` only after deliberately reviewing them."
  )
  process.exit(1)
}

console.log(
  `TypeScript baseline passed: ${current.length} known diagnostic(s), ${fixedDiagnostics.length} fixed since baseline, no new diagnostics.`
)
