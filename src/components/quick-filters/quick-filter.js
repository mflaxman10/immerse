// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { connect, batch } from "react-redux"
import { debounce } from "lodash"
import {
  updateFilterByName,
  toggleQuickFilterVisibility,
  setQuickFilterOption,
  toggleFilterByName
} from "vega/actions/filter-action-creators"
import {
  getDistinctColumnValues,
  clearDistinctColumnValues
} from "actions/column-values-action-creators"
import { toggleQuickFiltersExpanded } from "actions/charts-action-creators"
import { simpleFilter } from "vega/constants/filter-types"
import { QuickFilterNotch } from "components/quick-filters/quick-filter-notch"
import { isRasterChart } from "charts/raster-chart/raster-utils"

const mapStateToProps = /** @param {any} param0 @param {any} param1 */
(
  { charts, columnValues, dashboard: { dataSources } },
  { chartId }
) => {
  const { quickFiltersExpanded, type } = charts[chartId]

  const overlayNotch = isRasterChart(type)

  return {
    dataSources,
    columnValuesByDataSource: columnValues,
    quickFiltersExpanded:
      quickFiltersExpanded === undefined ? true : quickFiltersExpanded,
    overlayNotch
  }
}

const mapDispatchToProps = (/** @param {any} dispatch */ (dispatch) => ({
  toggleFilterByName: /** @param {any} name @param {any} enabled */
(name, enabled) =>
    dispatch(toggleFilterByName(name, enabled)),
  // Ok. This sets the visibility of the top level enabled filter.
  toggleQuickFilterVisibility: (/** @param {any} name */ (name) => {
    dispatch(toggleQuickFilterVisibility(name))
  }),
  batchToggleQuickFilterVisibility: /** @param {any} names @param {any} visible */
(names, visible) => {
    batch(() =>
      names.forEach((/** @param {any} name */ (name) =>
        dispatch(toggleQuickFilterVisibility(name, visible)))
      )
    )
  },
  getDistinctColumnValues: debounce(({ filter }, searchTerm) => {
    dispatch(
      getDistinctColumnValues({
        dataSource: filter.dataSource,
        column: filter.dataExpression,
        searchTerm,
        excludeNulls: true
      })
    )
  }, 100),
  updateFilterValue: /** @param {any} param0 @param {any} newValue */
async (
    { name, filter: { table, dataSource, dataExpression, dataType } },
    newValue
  ) => {
    const newFilter = simpleFilter(
      table,
      dataSource,
      dataExpression,
      dataType,
      "=",
      newValue
    )
    await dispatch(updateFilterByName(name, newFilter))
    await dispatch(toggleFilterByName(name, true))
  },
  setQuickFilterOption: /** @param {any} name @param {any} value */
(name, value) =>
    dispatch(setQuickFilterOption(name, value)),
  clearDistinctColumnValues: /** @param {any} dataSource @param {any} column */
(dataSource, column) => {
    dispatch(clearDistinctColumnValues(dataSource, column))
  },
  toggleQuickFiltersExpanded: (/** @param {any} chartId */ (chartId) => () => {
    dispatch(toggleQuickFiltersExpanded(chartId))
  })
}))

const mergeProps = /** @param {any} stateProps @param {any} dispatchProps @param {any} ownProps */
(stateProps, dispatchProps, ownProps) => ({
  ...ownProps,
  ...stateProps,
  ...dispatchProps,
  toggleQuickFiltersExpanded: dispatchProps.toggleQuickFiltersExpanded(
    ownProps.chartId
  ),
  enabledFilters: ownProps.quickFiltersForChart
})

export default connect(
  mapStateToProps,
  mapDispatchToProps,
  mergeProps
)(QuickFilterNotch)
