// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  setDcChartAxisDomain,
  setElasticX,
  setElasticY,
  updateSelector
} from "actions/charts-action-creators"
import {
  setIsBinned,
  setNumOfBins
} from "reducers/charts/helpers/dimension-object-helpers"
import {
  toggleBinning,
  updateBinExtent,
  updateNumBins
} from "charts/line/line-chart-action-creators"
import { connect } from "react-redux"
import DimensionBinSettings from "./dimension-bin-settings"
import { MS_IN_SECONDS } from "constants/magic-variables"
import { TIME_UNITS } from "constants/data-types"
import { mergeR } from "utils/ramda-helpers"
import { setChartSpecificBinFilters } from "vega/actions/filter-action-creators-crossfilter-interop"
import { CHART_TYPES } from "constants/charts"
import { HEAT_DIMENSION_Y_AXIS_NAME } from "charts/heat/constants"

export interface MappedProps {
  dimensions: any
}
function mapStateToProps({ charts }: any, { chartId }: any): MappedProps {
  return {
    dimensions: charts[chartId].dimensions
  }
}

export interface MappedDispatch {
  updateIsBinned: () => void
  updateBinSlider: (binNumber: number) => void
  updateBinRangeSlider: (value: number | [number, number]) => void
  onFocus: () => void
  onBlur: () => void
}

export function mapDispatchToProps(
  dispatch: any,
  { chartId, chartType, index, dimension, setPropagation }: any
): MappedDispatch {
  const { isBinned, type } = dimension
  async function updateDimension(updater: any) {
    return dispatch(updateSelector(chartId, "dimensions", index, updater))
  }

  function shouldNumberToDate(value: any) {
    return type in TIME_UNITS ? new Date(value * MS_IN_SECONDS) : value
  }

  return {
    async updateIsBinned() {
      if (chartType === "line") {
        await dispatch(toggleBinning(chartId))
      } else {
        await updateDimension((setIsBinned as any)(!isBinned))
      }
      await dispatch(setChartSpecificBinFilters(chartId))
    },
    async updateBinSlider(value) {
      if (
        chartType === (CHART_TYPES as any).LINE ||
        chartType === (CHART_TYPES as any).HISTOGRAM
      ) {
        await dispatch(updateNumBins(chartId, value))
      } else {
        await updateDimension((setNumOfBins as any)(value))
      }
      await dispatch(setChartSpecificBinFilters(chartId))
    },
    async updateBinRangeSlider(value) {
      if (
        chartType === (CHART_TYPES as any).HEAT &&
        dimension.name === HEAT_DIMENSION_Y_AXIS_NAME
      ) {
        dispatch(setElasticY(chartId, false))
      } else {
        dispatch(setElasticX(chartId, false))
      }
      if (
        chartType === (CHART_TYPES as any).LINE ||
        chartType === (CHART_TYPES as any).HISTOGRAM
      ) {
        await dispatch(
          updateBinExtent(chartId, [
            shouldNumberToDate((value as any)[0]),
            shouldNumberToDate((value as any)[1])
          ])
        )
      } else {
        const lowVal = shouldNumberToDate((value as any)[0])
        const highVal = shouldNumberToDate((value as any)[1])
        await updateDimension(
          mergeR({
            currentLowValue: lowVal,
            currentHighValue: highVal,
            minMax: [lowVal, highVal],
            extentsSet: true
          })
        )
        if (chartType === (CHART_TYPES as any).HEAT) {
          await dispatch(
            setDcChartAxisDomain(
              chartId,
              dimension.name === HEAT_DIMENSION_Y_AXIS_NAME ? "y" : "x",
              value
            )
          )
        }
      }
      await dispatch(setChartSpecificBinFilters(chartId))
    },
    onFocus: () => setPropagation(() => false),
    onBlur: () => setPropagation(() => true)
  }
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(DimensionBinSettings)
