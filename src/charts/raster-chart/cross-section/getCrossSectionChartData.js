// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const getCrossSectionChartData = (/** @param {any} chart */ (chart, data = {}) => {
  const { image, vega_metadata } = /** @type {any} */(data)?.renderVegaAsync
  return { image, vega_metadata }
})

export default getCrossSectionChartData
