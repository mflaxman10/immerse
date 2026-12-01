// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { all, concat, values } from "ramda"
import { setChart } from "reducers/charts/charts-reducer-helpers"

const missing = (/** @param {any} selector */ (selector) =>
  selector.isRequired ? !selector.value || selector.loading : false)

const noError = (/** @param {any} selector */ (selector) => !selector.isError && !missing(selector))

/** @param {any} chartId @param {any} state */
function hasError(chartId, state) {
  const selectors = concat(
    values(state[chartId].measures),
    values(state[chartId].dimensions)
  )
  return !all(noError, selectors)
}

export default (/** @param {any} chartId */ (chartId) => (/** @param {any} state */ (state) =>
  setChart(chartId, "hasError", hasError(chartId, state))(state)))
