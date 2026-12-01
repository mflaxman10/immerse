// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  TABLES_TRANSACTION_ERROR,
  START_TABLES_REQUEST,
  ADD_TABLES_SUCCESS,
  ADD_TABLES_WITH_META_SUCCESS,
  CONFIRM_TABLES_TRANSACTION_ERROR,
  DROP_TABLE_SUCCESS,
  TRUNC_TABLE_SUCCESS,
  SET_TABLE_PICKER_SEARCH_VAL,
  SELECT_PREVIEW_TABLE,
  RESET_PREVIEW_TABLE
} from "constants/action-types"

import createReducer from "utils/redux/create-reducer"
import { getErrorMessageFromBackendError } from "utils/error-handling-helpers"

export const initialState = {
  list: [],
  listWithMeta: [],
  globalExpressions: [],
  loading: false,
  loaded: false,
  error: false,
  tablePickerState: {
    searchVal: "",
    selectedPreviewTable: {
      index: null,
      name: null
    }
  }
}

export const reducers = {
  [START_TABLES_REQUEST]: (/** @param {any} state */ (state) => ({
    ...state,
    loading: true
  })),

  [TABLES_TRANSACTION_ERROR]: /** @param {any} state @param {any} param1 */
(state, { error }) => ({
    ...state,
    loading: false,
    error: getErrorMessageFromBackendError(error)
  }),

  [ADD_TABLES_SUCCESS]: /** @param {any} state @param {any} param1 */
(state, { tables, globalExpressions }) => ({
    ...state,
    loading: false,
    loaded: true,
    error: false,
    list: tables,
    globalExpressions
  }),

  [ADD_TABLES_WITH_META_SUCCESS]: /** @param {any} state @param {any} param1 */
(state, { tablesWithMeta }) => ({
    ...state,
    loading: false,
    error: false,
    listWithMeta: tablesWithMeta
  }),

  [CONFIRM_TABLES_TRANSACTION_ERROR]: (/** @param {any} state */ (state) => ({
    ...state,
    error: false
  })),

  [DROP_TABLE_SUCCESS]: /** @param {any} state @param {any} param1 */
(state, { tableName }) => {
    const newTablesList = state.list.filter((/** @param {any} param0 */ ({ name }) => name !== tableName))
    return {
      ...state,
      loading: false,
      error: false,
      list: newTablesList
    }
  },

  [TRUNC_TABLE_SUCCESS]: (/** @param {any} state */ (state) => ({
    ...state,
    loading: false,
    error: false
  })),

  [SET_TABLE_PICKER_SEARCH_VAL]: /** @param {any} state @param {any} param1 */
(state, { payload }) => ({
    ...state,
    tablePickerState: {
      ...state.tablePickerState,
      searchVal: payload
    }
  }),

  [SELECT_PREVIEW_TABLE]: /** @param {any} state @param {any} param1 */
(state, { index, name }) => ({
    ...state,
    tablePickerState: {
      ...state.tablePickerState,
      selectedPreviewTable: {
        index,
        name
      }
    }
  }),

  [RESET_PREVIEW_TABLE]: (/** @param {any} state */ (state) => ({
    ...state,
    tablePickerState: {
      ...state.tablePickerState,
      selectedPreviewTable: { .../** @type {any} */(initialState).selectedPreviewTable }
    }
  }))
}

export default createReducer(reducers, initialState)
