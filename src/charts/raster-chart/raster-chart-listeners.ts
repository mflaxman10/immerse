// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import * as ChartActions from "actions/charts-action-creators"
import { setCurrentDataSourceByChartId } from "actions/dashboard-action-creators"
import { updateDashboardSaveState } from "actions/dashboard-save-state-action-creators"
import { colorDomainSetter, isMultiLayer } from "./raster-utils"
import { debounce } from "utils/helpers"
import {
  HOVER_DEBOUNCE_MS,
  MAP_UPDATE_DEBOUNCE
} from "constants/magic-variables"
import { mountAction } from "charts/utils/event-listeners"
import { saveLegendOpenState } from "./geoheat-actions"
import {
  updateColorLegend,
  createLabelUpdate,
  checkLayerVisibility,
  updateChartsBound,
  updateChartsZoom,
  deleteChartsPreviousBound
} from "./raster-chart-actions"
import { importableStore as store } from "store/importableStore"
import { CHART_REDRAW_ERROR, UPDATE_CHART } from "constants/action-types"
import action from "utils/redux/action"
import { setAppError } from "actions/app-action-creators"
import { isMapMoveCrossFilterPaused } from "services/ConnectorWithQueue"
import { throttle } from "lodash"
import { updateChart } from "actions/update-chart-action-creator"
import {
  handleLineDraw,
  removeParametersForShape
} from "charts/raster-chart/raster-chart-parameter-actions"
import { toggleLineDrawButtonDisabled } from "charts/raster-chart/cross-section/utils/toggle-line-draw-button-disabled"
import {
  setEndpointLabelsFromLines,
  setLineLabelData
} from "charts/utils/map-transect-draw"

function updateChartBounds(chartId: any, dcChart: any, mapZoomCenter: any) {
  const chart = (store as any).getState().charts[chartId]

  if (
    !chart ||
    !isMultiLayer(chart.type) ||
    chart.dcFlag !== dcChart.chartID()
  ) {
    // This can be triggered while we're still tearing down a previous
    // dashboard, and our sequential chartIds are likely to collide. Check the
    // dcFlag to make sure the chart that receives the update is the same
    // that triggered it.
    return
  }

  ;(store as any).dispatch(
    updateChartsBound(chartId, {
      mapZoomCenter
    })
  )
  // For Master layer view, we added a slider to adjust layer visibility based on zoom range
  // Thus, we listen zoom event on Master layer to update the layer visibility - "active" property
  // NOTE: Checking master layer is inside checkLayerVisibility because dcChart.getLayers() returns
  // empty array if all layers are not active
  ;(store as any).dispatch(checkLayerVisibility(chartId))
}

const movementCallback = (chartId: any, dcChart: any, mapZoomCenter: any) => {
  if (isMapMoveCrossFilterPaused(chartId)) {
    return
  }
  dcChart.hidePopup()
  if (chartId) {
    updateChartBounds(chartId, dcChart, mapZoomCenter)
  }
}
const zoomCallback = (chartId: any) => {
  ;(store as any).dispatch(deleteChartsPreviousBound(chartId))
}
const updateLinkedChartsZoom = throttle(
  (chartId, mapZoomCenter) => {
    if (chartId) {
      ;(store as any).dispatch(updateChartsZoom(chartId, mapZoomCenter))
    }
  },
  MAP_UPDATE_DEBOUNCE,
  { leading: false, trailing: true }
)

const setupListeners: any = ({ chartId, type }: any, dcChart: any) => {
  let lastRefresh: any = null
  dcChart.on("vegaSpec", (_chart: any, spec: any) => {
    const refresh = (store as any).getState().dashboard.streaming.last_request
    if (lastRefresh !== refresh) {
      lastRefresh = refresh
      spec.usermeta = spec.usermeta || {}
      spec.usermeta.clearCaches = true
    }
  })

  dcChart.on("setCustomContLegend", (_chart: any, event: any) => {
    ;(store as any).dispatch(
      updateColorLegend(chartId, { colorDomain: event.detail })
    )
    const layer = dcChart.getLayer(type)
    if (layer) {
      layer.setState(colorDomainSetter(event.detail))
    }
  })

  dcChart.legend().on("input.component", ({ domain, index = 0 }: any) => {
    ;(store as any).dispatch(
      updateColorLegend(chartId, { colorDomain: domain }, index)
    )
    // automatically lock color legend when min/max input changes
    ;(store as any).dispatch(
      updateColorLegend(chartId, { legendLocked: true }, index)
    )
  })

  dcChart.on("clearCustomContLegend", () => {
    ;(store as any).dispatch(updateColorLegend(chartId, { colorDomain: null }))
    const layer = dcChart.getLayer(type)
    if (layer) {
      layer.setState(colorDomainSetter("auto"))
    }
  })

  dcChart.on("dataError", (_chart: any, error: any) => {
    ;(store as any).dispatch(
      action(CHART_REDRAW_ERROR, {
        error,
        id: chartId
      })
    )

    // Why both `chartRedrawError` and `setChartHasError`? Read on.
    ;(store as any).dispatch(setAppError(CHART_REDRAW_ERROR, error))
    //
    // `chartRedrawError` sets an `error` and `id` in state.dc.redraw while `setChartHasError`
    // sets `hasError` on a single chart in state.charts[]. `chartRedrawError` has a side effect
    // of triggering the error modal (among other possible side effects).
    //
    // `setChartHasError` prevents `createGeoHeatChart` from being called again in createRasterComponent
    // (src/charts/raster-chart/raster-chart-component) if it errors out the first time (see
    // `this.props.hasError` logic in `componentDidMount`).
    //
    // This is the async raster chart version of something similar we're doing in createChartComponent
    // (src/charts/components/create-chart-component)
    ;(store as any).dispatch(ChartActions.setChartHasError(chartId, error))
  })

  dcChart.on(
    "filtered",
    async (_chart: any, _filter: any, areFiltersInverse: any) => {
      // Stopgap, lines can be inadventently cleared
      // by filterAll. Ideally lines shouldn't be affected by filter events at all,
      // but at least keep the button state in sync with it.
      toggleLineDrawButtonDisabled(chartId, dcChart.filters())
      setEndpointLabelsFromLines(dcChart)

      const filters = [
        ...dcChart.filters().filter((f: any) => f.type !== "LatLonPolyLine")
      ]
      await (store as any).dispatch(setCurrentDataSourceByChartId(chartId))
      await (store as any).dispatch(
        updateChart(chartId, { filters, areFiltersInverse })
      )
      await (store as any).dispatch(updateDashboardSaveState())
    }
  )

  dcChart.legend().on("open.component", (index = 0) => {
    // layer legend open/collapse event in stacked legend only. It should
    // expect legend index which corresponds to layer index
    const legend = dcChart.getLayers()[index].getState().encoding.color.legend
    if (legend) {
      ;(store as any).dispatch(saveLegendOpenState(chartId, index, legend.open))
    }
  })

  dcChart.legend().on("toggle.component", () => {
    // chart legend open/collapse event
    const legend = dcChart.legend()
    if (legend) {
      dcChart.legendOpen(legend.state.open)
      ;(store as any).dispatch(
        saveLegendOpenState(chartId, null, legend.state.open)
      )
    }
  })

  dcChart.legend().on("lock.component", ({ index = 0 }) => {
    const layer = dcChart.getLayers()[index]
    if (layer) {
      const legend = layer.getState().encoding.color.legend
      if (legend) {
        ;(store as any).dispatch(
          updateColorLegend(chartId, { legendLocked: legend.locked }, index)
        )

        if (legend.locked === false) {
          ;(store as any).dispatch(
            updateColorLegend(chartId, { colorDomain: null }, index)
          )
        }
      }
    }
  })

  const getMapZoomCenter = () => {
    const { _ne, _sw } = dcChart.map().getBounds()
    return {
      zoom: dcChart.map().getZoom(),
      center: dcChart.map().getCenter(),
      bounds: {
        lonMin: _sw.lng,
        lonMax: _ne.lng,
        latMin: _sw.lat,
        latMax: _ne.lat
      }
    }
  }

  if (type !== "geoheat") {
    // bool to avoid race condition between showing & hiding popup
    let dragging = false
    let userHasMousedOut = false
    const debouncedGetClosestResults = debounce((event: any) => {
      if (dragging) {
        return
      }

      const chart = (store as any).getState().charts[chartId]
      // sends hit testing request only if popup is enabled
      const enableHitTesting =
        chart && chart.currentLayer && chart.currentLayer === "master"
          ? chart.layers.some((layer: any) => layer.popupEnabled)
          : chart.popupEnabled
      if (enableHitTesting) {
        dcChart.getClosestResult(event.point, (...args: any[]) => {
          if (!userHasMousedOut) {
            dcChart.hidePopup()
            dcChart.displayPopup(...args)
          }
        })
      }
    }, HOVER_DEBOUNCE_MS)

    dcChart.map().on("mousedown", () => {
      dragging = true
    })

    dcChart.map().on("mouseup", () => {
      dragging = false
    })

    dcChart.map().on("mousemove", (e: any) => {
      if (type === "backendScatter" && e.point.x <= 3) {
        userHasMousedOut = true
        dcChart.hidePopup()
      } else {
        userHasMousedOut = false
        debouncedGetClosestResults(e)
      }
    })

    dcChart.map().on("mouseout", (e: any) => {
      if (
        e.originalEvent.relatedTarget &&
        e.originalEvent.relatedTarget.className === "map-popup-box-new"
      ) {
        userHasMousedOut = true
      } else {
        dcChart.hidePopup()
        userHasMousedOut = false
      }
    })

    dcChart.map().on("move", () => {
      const mapZoomCenter = getMapZoomCenter()
      movementCallback(chartId, dcChart, mapZoomCenter)
    })
  }

  if (type === "backendScatter") {
    mountAction("xLabel", (_chart: any, _id: any, label: any) =>
      (store as any).dispatch(createLabelUpdate(chartId, 0, label))
    )({ id: chartId }, dcChart)
    mountAction("yLabel", (_chart: any, _id: any, label: any) =>
      (store as any).dispatch(createLabelUpdate(chartId, 1, label))
    )({ id: chartId }, dcChart)
  } else {
    dcChart.map().on("moveend", () => {
      if (chartId) {
        // Get the map view state deets now and pass as argument instead of grabbing from state later
        // state updates are happening async and could be out of date.
        const mapZoomCenter = getMapZoomCenter()

        // Update chart bounds on move end but then throttled update linked charts
        updateChartBounds(chartId, dcChart, mapZoomCenter)

        // Cancel any zoom setting we already have going on
        // This prevents most unexpected view state changes if we had
        // already called this from a previous moveend
        updateLinkedChartsZoom?.cancel?.()
        updateLinkedChartsZoom(chartId, mapZoomCenter)
      }
    })
  }
  if (dcChart) {
    dcChart.onDrawEvent(["lasso:shape:create"], (e: any) => {
      if (e.shape && e.shape.toJSON().type === "LatLonPolyLine") {
        ;(store as any).dispatch(handleLineDraw(chartId, e.shape))

        const filters = dcChart.filter()
        ;(toggleLineDrawButtonDisabled as any)(chartId, filters)
        ;(store as any).dispatch({
          type: UPDATE_CHART,
          chartId,
          payload: {
            crossSectionLines: [e.shape.toJSON()]
          }
        })

        setEndpointLabelsFromLines(dcChart)
      }
    })

    dcChart.onDrawEvent(["lasso:shape:edits:end"], (e: any) => {
      const line = e.shapes.find(
        (s: any) => s.toJSON().type === "LatLonPolyLine"
      )

      if (line) {
        const filters = dcChart.filter()

        ;(store as any).dispatch({
          type: UPDATE_CHART,
          chartId,
          payload: {
            crossSectionLines: [line]
          }
        })
        ;(toggleLineDrawButtonDisabled as any)(chartId, filters)

        if (line) {
          ;(store as any).dispatch(handleLineDraw(chartId, line))
        }
      }

      setEndpointLabelsFromLines(dcChart)
    })

    dcChart.onDrawEvent(["lasso:shape:edits:begin"], (e: any) => {
      // Clear out the old labels as soon as a line is being edited, else this can look laggy
      if (e.shapes.find((s: any) => s.toJSON().type === "LatLonPolyLine")) {
        setLineLabelData(dcChart, [])
      }
    })

    dcChart.onDrawEvent(["lasso:shape:destroy"], (e: any) => {
      if (e.shape && e.shape.toJSON().type === "LatLonPolyLine") {
        ;(store as any).dispatch(removeParametersForShape(chartId, e.shape))

        const filters = dcChart.filter()
        ;(toggleLineDrawButtonDisabled as any)(chartId, filters)
        ;(store as any).dispatch({
          type: UPDATE_CHART,
          chartId,
          payload: {
            crossSectionLines: []
          }
        })

        setEndpointLabelsFromLines(dcChart)
      }
    })

    dcChart.map().on("zoomstart", () => zoomCallback(chartId))
  }
}

export default setupListeners
