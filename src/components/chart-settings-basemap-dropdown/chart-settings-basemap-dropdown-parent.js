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

/** @param {any} param0 @param {any} param1 */
export function mapStateToProps({ charts }, { chartId }) {
  const chart = charts[chartId]
  return {
    chartId,
    options: getAvailableBasemapsForChart(chart),
    basemap: chart && validBasemap(chart) ? chart.basemap : getDefaultBasemap()
  }
}

/** @param {any} dispatch @param {any} param1 */
export function mapDispatchToProps(dispatch, { chartId, chartType }) {
  return {
    /** @param {any} value @param {any} option */
updateBasemap(value, option) {
      if (chartType === "choropleth") {
        dispatch(updateChart(chartId, { basemap: option }))
      } else {
        dispatch(updateRasterChart(chartId, { basemap: option }))
      }
    }
  }
}

/** @param {any} param0 @param {any} param1 */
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

/** @param {any} props */
function BasemapDropdownWithPreview(props) {
  const [preview, setPreview] = useState(
    () => props.basemap || getDefaultBasemap()
  )
  const onOptionHover = /** @param {any} _index @param {any} item */
(_index, item) => setPreview(item)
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
