// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { CHARTS, GEO_MEASURE_CHARTS } from "constants/charts"
import {
  compose,
  cond,
  equals,
  filter,
  identity,
  ifElse,
  length,
  lensPath,
  lensProp,
  map,
  prop,
  set,
  T,
  view
} from "ramda"
import { ALL_TYPES } from "constants/data-types"

/** @param {any} param0 */
function isUsable({ value, inactive }) {
  return value && !inactive
}
function isBlocked() {
  return false
} // use to block certain measures
const numUsable = compose(length, filter(isUsable))
const isAllRow = compose(equals("*"), prop("value"))
/** @param {any} dimensions */
function isNotEmpty(dimensions) {
  return numUsable(dimensions) > 0
}

export const customMeasureCheck = () =>
  ifElse(
    ({ custom, value, inactive }) => custom && !inactive && !value,
    set(lensProp("isError"), true),
    identity
  )

export const countAllMeasureCheck = (/** @param {any} chartType */ (chartType) =>
  ifElse(
    ({ name, value }) =>
      /** @type {any} */(GEO_MEASURE_CHARTS)[chartType] &&
      value === "*" &&
      (name === "x" || name === "y"), // error if # records used as lon/lat measure
    set(lensProp("isError"), true),
    identity
  ))

/** @param {any} measure */
export function setErrorIfBlocked(measure) {
  return set(lensProp("isError"), isBlocked(measure), measure)
}

/** @param {any} condition @param {any} callback */
export function unlessSetErrorFalse(condition, callback) {
  return ifElse(condition, callback, set(lensProp("isError"), false))
}

export const maybeSetErrorIfBlocked = unlessSetErrorFalse(
  isUsable,
  setErrorIfBlocked
)

/** @param {any} dimensions */
export function tableMeasureCheck(dimensions) {
  return unlessSetErrorFalse(
    () => isNotEmpty(dimensions),
    maybeSetErrorIfBlocked
  )
}

/** @param {any} dimensions @param {any} chartType */
function allRowsCheck(dimensions, chartType) {
  return ifElse(
    (measure) =>
      isAllRow(measure) &&
      (chartType === "table" ||
        chartType === "pointmap" ||
        chartType === "backendScatter") &&
      !isNotEmpty(dimensions),
    set(lensProp("isError"), true),
    identity
  )
}

/** @param {any} chartType */
export function measureTypeAllowed(chartType) {
  const MEASURES = /** @type {any} */(CHARTS)[chartType].measures
  return (/** @param {any} measure */ (measure) => {
    const expectedMeasureTypes =
      view(
        lensPath(["0", "type"]),
        MEASURES.filter((/** @param {any} MEASURE */ (MEASURE) => MEASURE.name === measure.name))
      ) || ALL_TYPES

    const isAllowed = () => {
      if (measure.type === "STR" && (measure.is_array || !measure.is_dict)) {
        return false
      } else {
        return expectedMeasureTypes[measure.type]
      }
    }

    return typeof measure.type === "undefined" || isAllowed()
      ? measure
      : set(lensProp("isError"), true, measure)
  })
}

/** @param {any} chartType @param {any} dimensions */
export function maybeSetMeasureError(chartType, dimensions) {
  return compose(
    allRowsCheck(dimensions, chartType),
    customMeasureCheck(chartType),
    countAllMeasureCheck(chartType),
    cond([
      [({ custom }) => custom, identity],
      [() => chartType === "table", tableMeasureCheck(dimensions)],
      [T, compose(measureTypeAllowed(chartType), maybeSetErrorIfBlocked)]
    ])
  )
}

/*
  Accepts a collection of measures and returns a new collection with
  the appropriate isError property
*/
export default /** @param {any} chartType @param {any} dimensions */
(chartType, dimensions = []) =>
  map(maybeSetMeasureError(chartType, dimensions))
