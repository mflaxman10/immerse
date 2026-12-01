// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { CHARTS } from "constants/charts"
import { ifElse } from "ramda"
import { setIsRequired } from "reducers/charts/helpers/selector-object-helpers"

// Multi-source aware `isMissing`. Checks the measures *per data source* to mark them as required
// or not based on the configured `minMeasures` values in the `CHARTS` constant.
const isMissingMultiSource = /** @param {any} measures @param {any} chartType */
(measures, chartType) => {
  // Walks the measures array, keeping track of the count of measures per data source. If the
  // measure is <= the minMeasures w.r.t. the data source, it's marked as required.
  const newMeasures = measures.reduce(
    /** @param {any} acc @param {any} val */
(acc, val) => {
      const multiSourceIndex =
        typeof val.multiSourceIndex === "undefined" ? -1 : val.multiSourceIndex

      // Grab the current number of measures for the data source (default: 0)
      const count =
        typeof acc.counts[multiSourceIndex] === "number"
          ? acc.counts[multiSourceIndex]
          : 0

      const updatedMeasure =
        count < /** @type {any} */(CHARTS)[chartType].minMeasures
          ? setIsRequired(true)(val)
          : setIsRequired(false)(val)

      const newValues = acc.values.concat(updatedMeasure)
      // Increment the measure count for the data source
      const newCounts = { [multiSourceIndex]: count + 1, ...acc.counts }

      return { counts: newCounts, values: newValues }
    },
    { values: [], counts: {} }
  )

  return newMeasures.values
}

/** @param {any} chartType */
export function isMissing(chartType) {
  return /** @param {any} measure @param {any} index */ (measure, index) => {
    const isRequired = index + 1 <= /** @type {any} */(CHARTS)[chartType].minMeasures

    return isRequired && (!measure.value || measure.loading)
  }
}

/** @param {any} chartType */
export function measureRequiredCheck(chartType) {
  return ifElse(isMissing(chartType), setIsRequired(true), setIsRequired(false))
}

export default /** @param {any} chartType @param {any} multiSource */
(chartType, multiSource) => (/** @param {any} measures */ (measures) =>
  multiSource
    ? isMissingMultiSource(measures, chartType)
    : measures.map(measureRequiredCheck(chartType)))
