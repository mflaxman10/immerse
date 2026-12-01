// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { has, identity, ifElse, isNil, lensProp, set } from "ramda"
import { CHARTS } from "../../../constants/charts"

export const setSelectorClear = (/** @param {any} param0 */ ({ multiSourceIndex, name }) => ({
  ...(!isNil(multiSourceIndex) && { multiSourceIndex }),
  ...(!isNil(name) && { name })
}))

export const setIsError = set(lensProp("isError"))
export const setIsRequired = set(lensProp("isRequired"))
export const setInactive = set(lensProp("inactive"), true)
export const setActive = set(lensProp("inactive"), false)
export const updateOriginIndex = (/** @param {any} i */ (i) => set(lensProp("originIndex"), i))

/** @param {any} selector @param {any} i */
export function maybeUpdateOriginIndex(selector, i) {
  return ifElse(has("originIndex"), updateOriginIndex(i), identity)(selector)
}

export const findSelectorInSelectorSetByName = /** @param {any} selectorSet @param {any} selector */
(selectorSet, selector) =>
  selectorSet.find((/** @param {any} defaultSelector */ (defaultSelector) => selector.name === defaultSelector.name))

export const updateSelectionsIsRequired = /** @param {any} selectorsType @param {any} chartType */
(selectorsType, chartType) => (/** @param {any} selectors */ (
  selectors
) =>
  selectors.map((/** @param {any} selector */ (selector) => {
    const matchingDefaultSelector = findSelectorInSelectorSetByName(
      /** @type {any} */(CHARTS)[chartType][selectorsType],
      selector
    )
    return matchingDefaultSelector && matchingDefaultSelector.required
      ? {
          ...selector,
          isRequired: matchingDefaultSelector.required
        }
      : { ...selector }
  })))
