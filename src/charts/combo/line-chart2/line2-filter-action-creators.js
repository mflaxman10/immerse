// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { updateChart } from "actions/update-chart-action-creator"

/** @param {any} chartId @param {any} extent */
export function setComboChartFilterExtent(chartId, extent) {
  return (/** @param {any} dispatch */ (dispatch) => dispatch(updateChart(chartId, { filters: [extent] })))
}

/** @param {any} chartId */
export function clearComboChartFilterExtent(chartId) {
  return (/** @param {any} dispatch */ (dispatch) => {
    dispatch(updateChart(chartId, { filters: [] }))
  })
}
