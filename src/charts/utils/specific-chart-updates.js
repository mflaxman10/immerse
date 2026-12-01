// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import composeMeasures from "charts/utils/compose-measures"
import { createProjectMeasures, isSortColumnPresent } from "utils/helpers"
import { mapBinnedDimensions } from "utils/map-binned-dimensions"
import { isEmpty } from "ramda"

export default {
  /** @param {any} chart @param {any} diff */
dimensions(chart, diff) {
    const allBinParams = mapBinnedDimensions(diff.dimensions)
    chart.binParams(allBinParams)
    chart.expireCache()
  },

  /** @param {any} chart @param {any} diff @param {any} chartSpec */
measures(chart, diff, chartSpec) {
    let measures = composeMeasures(
      chart.dimension(),
      diff.measures,
      chartSpec.type,
      chartSpec
    )

    if (!chartSpec.dimensions.length) {
      chart.dimension().projectOn(createProjectMeasures(diff.measures))

      measures = () => 0
    }

    chart.group(measures)

    if (chart.group().order && chartSpec.sortColumn) {
      const {
        sortColumn: {
          col: { name: sortColumnName } = {},
          label: sortColumnLabel
        } = {}
      } = chartSpec

      if (
        isSortColumnPresent(
          sortColumnLabel,
          chartSpec.dimensions,
          chartSpec.measures
        )
      ) {
        chart.group().order(sortColumnName)
      }
    }

    const allBinParams = mapBinnedDimensions(chartSpec.dimensions)
    chart.binParams(allBinParams)
  },

  /** @param {any} chart @param {any} diff */
ticks(chart, diff) {
    chart.xAxis().ticks(diff.ticks)
  },

  /** @param {any} chart @param {any} colInfo @param {any} param2 */
sortColumn(chart, colInfo, { dimensions, measures }) {
    chart.expireCache()

    // Only sort if sortColumn is defined and non-empty
    if (colInfo.sortColumn && !isEmpty(colInfo.sortColumn)) {
      const {
        sortColumn: {
          col: { name: sortColumnName } = {},
          label: sortColumnLabel,
          order
        } = {}
      } = colInfo

      // "countval", corresponding to # records, is always present as an option
      const shouldUpdateSortColumn =
        sortColumnName === "countval" ||
        isSortColumnPresent(sortColumnLabel, dimensions, measures)

      if (chart.group().order && shouldUpdateSortColumn) {
        chart.group().order(sortColumnName)
      }

      chart.ordering(order)
    } else {
      // If sortColumn is undefined or empty, sort by undefined to remove chart sorting
      chart.ordering(undefined)
    }
  },

  /** @param {any} chart @param {any} diff */
ordering(chart, diff) {
    chart.ordering(diff.sortColumn.order)
  },

  color() {
    return
  },

  /** @param {any} chart @param {any} diff */
colorDomain(chart, diff) {
    if (diff.colorDomain) {
      chart.colorDomain(diff.colorDomain)
    }
  },

  /** @param {any} chart @param {any} param1 */
filters(chart, { filters }) {
    if (!filters.length) {
      chart.filterAll()
    }
  },

  /** @param {any} chart @param {any} param1 */
rangeFilter(chart, { rangeFilter }) {
    if (!rangeFilter.length && typeof chart.rangeChart === "function") {
      chart.rangeChart().filterAll()
    }
  },

  /** @param {any} chart @param {any} param1 */
renderTableBorders(chart, { renderTableBorders }) {
    chart.borders(renderTableBorders)
  }
}
