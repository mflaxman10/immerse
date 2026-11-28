// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import compose from "./compose"

describe("compose", () => {
  it("composes right-to-left", () => {
    const add = (x) => x + 1
    const dbl = (x) => x * 2
    expect(compose(add, dbl)(3)).toBe(7) // add(dbl(3))
    expect(compose(dbl, add)(3)).toBe(8) // dbl(add(3))
  })

  it("returns the single function when given one", () => {
    const f = (x) => x * 5
    expect(compose(f)).toBe(f)
  })

  it("returns identity when given no functions", () => {
    expect(compose()(42)).toBe(42)
  })

  it("passes multiple arguments to the innermost function", () => {
    const sum = (a, b) => a + b
    const shout = (x) => x * 100
    expect(compose(shout, sum)(2, 3)).toBe(500)
  })

  it("supports long chains in order", () => {
    const inc = (x) => x + 1
    expect(compose(inc, inc, inc, inc)(0)).toBe(4)
  })

  it("works as an HOC combinator like recompose/compose did", () => {
    const hocA = (C) => (props) => ({ ...C(props), a: 1 })
    const hocB = (C) => (props) => ({ ...C(props), b: 2 })
    const leaf = (props) => ({ ...props })
    const enhanced = compose(hocA, hocB)(leaf)
    expect(enhanced({})).toEqual({ a: 1, b: 2 })
  })
})
