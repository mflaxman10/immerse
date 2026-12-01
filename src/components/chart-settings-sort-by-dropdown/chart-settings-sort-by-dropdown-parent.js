// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  createSortByOptions,
  setCorrectOrderingValue
} from "./chart-settings-sort-by-helpers"
import { lensPath, lensProp, set } from "ramda"
import ChartSettingsSortByDropdown from "./chart-settings-sort-by-dropdown"
import compose from "utils/compose"
import { connect } from "react-redux"
import PropTypes from "prop-types"
import setPropTypes from "utils/set-prop-types"
import { updateChart } from "actions/update-chart-action-creator"

const propTypes = {
  measures: PropTypes.array.isRequired,
  dimensions: PropTypes.array.isRequired,
  chartId: PropTypes.string.isRequired,
  sortColumn: PropTypes.object.isRequired
}

/** @param {any} param0 @param {any} param1 */
export function mapStateToProps({ charts }, { chartId }) {
  return {
    error: charts[chartId].hasError === "sort",
    currentSortValue: charts[chartId].sortColumn,
    currentOrderingValue: charts[chartId].sortColumn?.order
  }
}

/** @param {any} dispatch @param {any} param1 */
export function mapDispatchToProps(dispatch, { chartId, sortColumn }) {
  return {
    /** @param {any} updatedSortColumn */
updateOrderingValue(updatedSortColumn) {
      return () =>
        dispatch(updateChart(chartId, { sortColumn: updatedSortColumn }))
    },
    /** @param {any} sortColName @param {any} option */
updateSortByValue(sortColName, option) {
      const order = option.type === "A-Z" ? "asc" : "desc"
      const withOrder = set(lensProp("order"), order, sortColumn)
      const updatedSortColumn = set(
        lensPath(["col", "name"]),
        sortColName,
        withOrder
      )
      updatedSortColumn.label = option.label
      dispatch(updateChart(chartId, { sortColumn: updatedSortColumn }))
    }
  }
}

/** @param {any} currentProps @param {any} updateProps @param {any} param2 */
export function mergeProps(
  currentProps,
  updateProps,
  { measures, dimensions }
) {
  const { currentSortValue, currentOrderingValue, error } = currentProps
  const { updateSortByValue, updateOrderingValue } = updateProps

  const options = createSortByOptions(dimensions, measures)
  return {
    error,
    options,
    updateSortByValue,
    updateOrderingValue: updateOrderingValue(
      setCorrectOrderingValue(currentSortValue)
    ),
    currentSortValue,
    currentOrderingValue
  }
}

export default compose(
  setPropTypes(propTypes),
  connect(mapStateToProps, mapDispatchToProps, mergeProps)
)(ChartSettingsSortByDropdown)
