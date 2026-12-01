// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react"
import { useDispatch } from "react-redux"
import { updateChartAddon } from "chart-addons/chart-addon-action-creators"

export const useChartAddonUpdate = (/** @param {any} chartAddonId */ (chartAddonId) => {
  const dispatch = useDispatch()

  return useCallback(
    (/** @param {any} updates */ (updates) => dispatch(updateChartAddon(chartAddonId, updates))),
    [chartAddonId, dispatch]
  )
})

const defaultProcessor = (/** @param {any} v */ (v) => v)

export const useChartAddonSingleUpdate = /** @param {any} chartAddonId @param {any} field */
(
  chartAddonId,
  field,
  processor = defaultProcessor
) => {
  const update = useChartAddonUpdate(chartAddonId)

  return useCallback((/** @param {any} newVal */ (newVal) => update({ [field]: processor(newVal) })), [
    update,
    field,
    processor
  ])
}
