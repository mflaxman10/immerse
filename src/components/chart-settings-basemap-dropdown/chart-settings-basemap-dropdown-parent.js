// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import ChartSettingsBasemapDropdown from "./chart-settings-basemap-dropdown"
import React, { useState } from "react"
import { connect } from "react-redux"
import { updateRasterChart } from "charts/raster-chart/raster-chart-actions"
import { updateChart } from "actions/update-chart-action-creator"
import {
  getAvailableBasemapsForChart,
  getDefaultBasemap,
  validBasemap
} from "charts/raster-chart/basemap"

export function mapStateToProps({ charts }, { chartId }) {
  const chart = charts[chartId]
  return {
    chartId,
    options: getAvailableBasemapsForChart(chart),
    basemap: chart && validBasemap(chart) ? chart.basemap : getDefaultBasemap()
  }
}

export function mapDispatchToProps(dispatch, { chartId, chartType }) {
  return {
    updateBasemap(value, option) {
      if (chartType === "choropleth") {
        dispatch(updateChart(chartId, { basemap: option }))
      } else {
        dispatch(updateRasterChart(chartId, { basemap: option }))
      }
    }
  }
}

export function mergeProps(
  { chartId, options, basemap, mapboxCustomStyles, offline },
  { updateBasemap }
) {
  return {
    chartId,
    options,
    basemap,
    mapboxCustomStyles,
    updateBasemap,
    offline
  }
}

function BasemapDropdownWithPreview(props) {
  const [preview, setPreview] = useState(
    () => props.basemap || getDefaultBasemap()
  )
  const onOptionHover = (_index, item) => setPreview(item)
  const onOptionOut = () => setPreview(props.basemap)
  return (
    <ChartSettingsBasemapDropdown
      {...props}
      preview={preview}
      setPreview={setPreview}
      onOptionHover={onOptionHover}
      onOptionOut={onOptionOut}
    />
  )
}

export default connect(
  mapStateToProps,
  mapDispatchToProps,
  mergeProps
)(BasemapDropdownWithPreview)
