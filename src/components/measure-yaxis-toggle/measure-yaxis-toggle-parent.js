// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import compose from "utils/compose"
import { connect } from "react-redux"
import MeasureYAxisToggle from "./measure-yaxis-toggle"
import PropTypes from "prop-types"
import setPropTypes from "utils/set-prop-types"
import { Y_AXIS_ORIENTATIONS } from "constants/charts"

const propTypes = {
  chartId: PropTypes.string.isRequired,
  measureIndex: PropTypes.string.isRequired,
  toggleYAxisOrientation: PropTypes.func
}

/** @param {any} param0 @param {any} param1 */
export function mapStateToProps({ charts }, { chartId, measureIndex }) {
  const measure = charts[chartId].measures[measureIndex]
  return {
    chartType: charts[chartId].type,
    yAxisOrientation:
      (measure && measure.yAxisOrientation) || Y_AXIS_ORIENTATIONS.LEFT
  }
}

/** @param {any} dispatch */
export function mapDispatchToProps(dispatch) {
  return {
    dispatch
  }
}

/** @param {any} param0 @param {any} _ @param {any} param2 */
export function mergeProps(
  { chartType, yAxisOrientation },
  _,
  { measureIndex, toggleYAxisOrientation }
) {
  return {
    chartType,
    yAxisOrientation,
    toggleYAxisOrientation: (/** @param {any} orientation */ (orientation) => {
      toggleYAxisOrientation(measureIndex, orientation)
    })
  }
}

export default compose(
  setPropTypes(propTypes),
  connect(mapStateToProps, mapDispatchToProps, mergeProps)
)(MeasureYAxisToggle)
