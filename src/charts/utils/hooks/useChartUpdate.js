// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react"
import { useDispatch } from "react-redux"

import { updateChart } from "actions/update-chart-action-creator"

const defaultProcesor = (/** @param {any} v */ (v) => v)

export const useChartUpdate = /** @param {any} chartId @param {any} field */
(chartId, field, processor = defaultProcesor) => {
  const dispatch = useDispatch()
  return useCallback(
    (/** @param {any} value */ (value) => dispatch(updateChart(chartId, { [field]: processor(value) }))),
    [chartId, field, dispatch, processor]
  )
}

export const useChartUpdateFromEvent = /** @param {any} chartId @param {any} field */
(
  chartId,
  field,
  targetField = "value",
  processor = defaultProcesor
) => useChartUpdate(chartId, field, (e) => processor(e?.target?.[targetField]))
