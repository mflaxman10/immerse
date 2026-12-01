// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * Right-to-left function composition — a local replacement for
 * `recompose/compose` with identical semantics, so HOC chains and plain
 * function pipelines no longer depend on the deprecated recompose package.
 *
 * compose(f, g, h)(x) === f(g(h(x))); with a single function it returns
 * that function; with none it returns the identity.
 */
export default function compose(...funcs) {
  if (funcs.length === 0) {
    return (/** @param {any} arg */ (arg) => arg)
  }
  if (funcs.length === 1) {
    return funcs[0]
  }
  return funcs.reduce((a, b) => (...args) => a(b(...args)))
}
