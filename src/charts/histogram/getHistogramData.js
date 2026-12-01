// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const getHistogramData = (/** @param {any} chart */ (chart, data = {}) => {
  const bars = /** @type {any} */(data).topAsync
  return bars.map((/** @param {any} bar */ (bar) => {
    const newBar = {
      ...bar,
      valLabel: chart.measures[0].label
    }
    Object.keys(bar)
      .filter((dim) => dim.match(/^key\d+/))
      .forEach((dim) => {
        const dimIdx = parseInt(dim.match(/(\d+)/)[0], 10)
        newBar[`${dim}Label`] = chart.dimensions[dimIdx].label
      })
    return newBar
  }))
})

export default getHistogramData
