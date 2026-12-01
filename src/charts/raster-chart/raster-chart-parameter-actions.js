// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { Point2d } from "import-shims/heavyai-draw"
import {
  addParameterDefinition,
  removeParameterDefinition
} from "components/parameters/actions"
import {
  CoordinateIndex,
  ParameterTypes,
  CoordinateParameterShape
} from "components/parameters/parameters-types"
import { simpleSetParameterValue } from "components/parameters/actions/simple-action-wrappers"
import * as LatLonUtils from "vega/charts/raster/utils-latlon"
import { isGeoChart } from "./raster-utils"
import { ADD_CROSS_SECTION_LINE_SELECTION } from "charts/raster-chart/raster-chart-actions"

const convertMercatorVertToLatLon = /** @param {any} vert @param {any} shape */
(vert, shape) => {
  const copy = Point2d.clone(vert)
  Point2d.transformMat2d(copy, copy, shape.globalXform)
  LatLonUtils.conv900913To4326(copy, copy)

  return [...copy]
}

export const makeLineVertexParamName = /** @param {any} chartId @param {any} tabId @param {any} vertexIndex @param {any} coordIndex */
(
  chartId,
  tabId,
  vertexIndex,
  coordIndex
) =>
  `CHART-${chartId}_LINE-POINT-${vertexIndex}_COORD-${coordIndex}_TAB-${tabId}`

const addOrUpdateCoordinateParameter = /** @param {any} point @param {any} chartId @param {any} tabId @param {any} shape @param {any} vertexIndex @param {any} coordIndex */
(
  point,
  chartId,
  tabId,
  shape,
  vertexIndex,
  coordIndex
) => /** @param {any} dispatch @param {any} getState */
(dispatch, getState) => {
  const name = makeLineVertexParamName(chartId, tabId, vertexIndex, coordIndex)
  const parameterDefinitions = getState().parameters.definitions

  if (!parameterDefinitions[name]) {
    dispatch(
      addParameterDefinition({
        name,
        type: ParameterTypes.COORDINATE,
        defaultValue: point[coordIndex].toString(),
        parentChartId: chartId,
        parentChartTabId: tabId,
        shape,
        index: vertexIndex
      })
    )
  }

  dispatch(simpleSetParameterValue(name, point[coordIndex].toString()))
}

export const updateParametersFromShape = /** @param {any} chartId @param {any} shape @param {any} tabId */
(chartId, shape, tabId) => /** @param {any} dispatch @param {any} getState */
(
  dispatch,
  getState
) => {
  const parentChartTabId = tabId || getState().dashboard.selectedTabId

  shape.vertsRef.forEach(/** @param {any} vert @param {any} i */
(vert, i) => {
    const point = convertMercatorVertToLatLon(vert, shape)

    dispatch(
      addOrUpdateCoordinateParameter(
        point,
        chartId,
        parentChartTabId,
        CoordinateParameterShape.LAT_LON_POLY_LINE,
        i,
        CoordinateIndex.LON
      )
    )

    dispatch(
      addOrUpdateCoordinateParameter(
        point,
        chartId,
        parentChartTabId,
        CoordinateParameterShape.LAT_LON_POLY_LINE,
        i,
        CoordinateIndex.LAT
      )
    )
  })
}

export const removeParametersForShape = /** @param {any} chartId @param {any} shape @param {any} tabId */
(chartId, shape, tabId) => /** @param {any} dispatch @param {any} getState */
(
  dispatch,
  getState
) => {
  const parentChartTabId = tabId || getState().dashboard.selectedTabId

  const parameterDefinitions = getState().parameters.definitions
  Object.values(parameterDefinitions)
    .filter(
      (definition) =>
        definition.parentChartId === chartId &&
        definition.shape === CoordinateParameterShape.LAT_LON_POLY_LINE &&
        definition.parentChartTabId === parentChartTabId
    )
    .forEach((definition) => {
      dispatch(removeParameterDefinition(definition.name))
    })
}

export const handleLineDraw = /** @param {any} chartId @param {any} shape */
(chartId, shape) => /** @param {any} dispatch @param {any} getState */
(dispatch, getState) => {
  if (!isGeoChart(getState().charts[chartId]?.type)) {
    return
  }

  if (shape) {
    dispatch(updateParametersFromShape(chartId, shape))
  }
}

export const addCrossSectionLineSelection = /** @param {any} chartId @param {any} lineSelection */
(chartId, lineSelection) => ({
  type: ADD_CROSS_SECTION_LINE_SELECTION,
  chartId,
  lineSelection
})
