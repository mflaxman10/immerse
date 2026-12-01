// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react"
import * as Line2Actions from "charts/combo/line-chart2/line2-action-creators"
import * as LineChartActions from "charts/line/line-chart-action-creators"
import * as ChartsActions from "actions/charts-action-creators"

export const useOnValueChangeWithCap = (id: any, updateChart: any) => {
  return useCallback(
    (value: any) => {
      updateChart(id, { cap: value })
    },
    [id, updateChart]
  )
}

export const useOnValueChangeWithShowNulls = (
  id: any,
  updateChart: any,
  showNullDimensions: any
) => {
  return useCallback(() => {
    const currentValue = showNullDimensions
    updateChart(id, { showNullDimensions: !currentValue })
  }, [id, updateChart, showNullDimensions])
}

export const useOnValueChangeWithShowNullMeasures = (
  id: any,
  updateChart: any,
  showNullMeasures: any
) => {
  return useCallback(() => {
    const currentValue = showNullMeasures
    updateChart(id, { showNullMeasures: !currentValue })
  }, [id, updateChart, showNullMeasures])
}

export const useOnValueChangeWithNullOrder = (id: any, updateChart: any) => {
  return useCallback(
    (value: any) => {
      updateChart(id, { nullsOrder: value })
    },
    [id, updateChart]
  )
}

export const useOnValueChangeWithShowAbsoluteValues = (
  id: any,
  updateChart: any,
  currentValue: any
) => {
  return useCallback(() => {
    updateChart(id, { showAbsoluteValues: !currentValue })
  }, [id, updateChart, currentValue])
}

export const useOnValueChangeWithPercentageView = (
  id: any,
  dispatch: any,
  percentageViewEnabled: any
) => {
  return useCallback(() => {
    const shouldBeOn = !percentageViewEnabled
    dispatch(ChartsActions.togglePercentageView(id, shouldBeOn))
  }, [id, dispatch, percentageViewEnabled])
}

export const useOnValueChangeWithChartStyle = (id: any, updateChart: any) => {
  return useCallback(
    (value: any) => {
      updateChart(id, { renderArea: value === "area" })
    },
    [id, updateChart]
  )
}

export const useOnValueChangeWithFormat = (id: any, dispatch: any) => {
  return useCallback(
    (measureIndex: any, format: any) => {
      dispatch(Line2Actions.changeMeasureFormat(id, measureIndex, format))

      dispatch(ChartsActions.changeMeasureFormat(id))
    },
    [id, dispatch]
  )
}

export const useOnMeasureValueChangeWithFormat = (id: any, dispatch: any) => {
  return useCallback(
    (format: any, measureIndex: any, formatType: any) => {
      dispatch(
        Line2Actions.changeMeasureFormat(id, measureIndex, format, formatType)
      )
      dispatch(ChartsActions.changeMeasureFormat(id))
    },
    [id, dispatch]
  )
}

export const useOnDimensionValueChangeWithFormat = (id: any, dispatch: any) => {
  return useCallback(
    (format: any, dimensionIndex: any) => {
      dispatch(Line2Actions.changeDimensionFormat(id, format, dimensionIndex))
      dispatch(ChartsActions.changeDimensionFormat(id))
    },
    [id, dispatch]
  )
}

export const useOnValueChangeWithDateFormat = (id: any, dispatch: any) => {
  return useCallback(
    (format: any, dimensionIndex: any) => {
      dispatch(Line2Actions.changeDimensionFormat(id, format, dimensionIndex))
      dispatch(ChartsActions.changeDimensionFormat(id))
    },
    [id, dispatch]
  )
}

export const useOnValueChangeWithRangeChart = (
  id: any,
  dispatch: any,
  rangeChartEnabled: any
) => {
  return useCallback(() => {
    const currentValue = rangeChartEnabled
    const newValue = typeof currentValue === "undefined" ? true : !currentValue
    if (newValue) {
      dispatch(LineChartActions.toggleRangeChartOn(id))
    } else {
      dispatch(LineChartActions.toggleRangeChartOff(id))
    }
  }, [id, dispatch, rangeChartEnabled])
}
