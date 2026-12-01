// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  AUTOSUGGEST_ERROR,
  AUTOSUGGEST_REQUEST,
  AUTOSUGGEST_SUCCESS
} from "constants/action-types"

import action from "utils/redux/action"

// Arbitrary constant previously set to 20, increased to 500 after manual perf testing.
export const NUM_RESULTS = 500

/** @param {any} columnName @param {any} searchString @param {any} dataSource */
export function populateAutosuggest(columnName, searchString, dataSource) {
  return /** @param {any} dispatch @param {any} getState @param {any} services */ (dispatch, getState, services) => {
    const expression = columnName
    dispatch(action(AUTOSUGGEST_REQUEST))
    const dimension = services
      .get("crossfilter")
      .getCrossfilter(dataSource)
      .dimension(columnName)
      .order("val")
    if (searchString !== "") {
      dimension.selfFilter(`${columnName} ILIKE '${searchString}%'`)
    }
    const group = dimension.group().reduceCount()
    return group
      .topAsync(NUM_RESULTS, 0, null)
      .then((/** @param {any} results */ (results) =>
        dispatch(
          action(AUTOSUGGEST_SUCCESS, {
            expression,
            results: results.map((/** @param {any} item */ (item) => {
              return {
                value: item.key0,
                label: String(item.key0),
                key0: String(item.key0),
                val: item.val,
                count: item.val
              }
            }))
          })
        ))
      )
      .then(() => {
        dimension.dispose()
      })
      .catch((/** @param {any} error */ (error) => {
        dispatch(action(AUTOSUGGEST_ERROR, { error }))
      }))
  }
}
