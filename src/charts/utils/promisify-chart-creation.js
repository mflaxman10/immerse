// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/** @param {any} create */
export default function promisifyChartCreation(create) {
  return /** @param {any} crossFilter @param {any} dispatch */ function chartCreationAsync(crossFilter, dispatch) {
    return /** @param {any} chartSpec @param {any} node @param {any} chartId */ function chartCreationPromise(chartSpec, node, chartId) {
      const chartCrossFilter =
        crossFilter && crossFilter.cloneWithChartId
          ? crossFilter.cloneWithChartId(chartId)
          : crossFilter
      return new Promise((resolve, reject) => {
        create(chartCrossFilter, dispatch, chartId)(
          chartSpec,
          node,
          /** @param {any} err @param {any} Chart */
(err, Chart) => {
            if (err) {
              reject(err)
            } else {
              resolve(Chart)
            }
          }
        )
      })
    }
  }
}
