// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { lensPath, view } from "ramda"
import { CHARTS } from "constants/charts"
import cx from "classnames"
import { MEASURE_NAME_ALIASES } from "constants/data-aliases"

/** @param {any} type @param {any} dimensionsLength */
export function getSelectorAlias(type, selector = {}, dimensionsLength) {
  if (/** @type {any} */(selector).selectorType === "dimensions") {
    if (/** @type {any} */(selector).value && type === "table") {
      return `Col ${/** @type {any} */(selector).index + 1}`
    } else if (view(lensPath([type, "minDimensions"]), CHARTS)) {
      return /** @type {any} */(selector).name
    }
  } else if (/** @type {any} */(selector).selectorType === "measures") {
    if (/** @type {any} */(selector).value && type === "table") {
      const index = /** @type {any} */(selector).index + dimensionsLength + 1
      return `Col ${index}`
    } else if (/** @type {any} */(selector).value && type === "line2") {
      const index = /** @type {any} */(selector).index + 1
      return `y axis ${index}`
    } else if (/** @type {any} */(selector).name && /** @type {any} */(MEASURE_NAME_ALIASES)[type]) {
      return /** @type {any} */(MEASURE_NAME_ALIASES)[type][/** @type {any} */(selector).name]
    }
  }
  return null
}

/** @param {any} param0 */
export function getSelectorPillStyles({
  chartType,
  isError,
  isOver,
  label,
  isRequired,
  name,
  inactive
}) {
  return cx("selector-pill", {
    "is-required": isRequired && !label,
    empty: !label,
    "is-error": isError,
    "is-over": isOver,
    "center-label": name && chartType !== "table" && !label,
    inactive
  })
}

export function getBinIntervalLabel(timeBin = "", extract = false) {
  switch (timeBin) {
    case "decade":
      return "10yr"
    case "quarter":
      return "qtr"
    case "year":
      return "1yr"
    case "month":
      return "mo"
    case "week":
      return "wk"
    case "day":
      return extract ? "dom" : "day"
    case "hour":
      return "hr"
    case "minute":
      return "min"
    case "second":
      return "sec"
    case "isodow":
      return "dow"
    default:
      return "auto"
  }
}
