// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from "react"
import PropTypes from "prop-types"
import compose from "utils/compose"
import CustomSelector from "components/custom-selector/custom-selector"
import cx from "classnames"
import { NUM_BINS_FOR_TIME } from "constants/data-types"
import { TIME_SPANS } from "utils/time-helpers"

const isLineOrHistogram = (/** @param {any} chartType */ (chartType) =>
  chartType === "line" || chartType === "line2" || chartType === "histogram")

const currentValue = (/** @param {any} timeBin */ (timeBin) =>
  !timeBin || timeBin === "" || timeBin === "auto" ? "isodow" : timeBin)

const sortedTimeSpans = [...TIME_SPANS].sort(
  (a, b) => b.numSeconds - a.numSeconds
)

export const BINNING_INTERVAL_OPTIONS = [
  { value: "auto", label: "Auto" },
  ...sortedTimeSpans
]

export const EXTRACT_INTERVAL_OPTIONS = [
  { value: "year", label: "Year" },
  { value: "quarter", label: "Quarter" },
  { value: "month", label: "Month" },
  { value: "day", label: "Day of Month" },
  { value: "isodow", label: "Day of Week" },
  { value: "hour", label: "Hour" },
  { value: "minute", label: "Minute" }
]

/** @param {any} chartType */
function maxNumberOfRenderPoints(chartType) {
  switch (chartType) {
    case "table":
      return Infinity
    default:
      return NUM_BINS_FOR_TIME
  }
}

/** @param {any} start @param {any} end */
export function boundsToRangeSecs(start, end) {
  const ONE_SECOND_IN_MS = 1000
  return Math.abs((start.getTime() - end.getTime()) / ONE_SECOND_IN_MS)
}

/** @param {any} param0 */
export function createOptions({ binning, binBounds, chartType }) {
  if (binning) {
    if (binBounds[0] === null || binBounds[1] === null) {
      return []
    } else {
      const rangeInSeconds = boundsToRangeSecs(...binBounds)
      return BINNING_INTERVAL_OPTIONS.filter(({ numSeconds }) => {
        const overMax =
          rangeInSeconds / numSeconds > maxNumberOfRenderPoints(chartType)
        const underMin = rangeInSeconds / numSeconds < 2
        if (isLineOrHistogram(chartType)) {
          return !(overMax || underMin)
        } else {
          return !overMax
        }
      })
    }
  } else {
    return EXTRACT_INTERVAL_OPTIONS
  }
}

const withToggleState = (/** @param {any} Component */ (Component) => (/** @param {any} props */ (props) => {
  const [binning, toggle] = useState(() => !props.dimension.extract)
  const onBinningClick = () => {
    const options = createOptions({ ...props, binning: true })
    const interval = options
      .map((d) => d.value)
      .reduce((p, c) => (p === "day" ? p : c))
    props.updateBinInterval(interval)
    toggle(true)
  }
  const onExtractClick = () => {
    const selectedTimeBin = props.dimension && props.dimension.timeBin
    const timeBinIsValidExtract =
      selectedTimeBin &&
      EXTRACT_INTERVAL_OPTIONS.some(
        (extractOption) => extractOption.value === props.dimension.timeBin
      )
    const timeBin =
      selectedTimeBin && timeBinIsValidExtract ? selectedTimeBin : "isodow"
    props.updateExtractInterval(timeBin)
    toggle(false)
  }
  return (
    <Component
      {...props}
      binning={binning}
      toggle={toggle}
      onBinningClick={onBinningClick}
      onExtractClick={onExtractClick}
    />
  )
}))

const propsMapper = (/** @param {any} props */ (props) => ({
  allowsExtract: !isLineOrHistogram(props.chartType),
  onChange: props.binning
    ? props.updateBinInterval
    : props.updateExtractInterval,
  options: createOptions(props),
  currentValue: currentValue(props.timeBinInputVal),
  ...props
}))

DimensionTimeBinSettings.propTypes = {
  allowsExtract: PropTypes.bool.isRequired,
  binning: PropTypes.bool.isRequired,
  currentValue: PropTypes.string.isRequired,
  onBinningClick: PropTypes.func.isRequired,
  onChange: PropTypes.func.isRequired,
  onExtractClick: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string,
      value: PropTypes.string
    })
  ).isRequired
}

/** @param {any} props */
export function DimensionTimeBinSettings(props) {
  return (
    <div className="time-bin-settings-popover">
      <div className="button-group">
        <button
          className={cx("button", { active: props.binning })}
          data-testid="binning-switcher"
          onClick={props.onBinningClick}
        >
          {"Binning"}
        </button>
        <button
          className={cx("button", { active: !props.binning })}
          data-testid="extract-switcher"
          onClick={props.onExtractClick}
        >
          {"Extract"}
        </button>
      </div>
      <div className="header">
        {`${props.binning ? "Bin" : "Extract"} Unit`}
      </div>
      <div className="dropdown-container">
        <CustomSelector
          className="sort-by-dropdown"
          currentValue={props.currentValue}
          onChange={props.onChange}
          options={props.options}
        />
      </div>
    </div>
  )
}

const withPropsMapper = (/** @param {any} Component */ (Component) => (/** @param {any} props */ (props) => (
  <Component {...propsMapper(props)} />
)))

export default compose(
  withToggleState,
  withPropsMapper
)(DimensionTimeBinSettings)
