// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { getDataSourcesList } from "actions/tables-datasources-list-action-creators"
import { postParameterNotification } from "services/external-messenger-api/api/registerForParameterNotifications"

import {
  REMOVE_ALL_PARAMETER_VALUES,
  SET_PARAMETER_VALUE,
  REMOVE_PARAMETER_VALUE,
  SET_PARAMETER_DEFAULT,
  REMOVE_PARAMETER_DEFAULT,
  CLEAR_PARAMETER_VALUES,
  SET_PARAMETER_HIDE,
  RESET_PARAMETER_VALUES_FROM_SNAPSHOT
} from "../constants"

import {
  getParameterSetIdForSelectedTab,
  getParameterDefinitions
} from "../selectors"
import { ParameterTypes } from "components/parameters/parameters-types"
import { getCustomColumnMetadata } from "actions/selector-action-creators"

const handleValueChangeOfParam = (/** @param {any} name */ (name) => {
  return /** @param {any} dispatch @param {any} getState */ async (dispatch, getState) => {
    // okay, if we've changed the value of a parameter, we need to check in here.
    // if it's a table param, then we want to re-fetch the data sources list.
    const definitions = getParameterDefinitions(getState())

    if (/** @type {any} */(definitions)[name]?.type === ParameterTypes.TABLE) {
      dispatch(getDataSourcesList(setParameterValue))
    }

    // and post our parameter notification
    postParameterNotification()
  }
})

export const removeAllParameterValues = () => ({
  type: REMOVE_ALL_PARAMETER_VALUES
})

export const resetParameterValuesFromSnapshot = (/** @param {any} snapshot */ (snapshot) => ({
  type: RESET_PARAMETER_VALUES_FROM_SNAPSHOT,
  snapshot
}))

export const rawSetParameterValue = (/** @param {any} param0 */ ({
  name,
  value,
  columnMetadata,
  parameterSetId
}) => ({
  type: SET_PARAMETER_VALUE,
  payload: { name, value, columnMetadata, parameterSetId }
}))

export const setParameterHide = /** @param {any} name @param {any} hide @param {any} parameterSetId */
(name, hide, parameterSetId) => ({
  type: SET_PARAMETER_HIDE,
  name,
  hide,
  parameterSetId
})

export const setParameterHideInTab = /** @param {any} name @param {any} hide @param {any} parameterSetId */
(name, hide, parameterSetId) => /** @param {any} dispatch @param {any} getState */
(
  dispatch,
  getState
) =>
  dispatch(
    setParameterHide(
      name,
      hide,
      parameterSetId || getParameterSetIdForSelectedTab(getState())
    )
  )

const getMetadataForParameterValue = /** @param {any} value @param {any} name */
(value, name) => /** @param {any} dispatch @param {any} getState */
async (
  dispatch,
  getState
) => {
  const definitions = getParameterDefinitions(getState())

  return [
    ParameterTypes.CUSTOM_DIMENSION,
    ParameterTypes.CUSTOM_MEASURE,
    ParameterTypes.GLOBAL_DIMENSION,
    ParameterTypes.GLOBAL_MEASURE
  ].includes(/** @type {any} */(definitions)[name]?.type)
    ? await getCustomColumnMetadata(value, /** @type {any} */(definitions)[name].source, getState())
    : Promise.resolve(undefined)
}

/** @param {any} param0 */
export function setParameterValue({
  name,
  value,
  parameterSetId,
  shouldHandleValueChangeOfParam = true
}) {
  return /** @param {any} dispatch @param {any} getState */ async (dispatch, getState) => {
    if (!parameterSetId) {
      parameterSetId = getParameterSetIdForSelectedTab(getState())
    }

    const existingParameter = getState().parameters?.[name]?.[parameterSetId]
    const existingValue = existingParameter?.value

    if (existingParameter && existingValue === value) {
      return
    }

    const columnMetadata = await dispatch(
      getMetadataForParameterValue(value, name)
    )

    await dispatch(
      rawSetParameterValue({ name, value, columnMetadata, parameterSetId })
    )
    if (shouldHandleValueChangeOfParam) {
      await dispatch(handleValueChangeOfParam(name))
    }
  }
}

export const removeParameterValue = /** @param {any} name @param {any} parameterSetId */
(name, parameterSetId) => ({
  type: REMOVE_PARAMETER_VALUE,
  payload: { name, parameterSetId }
})

// As opposed to removeParameterValue, this only sets value properties to
// null instead of removing the entire value object from the set.
export const clearParameterValues = /** @param {any} name @param {any} parameterSetId */
(name, parameterSetId) => {
  return (/** @param {any} dispatch */ async (dispatch) => {
    await dispatch({
      type: CLEAR_PARAMETER_VALUES,
      payload: { name, parameterSetId }
    })
    await dispatch(handleValueChangeOfParam(name))
  })
}

export const setParameterDefault = (/** @param {any} param0 */ ({ name, defaultValue, parameterSetId }) => {
  return /** @param {any} dispatch @param {any} getState */ async (dispatch, getState) => {
    if (!parameterSetId) {
      parameterSetId = getParameterSetIdForSelectedTab(getState())
    }

    const columnMetadata = await dispatch(
      getMetadataForParameterValue(defaultValue, name)
    )

    await dispatch({
      type: SET_PARAMETER_DEFAULT,
      payload: {
        name,
        defaultValue,
        parameterSetId,
        defaultColumnMetadata: columnMetadata
      }
    })
    await dispatch(handleValueChangeOfParam(name))
  }
})

export const removeParameterDefault = /** @param {any} name @param {any} parameterSetId */
(name, parameterSetId) => ({
  type: REMOVE_PARAMETER_DEFAULT,
  payload: { name, parameterSetId }
})
