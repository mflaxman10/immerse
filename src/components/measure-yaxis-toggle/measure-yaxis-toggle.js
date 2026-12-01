// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"
import cx from "classnames"
import { Y_AXIS_ORIENTATIONS } from "constants/charts"

MeasureYAxisToggle.propTypes = {
  toggleYAxisOrientation: PropTypes.func.isRequired,
  yAxisOrientation: PropTypes.string
}

/** @param {any} param0 */
export function MeasureYAxisToggle({
  toggleYAxisOrientation,
  yAxisOrientation
}) {
  const handleLeftAxisClick = () =>
    toggleYAxisOrientation(Y_AXIS_ORIENTATIONS.LEFT)
  const handleRightAxisClick = () =>
    toggleYAxisOrientation(Y_AXIS_ORIENTATIONS.RIGHT)
  return (
    <div className="measure-yaxis-toggle">
      <span
        className="agg-type-wrapper y-axis-toggle y-axis-toggle-left"
        onClick={handleLeftAxisClick}
      >
        <span
          className={cx("radio-button-axis-toggle", "left-axis", {
            checked:
              yAxisOrientation === Y_AXIS_ORIENTATIONS.LEFT || !yAxisOrientation
          })}
        >
          <span className="label">Primary Axis</span>
        </span>
      </span>
      <span
        className={"agg-type-wrapper y-axis-toggle y-axis-toggle-right"}
        onClick={handleRightAxisClick}
      >
        <span
          className={cx("radio-button-axis-toggle", "right-axis", {
            checked: yAxisOrientation === Y_AXIS_ORIENTATIONS.RIGHT
          })}
        >
          <span className="label">Secondary Axis</span>
        </span>
      </span>
    </div>
  )
}

export default MeasureYAxisToggle
