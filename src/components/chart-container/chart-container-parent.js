// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import ChartContainer from "./chart-container"
import compose from "utils/compose"
import { connect } from "react-redux"
import connectToMapDServices from "utils/connect-to-mapd-services"
import { dissoc } from "ramda"
import filter from "ramda/src/filter"
import { onEditPath } from "utils/routerPath"
import { selectChartComponent } from "charts/components/registered-components"
import { updateSagaChart } from "actions/charts-action-creators"
import { isVegaChart } from "constants/charts"
import {
  vegaChartHasError,
  vegaChartSelectorsEmpty,
  vegaChartSelectorsLoading
} from "vega/utils/data-selection"
import { makeGetParameterValuesForChart } from "components/parameters/selectors"
import { getChartAddonOfType } from "chart-addons/chart-addon-registry"

const isSelectorUsable = (/** @param {any} selector */ (selector) =>
  selector.value && !selector.isError && !selector.inactive && !selector.loading)

/** @param {any} chart */
function selectChartStateForDCChart(chart) {
  return Object.assign({}, chart, {
    measures: filter(isSelectorUsable, chart.measures),
    dimensions: filter(isSelectorUsable, chart.dimensions)
  })
}

const removeStateFromDCChart = compose(
  dissoc("loading"),
  dissoc("hasError"),
  dissoc("dataError"),
  dissoc("dcFlag")
)

const areSelectorsLoading = (/** @param {any} chart */ (chart) =>
  chart.dimensions.concat(chart.measures).some((/** @param {any} selector */ (selector) => selector.loading)))

/** @param {any} geoJsonConfig */
function addGeoMetaIfChoropleth(geoJsonConfig) {
  return (/** @param {any} chart */ (chart) =>
    chart.type === "choropleth"
      ? Object.assign({}, chart, { geoJsonConfig })
      : chart)
}

/** @param {any} cid @param {any} param1 */
function hasDCError(cid, { render, redraw }) {
  return (
    (redraw.error && redraw.id === cid) || (render.error && render.id === cid)
  )
}

/** @param {any} chartSpec */
function requiredAttributes(chartSpec) {
  switch (chartSpec.type) {
    case "choropleth":
      return Boolean(chartSpec.geoJson)
    case "backendChoropleth":
      return true
    default:
      return true
  }
}

/** @param {any} dispatch */
export function mapDispatchToProps(dispatch) {
  return {
    dispatch,
    /** @param {any} id @param {any} update */
updateChart(id, update) {
      dispatch(updateSagaChart(id, update))
    }
  }
}

/** @param {any} state @param {any} props */
export function mapStateToProps(state, props) {
  const {
    chartEditor,
    connection,
    router,
    dc,
    dashboard: { id: dashboardId, selectedTabId: tabId }
  } = state
  const { cid, MapD, chart } = props
  const {
    location: { pathname }
  } = router

  const chartSpec = compose(
    addGeoMetaIfChoropleth(connection.geoJsonConfig),
    removeStateFromDCChart,
    selectChartStateForDCChart
  )(chart)

  // Vega integration - This branches several properties that control whether the
  // chart 'error message' should show (which could just be showing that you're
  // still missing some required selectors, not really an error)
  const vega = isVegaChart(chart.type)
  // Whether the chart has any 'error' in the data selection that means
  // it can't yet render - could be invalid selectors or just ones that
  // are empty and haven't yet been chosen
  const hasError = vega
    ? vegaChartHasError(chart)
    : Boolean(
        chart.hasError ||
          chart.dataError ||
          (hasDCError(cid, dc) && onEditPath(pathname))
      )
  // Whether no selectors at all are chosen (hasError can be false here)
  const areSelectorsEmpty = vega
    ? vegaChartSelectorsEmpty(chart)
    : chartSpec.dimensions.length + chartSpec.measures.length === 0

  let addon = undefined
  if (chart.addon) {
    const addonObj = state.chartAddons[chart.addon]
    const addonType = getChartAddonOfType(addonObj.type)

    addon = { addon: addonObj, addonType, id: chart.addon }
  }

  return {
    dcFlag: chart.dcFlag,
    // Vega integration
    areSelectorsLoading: vega
      ? vegaChartSelectorsLoading(chart)
      : areSelectorsLoading(chart),
    hasError,
    errorType: typeof chart.hasError === "string" ? chart.hasError : "",
    // Vega has its own GD error handling. Hngh.
    dataError: !vega && chart.dataError,
    chartSpec,
    baseCrossfilter: MapD.get("crossfilter"),
    crossfilter:
      chart.dataSource &&
      MapD.get("crossfilter").getCrossfilter(chart.dataSource, cid),
    loading: chart.loading,
    ChartComponent: selectChartComponent(chart.type),
    allChartsInitialized: dc.initialRender.done,
    areSelectorsEmpty,
    requiredAttributes: requiredAttributes(chartSpec),
    quickFilterNotchVisible: props.quickFilterNotchVisible,
    dashboardId,
    tabId,
    isEditingChart: chartEditor.editing,
    parameterValues: makeGetParameterValuesForChart(state)(cid),
    addon
  }
}

export default compose(
  connectToMapDServices,
  connect(mapStateToProps, mapDispatchToProps)
)(ChartContainer)
