// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { isCrossSectionType } from "charts/raster-chart/cross-section/utils/is-cross-section-type"
import {
  canChooseAggType,
  dimensionsRequired,
  CHART_TYPES
} from "constants/charts"

/** @param {any} selector */
function activeWithValue(selector) {
  return selector.value && !selector.inactive
}

/** @param {any} accum @param {any} selector */
function includeIfValue(accum, selector) {
  return accum.concat(activeWithValue(selector) ? [selector.value] : [])
}

/** @param {any} selectors */
export function isEmpty(selectors) {
  return selectors.reduce(
    /** @param {any} truthiness @param {any} selector */
(truthiness, selector) => truthiness && !activeWithValue(selector),
    true
  )
}

/** @param {any} selectors */
export function mapToValues(selectors) {
  return selectors.reduce(includeIfValue, [])
}

export const isSelectorUsable = (/** @param {any} selector */ (selector) =>
  selector &&
  selector.value &&
  !selector.isError &&
  !selector.inactive &&
  !selector.loading)

/** @param {any} measure */
export function toSQLAgg(measure) {
  switch (measure.aggType) {
    case "# Unique":
      return `APPROX_COUNT_DISTINCT(${measure.value})`
    case "Median":
      return `APPROX_MEDIAN(${measure.value})`
    case "Custom":
      return measure.value
    default:
      return `${measure.aggType.toUpperCase()}(${measure.value})`
  }
}

/** @param {any} agg */
export function toTransformAgg(agg) {
  switch (agg) {
    case "Avg":
      return "average"
    case "# Unique":
      return "APPROX_COUNT_DISTINCT"
    case "Median":
      return "APPROX_MEDIAN"
    case "Custom":
      return null
    default:
      return agg.toLowerCase()
  }
}

/** @param {any} agg */
export function toAggMode(agg) {
  switch (agg) {
    case "# Unique":
      return "approx_count_distinct"
    case "Median":
      return "approx_median"
    default:
      return agg
  }
}

/** @param {any} agg */
export function toPostFilterAgg(agg) {
  return toAggMode(agg).toUpperCase()
}

export const shouldShowAggType = /** @param {any} chartType @param {any} selector @param {any} numDimensions @param {any} label @param {any} aggType @param {any} isNonGeoJoinedChoroplethColorMeasure */
(
  chartType,
  selector,
  numDimensions,
  label,
  aggType,
  isNonGeoJoinedChoroplethColorMeasure
) => {
  if (
    selector.name === "geo" ||
    isNonGeoJoinedChoroplethColorMeasure ||
    isCrossSectionType(chartType) ||
    chartType === /** @type {any} */(CHART_TYPES).CONTOUR ||
    chartType === /** @type {any} */(CHART_TYPES).RASTERMAP
  ) {
    return false
  }
  const isAutoAggregated =
    [/** @type {any} */(CHART_TYPES).BACKEND_CHOROPLETH, /** @type {any} */(CHART_TYPES).LINEMAP].includes(chartType) &&
    selector.is_join
  return (
    ((numDimensions > 0 ||
      (!dimensionsRequired(chartType) && canChooseAggType(chartType)) ||
      isAutoAggregated) &&
      Boolean(label) &&
      Boolean(aggType)) ||
    selector.custom
  )
}
