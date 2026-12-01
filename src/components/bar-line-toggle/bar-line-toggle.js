// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"
import cx from "classnames"

const BarLineToggle = (/** @param {any} param0 */ ({ setMarkType, markType }) => {
  const handleLeftClick = () => setMarkType("line")
  const handleRightClick = () => setMarkType("bar")
  return (
    <div className="bar-line-toggle" data-testid="bar-line-toggle">
      <span className="wrapper toggle toggle-left" onClick={handleLeftClick}>
        <span
          data-testid="line-toggle-button"
          className={cx("radio-button", "line", {
            checked: markType === "line" || !markType
          })}
        >
          <span className="label">Line</span>
        </span>
      </span>
      <span
        className={"wrapper toggle toggle-right"}
        onClick={handleRightClick}
      >
        <span
          data-testid="bar-toggle-button"
          className={cx("radio-button", "bar", { checked: markType === "bar" })}
        >
          <span className="label">Bar</span>
        </span>
      </span>
    </div>
  )
})

;/** @type {any} */(BarLineToggle).propTypes = {
  markType: PropTypes.string,
  setMarkType: PropTypes.func.isRequired
}

export default BarLineToggle
