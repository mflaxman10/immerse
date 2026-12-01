// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import * as timeLagSettingsConstants from "vega/constants/time-lag-settings-action-types"
import { getLayerIndex } from "vega/utils/data-selection"
import { ComboDataSelection } from "vega/constants/data-selection-types"

export default {
  [timeLagSettingsConstants.SET_CHART_TIME_LAG](
    state: any,
    { chartId, timeLagSettings }: any
  ) {
    return {
      ...state,
      [chartId]: {
        ...state[chartId],
        timeLagSettings
      }
    }
  },

  [timeLagSettingsConstants.CLEAR_CHART_TIME_LAG](
    state: any,
    { chartId }: any
  ) {
    return {
      ...state,
      [chartId]: {
        ...state[chartId],
        timeLagSettings: null
      }
    }
  },

  [timeLagSettingsConstants.LINK_BASE_MEASURE_TIME_LAG](
    state: any,
    { chartId, layerId, measureIndex, timeLagId }: any
  ) {
    const chart = state[chartId]
    const layerIndex = getLayerIndex(chart.dataSelections, layerId)

    chart.dataSelections[layerIndex].measures.size[
      measureIndex
    ].linkedTimeLagId = timeLagId

    return {
      ...state,
      [chartId]: {
        ...chart
      }
    }
  },

  [timeLagSettingsConstants.UNLINK_BASE_MEASURE_TIME_LAG](
    state: any,
    { chartId, layerId, measureIndex }: any
  ) {
    const chart = state[chartId]
    const layerIndex = getLayerIndex(chart.dataSelections, layerId)

    delete chart.dataSelections[layerIndex].measures.size[measureIndex]
      .linkedTimeLagId

    return {
      ...state,
      [chartId]: {
        ...chart
      }
    }
  },

  [timeLagSettingsConstants.SET_TIME_LAG_INTERVAL](
    state: any,
    { chartId, label, interval }: any
  ) {
    return {
      ...state,
      [chartId]: {
        ...state[chartId],
        timeLagSettings: {
          ...state[chartId].timeLagSettings,
          label,
          interval
        }
      }
    }
  },

  [timeLagSettingsConstants.SET_TIME_LAG_BINNED_TIME_UNIT](
    state: any,
    { chartId, binnedTimeUnit }: any
  ) {
    return {
      ...state,
      [chartId]: {
        ...state[chartId],
        timeLagSettings: {
          ...state[chartId].timeLagSettings,
          binnedTimeUnit
        }
      }
    }
  },

  [timeLagSettingsConstants.SET_TIME_LAG_MEASURE_MODE](
    state: any,
    { chartId, layerId, timeLagMeasureId, mode }: any
  ) {
    const dataSelections = Array.from(
      state[chartId].dataSelections
    ) as ComboDataSelection[]
    const layerIndex = getLayerIndex(dataSelections, layerId)

    const dataSelection = dataSelections[layerIndex] as any
    const measures = { ...dataSelection.measures }
    measures.size = Array.from(measures.size)

    const measureIndex = measures.size.findIndex(
      ({ id }: any) => id === timeLagMeasureId
    )

    measures.size[measureIndex] = {
      ...measures.size[measureIndex],
      mode
    }
    dataSelections[layerIndex] = {
      ...dataSelection,
      measures
    }
    return {
      ...state,
      [chartId]: {
        ...state[chartId],
        dataSelections
      }
    }
  }
}
