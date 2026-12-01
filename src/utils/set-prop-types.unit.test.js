// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import setPropTypes from "./set-prop-types"
import PropTypes from "prop-types"

describe("setPropTypes", () => {
  it("assigns propTypes onto the component and returns it", () => {
    const Component = () => null
    const spec = { name: PropTypes.string.isRequired }
    const result = setPropTypes(spec)(Component)
    expect(result).toBe(Component)
    expect(/** @type {any} */(Component).propTypes).toBe(spec)
  })

  it("sits correctly in a compose chain", async () => {
    const { default: compose } = await import("./compose")
    const inner = () => null
    const spec = { x: PropTypes.number }
    const enhanced = compose(setPropTypes(spec))(inner)
    expect(enhanced.propTypes).toBe(spec)
  })
})
