// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  AUTOSUGGEST_ERROR,
  AUTOSUGGEST_REQUEST,
  AUTOSUGGEST_SUCCESS
} from "constants/action-types"

import createReducer from "utils/redux/create-reducer"

export const initialState = {
  error: false,
  loading: false,
  results: {}
}

const reducer = {
  /** @param {any} state @param {any} param1 */
[AUTOSUGGEST_ERROR](state, { error }) {
    return Object.assign({}, state, {
      error,
      loading: false
    })
  },

  /** @param {any} state */
[AUTOSUGGEST_REQUEST](state) {
    return Object.assign({}, state, {
      loading: true
    })
  },

  /** @param {any} state @param {any} param1 */
[AUTOSUGGEST_SUCCESS](state, { expression, results }) {
    return Object.assign({}, state, {
      error: false,
      loading: false,
      results: { [expression]: results }
    })
  }
}

export default createReducer(reducer, initialState)
