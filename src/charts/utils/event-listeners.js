// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { setCurrentDataSourceByChartId } from "actions/dashboard-action-creators"
import { updateDashboardSaveState } from "actions/dashboard-save-state-action-creators"
import {
  setElasticX,
  setElasticY,
  updateBinBoundsVal,
  updateMeasureDomains,
  updateTimeBinInputVal
} from "actions/charts-action-creators"
import { updateChart } from "actions/update-chart-action-creator"
import {
  syncBinInterval,
  xAxisDomainDimensionUpdate
} from "charts/line/line-chart-action-creators"
import { importableStore as store } from "store/importableStore"
import { updateColorLegend } from "../raster-chart/raster-chart-actions"
import {
  updateSelectorAction,
  getHeatDimensionBinningAsync
} from "actions/selector-action-creators"
import {
  customCategoricalColor,
  isD3ChartWithCategoricalColoring
} from "reducers/charts/helpers/color-helpers"

// ------------------ D3 Event Listeners -----------------------

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function filteredListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.on(eventEmitterName, /** @param {any} chart @param {any} filter @param {any} areFiltersInverse */
(chart, filter, areFiltersInverse) => {
    let action = null
    const filters = dcChart.filters().slice(0)
    if (dcChart.range && dcChart.range()) {
      const rangeFilter = dcChart.range().filters().slice(0)
      action = updateChart(id, {
        filters,
        areFiltersInverse,
        rangeFilter,
        userGenerated: true
      })
    } else {
      action = updateChart(id, {
        filters,
        areFiltersInverse,
        userGenerated: true
      })
    }
    dispatch(setCurrentDataSourceByChartId(id))
    dispatch(action)
    dispatch(updateDashboardSaveState())
  })
}

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function binEventListenerForLine(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.on(eventEmitterName, /** @param {any} chart @param {any} timeBinInputVal */
(chart, timeBinInputVal) => {
    dispatch(syncBinInterval(id, timeBinInputVal))
  })
}

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function binEventListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.on(eventEmitterName, /** @param {any} chart @param {any} timeBinInputVal */
(chart, timeBinInputVal) => {
    const action = updateTimeBinInputVal(id, 0, timeBinInputVal)
    dispatch(action)
  })
}

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function sortEventListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.on(eventEmitterName, /** @param {any} chart @param {any} sortColumn */
(chart, sortColumn) => {
    const action = updateChart(id, { sortColumn })
    dispatch(action)
  })
}

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function alignEventListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.on(eventEmitterName, /** @param {any} chart @param {any} columnAlignments */
(chart, columnAlignments) => {
    const action = updateChart(id, { columnAlignments })
    dispatch(action)
  })
}

/** @param {any} param0 @param {any} dcChart */
export function dataFetchListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("dataFetch", () => {
    dispatch(updateChart(id, { loading: true }))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function dataErrorListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("dataError", () => {
    dispatch(updateChart(id, { loading: false }))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function postRedrawListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("postRedraw", () => {
    dispatch(updateChart(id, { loading: false }))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function setCustomContLegendListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) {
  dcChart.on("setCustomContLegend", /** @param {any} chart @param {any} event */
(chart, event) => {
    dispatch(updateColorLegend(id, { colorDomain: event.detail }))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function updateBinBoundsListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) {
  dcChart.on("updateBinBounds", /** @param {any} chart @param {any} bounds */
(chart, bounds) => {
    dispatch(updateBinBoundsVal(id, 0, bounds))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function clearCustomContLegendListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) {
  dcChart.on("clearCustomContLegend", () => {
    dispatch(updateColorLegend(id, { colorDomain: null }))
  })
}

/** @param {any} param0 @param {any} dcChart */
export function preDataListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("preData", /** @param {any} chart @param {any} domains */
(chart, domains) => {
    dispatch(updateMeasureDomains(id, domains))
  })
}

/** @param {any} labelEvent @param {any} selectorType @param {any} index @param {any} setValue */
export function createLabelUpdateFunction(
  labelEvent,
  selectorType,
  index,
  setValue
) {
  return /** @param {any} param0 @param {any} dcChart */ ({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) => {
    dcChart.on(labelEvent, /** @param {any} chart @param {any} label */
(chart, label) => {
      dispatch(updateSelectorAction(id, selectorType, index, setValue(label)))
    })
  }
}

/** @param {any} param0 @param {any} dcChart */
export function elasticYListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("elasticY", (/** @param {any} chart */ (chart) => {
    dispatch(setElasticY(id, chart.elasticY()))
  }))
}

/** @param {any} param0 @param {any} dcChart */
export function elasticXListener({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) {
  dcChart.on("elasticX", (/** @param {any} chart */ (chart) => {
    dispatch(setElasticX(id, chart.elasticX()))
  }))
}

export const heatElasticXListener = /** @param {any} param0 @param {any} dcChart */
(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) => {
  dcChart.on("elasticX", (/** @param {any} chart */ (chart) => {
    const { charts } = /** @type {any} */(store).getState()
    const { type: chartType, dimensions, elasticX } = charts[id]
    if (!elasticX) {
      dispatch(
        getHeatDimensionBinningAsync(id, chartType, 0, dimensions[0], chart)
      ).then(() => {
        dispatch(setElasticX(id, chart.elasticX()))
      })
    } else {
      dispatch(setElasticX(id, chart.elasticX()))
    }
  }))
}

export const heatElasticYListener = /** @param {any} param0 @param {any} dcChart */
(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) => {
  dcChart.on("elasticY", (/** @param {any} chart */ (chart) => {
    const { charts } = /** @type {any} */(store).getState()
    const { type: chartType, dimensions, elasticY } = charts[id]
    if (!elasticY) {
      dispatch(
        getHeatDimensionBinningAsync(id, chartType, 1, dimensions[1], chart)
      ).then(() => {
        dispatch(setElasticY(id, chart.elasticY()))
      })
    } else {
      dispatch(setElasticY(id, chart.elasticY()))
    }
  }))
}

/** @param {any} axisDomain @param {any} selectorType @param {any} selectorIndex @param {any} createSetter */
export function createAxisDomainUpdateFunction(
  axisDomain,
  selectorType,
  selectorIndex,
  createSetter
) {
  return /** @param {any} param0 @param {any} dcChart */ ({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) => {
    dcChart.on(axisDomain, /** @param {any} chart @param {any} domain */
(chart, domain) => {
      dispatch({
        type: "UPDATE_SELECTOR",
        chartId: id,
        selectorType,
        selectorIndex,
        setter: createSetter(domain)
      })
    })
  }
}

/** @param {any} param0 @param {any} dcChart */
export function xAxisDomainListener(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart
) {
  dcChart.on("xDomain", /** @param {any} chart @param {any} domain */
(chart, domain) => {
    dispatch(xAxisDomainDimensionUpdate(id, domain))
  })
}

/** @param {any} event @param {any} action */
export function mountAction(event, action) {
  return /** @param {any} param0 @param {any} dcChart */ ({ id }, dcChart) => {
    dcChart.on(event, (/** @param {any} chart */ (chart, ...data) => {
      action(chart, id, ...data)
    }))
  }
}

/** @param {any} events */
export function createD3CustomDomainRangeUpdateListener(events) {
  return /** @param {any} param0 @param {any} dcChart */ ({ id, dispatch = /** @type {any} */(store).dispatch }, dcChart) => {
    for (const event of events) {
      dcChart.on(event, () => {
        const state = /** @type {any} */(store).getState()
        const chart = state.charts[id]
        const dimension = chart?.dimensions[0]

        // set up chart.color object for palette mappings if we have a d3 chart
        // with categorical coloring and no palette mapping applied
        if (
          isD3ChartWithCategoricalColoring(chart) &&
          !chart?.color?.paletteMappingId
        ) {
          dispatch(
            updateChart(id, {
              color: customCategoricalColor({
                value: dimension.value,
                categories: dcChart.customDomain() ?? [],
                type: dimension.type,
                hideOther: !chart.showAllOthers,
                initMinMax: dcChart.customDomain() ?? [],
                color: { color: chart.color },
                customRange: dcChart.customRange() ?? []
              })
            })
          )
        }
      })
    }
  }
}
// ------------------- MapBox Listeners ------------------------

/** @param {any} param0 @param {any} dcChart @param {any} eventEmitterName */
export function savePositionAndZoomOfMap(
  { id, dispatch = /** @type {any} */(store).dispatch },
  dcChart,
  eventEmitterName
) {
  dcChart.map().on(eventEmitterName, () => {
    if (id) {
      const { _ne, _sw } = dcChart.map().getBounds()
      dispatch(setCurrentDataSourceByChartId(id))
      dispatch(
        updateChart(id, {
          mapZoomCenter: {
            zoom: dcChart.map().getZoom(),
            center: dcChart.map().getCenter(),
            bounds: {
              lonMin: _sw.lng,
              lonMax: _ne.lng,
              latMin: _sw.lat,
              latMax: _ne.lat
            }
          }
        })
      )
    }
  })
}

export default {
  filtered: filteredListener,
  setCustomContLegend: setCustomContLegendListener,
  clearCustomContLegend: clearCustomContLegendListener
}
