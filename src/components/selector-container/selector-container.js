// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  ALL_NUMERICAL_TYPES,
  TEXT_AND_BOOL_TYPES,
  TIME_UNITS
} from "constants/data-types"
import {
  CUSTOM_DIMENSION_VALUE,
  CUSTOM_MEASURE_VALUE
} from "constants/magic-variables"
import React, { useState } from "react"
import PropTypes from "prop-types"
import compose from "utils/compose"
import cx from "classnames"
import { KEYCODE } from "constants/keycode"
import { CHART_TYPES } from "constants/charts"
import SelectorPillParent from "components/selector-pill/selector-pill-parent"
import SelectorPillWrapper from "components/selector-pill/selector-pill-wrapper"
import { selectorShape } from "constants/prop-types"
import { getFullColumnName } from "components/join-manager/utils"

/** @param {any} param0 */
function shouldStopAddingDimension({ option, chartType }) {
  return (
    [/** @type {any} */(CHART_TYPES).GEOHEAT, /** @type {any} */(CHART_TYPES).CONTOUR].includes(chartType) ||
    (!/** @type {any} */(ALL_NUMERICAL_TYPES)[option.type] && !/** @type {any} */(TIME_UNITS)[option.type])
  )
}

/** @param {any} param0 */
function shouldStopAddingMeasure({ option, hasActiveDimensions, chartType }) {
  if (chartType === "line2") {
    // line2 charts may have infinite number of measures
    return !hasActiveDimensions
  }
  // Dimensions not required if it's a backend choropleth/line chart, which is
  // auto aggregated by geometry tables row id. If it's one of these chart types
  // and the selected option is from a join, don't require a dimension to select
  // aggregation type.
  const isAutoAggregated =
    [/** @type {any} */(CHART_TYPES).BACKEND_CHOROPLETH, /** @type {any} */(CHART_TYPES).LINEMAP].includes(chartType) &&
    option.is_join
  return (
    chartType !== "number" &&
    (option.value === "*" ||
      (!hasActiveDimensions && !isAutoAggregated) ||
      Boolean(/** @type {any} */(TEXT_AND_BOOL_TYPES)[option.type]))
  )
}

/** @param {any} param0 */
function shouldStopEditingSelector({ option, ...props }) {
  if (props.type === "measure") {
    return shouldStopAddingMeasure({ option, ...props })
  } else if (props.type === "dimension") {
    return shouldStopAddingDimension({ option, ...props })
  }
  return false
}

export const withStateContainer = (/** @param {any} Component */ (Component) => (/** @param {any} props */ (props) => {
  const [editMode, setEditMode] = useState(false)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [showCustom, setShowCustom] = useState(false)
  const [showCustomBinSettings, setShowCustomBinSettings] = useState(false)
  const [isPropagate, setPropagation] = useState(true)
  const [isStopPropagate, setStopPropagation] = useState(false)

  const onOpenChange = (/** @param {any} open */ (open) => setIsDropdownOpen(open))
  const startEditingSelector = () => {
    if (props.dataSource) {
      setEditMode(true)
    }
  }
  const stopEditingSelector = () => {
    setEditMode(false)
    setIsDropdownOpen(false)
    setShowCustom(false)
  }
  const onKeyDown = (/** @param {any} e */ (e) => {
    if (isStopPropagate) {
      setStopPropagation(false)
    } else if (isPropagate) {
      switch (e.keyCode) {
        case KEYCODE.Enter:
          if (!isDropdownOpen) {
            e.preventDefault()
            setEditMode(false)
            setIsDropdownOpen(false)
            setShowCustom(false)
          }
          break
        case KEYCODE.Esc:
          e.preventDefault()
          setEditMode(false)
          setIsDropdownOpen(false)
          setShowCustom(false)
          break
        default:
          return
      }
    }
  })
  const showCustomSQLSelector = (/** @param {any} index */ (index) => {
    setIsDropdownOpen(false)
    setShowCustomBinSettings(false)
    setShowCustom(true)
    props.createNewCustomSQL(index)
  })
  const closeCustomSelector = () => {
    setIsDropdownOpen(true)
    setShowCustom(false)
  }
  const submitCustomDimension = () => {
    setEditMode(false)
    setIsDropdownOpen(false)
    setShowCustom(false)
  }
  const stopPropagation = () => setStopPropagation(true)

  return (
    <Component
      {...props}
      editMode={editMode}
      setEditMode={setEditMode}
      isDropdownOpen={isDropdownOpen}
      setIsDropdownOpen={setIsDropdownOpen}
      showCustom={showCustom}
      setShowCustom={setShowCustom}
      showCustomBinSettings={showCustomBinSettings}
      setShowCustomBinSettings={setShowCustomBinSettings}
      isPropagate={isPropagate}
      setPropagation={setPropagation}
      isStopPropagate={isStopPropagate}
      setStopPropagation={setStopPropagation}
      onOpenChange={onOpenChange}
      startEditingSelector={startEditingSelector}
      stopEditingSelector={stopEditingSelector}
      onKeyDown={onKeyDown}
      showCustomSQLSelector={showCustomSQLSelector}
      closeCustomSelector={closeCustomSelector}
      submitCustomDimension={submitCustomDimension}
      stopPropagation={stopPropagation}
    />
  )
}))

export const onValueChange = (/** @param {any} param0 */ ({ index, selector = {}, ...props }) => (/** @param {any} option */ (
  option
) => {
  if (option) {
    const newSelector = {
      ...option,
      value: getFullColumnName(option, "value"),
      custom: Boolean(option.sharedCustom || option.globalCustom)
    }
    if (option.sharedCustom) {
      newSelector.label = option.value
      props.stopEditingSelector()
    }
    if (option.globalCustom) {
      props.stopEditingSelector()
    }
    if (option.value === selector.value) {
      props.stopEditingSelector()
    } else if (
      option.value === CUSTOM_MEASURE_VALUE ||
      option.value === CUSTOM_DIMENSION_VALUE
    ) {
      props.showCustomSQLSelector(index)
    } else if (shouldStopEditingSelector({ option, ...props })) {
      props.addSelector(index, newSelector)
      props.stopEditingSelector()
    } else {
      props.addSelector(index, newSelector)
    }
  } else {
    props.removeSelector(index, selector)
  }
}))

SelectorContainer.propTypes = {
  chartId: PropTypes.string.isRequired,
  chartType: PropTypes.string.isRequired,
  editMode: PropTypes.bool.isRequired,
  index: PropTypes.number.isRequired,
  multiSourceIndex: PropTypes.number,
  selector: selectorShape.isRequired,
  type: PropTypes.oneOf(["measure", "dimension", "postFilter"]).isRequired
}

/** @param {any} props */
export function SelectorContainer(props) {
  return (
    <SelectorPillWrapper
      chartId={props.chartId}
      chartType={props.chartType}
      editMode={props.editMode}
      index={props.index}
      selector={props.selector}
      selectorType={`${props.type}s`}
    >
      <SelectorPillContent {...props} />
    </SelectorPillWrapper>
  )
}

SelectorPillContent.propTypes = {
  addCustomDimension: PropTypes.func,
  addCustomMeasure: PropTypes.func,
  addCustomPostFilter: PropTypes.func,
  chartId: PropTypes.string.isRequired,
  closeCustomSelector: PropTypes.func.isRequired,
  dataSource: PropTypes.string,
  editMode: PropTypes.bool.isRequired,
  index: PropTypes.number.isRequired,
  isDropdownOpen: PropTypes.bool,
  isGroupBy: PropTypes.bool,
  loading: PropTypes.bool,
  multiSourceIndex: PropTypes.number,
  onKeyDown: PropTypes.func,
  onOpenChange: PropTypes.func.isRequired,
  onValueChange: PropTypes.func.isRequired,
  Popover: PropTypes.elementType.isRequired,
  removeSelector: PropTypes.func.isRequired,
  selector: selectorShape.isRequired,
  setPropagation: PropTypes.func.isRequired,
  showCustom: PropTypes.bool.isRequired,
  showCustomBinSettings: PropTypes.bool.isRequired,
  showCustomSQLSelector: PropTypes.func.isRequired,
  startEditingSelector: PropTypes.func.isRequired,
  stopEditingSelector: PropTypes.func.isRequired,
  stopPropagation: PropTypes.func,
  submitCustomDimension: PropTypes.func.isRequired,
  type: PropTypes.oneOf(["measure", "dimension", "postFilter"]).isRequired
}

/** @param {any} param0 */
export function SelectorPillContent({ Popover, ...props }) {
  if (props.editMode || props.loading) {
    return (
      <Popover
        addCustomDimension={props.addCustomDimension}
        addCustomMeasure={props.addCustomMeasure}
        addCustomPostFilter={props.addCustomPostFilter}
        chartId={props.chartId}
        closeCustomSelector={props.closeCustomSelector}
        dataSource={props.dataSource}
        index={props.index}
        isDropdownOpen={props.isDropdownOpen}
        loading={props.loading}
        multiSourceIndex={props.multiSourceIndex}
        onKeyDown={props.onKeyDown}
        onOpenChange={props.onOpenChange}
        onValueChange={props.onValueChange}
        removeSelector={props.removeSelector}
        selector={props.selector}
        setPropagation={props.setPropagation}
        showCustom={props.showCustom}
        showCustomBinSettings={props.showCustomBinSettings}
        showCustomSQLSelector={props.showCustomSQLSelector}
        stopEditingSelector={props.stopEditingSelector}
        stopPropagation={props.stopPropagation}
        submitCustomDimension={props.submitCustomDimension}
        editParameterizedCustomSql={props.editParameterizedCustomSql}
      />
    )
  } else if (
    props.selector.name ||
    props.selector.value ||
    props.selector.custom
  ) {
    return (
      <SelectorPillParent
        chartId={props.chartId}
        dataSource={props.dataSource}
        index={props.index}
        openSelectorPopover={props.startEditingSelector}
        removeSelector={props.removeSelector}
        selector={props.selector}
        selectorIsDisabled={props.selector.inactive}
        selectorType={`${props.type}s`}
        editParameterizedCustomSql={props.editParameterizedCustomSql}
        {...props.selector}
      />
    )
  } else {
    return (
      <div
        className={cx("add-btn-wrap", {
          "is-required": props.selector.isRequired,
          inactive: !props.dataSource || props.selector.inactive
        })}
      >
        <button
          className={cx("button add-btn", {
            inactive: !props.dataSource || props.selector.inactive
          })}
          id={`${props.type}-add-${props.chartId || 0}`}
          onClick={props.startEditingSelector}
        >
          {`+ add ${props.type}`}
        </button>
      </div>
    )
  }
}

const withOnValueChange = (/** @param {any} Component */ (Component) => (/** @param {any} props */ (props) => (
  <Component {...props} onValueChange={onValueChange(props)} />
)))

export default compose(withStateContainer, withOnValueChange)(SelectorContainer)
