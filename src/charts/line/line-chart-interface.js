// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { createLineChart, updateColor } from "./line"
import {
  DEFAULT_CHART_MARGINS,
  DEFAULT_CHART_MARGINS_W_RANGE,
  DEFAULT_RANGE_MARGINS,
  FOCUS_CHART_HEIGHT_RATIO,
  FOCUS_MARGIN,
  MAX_RANGE_HEIGHT_IN_PX,
  MIN_RANGE_HEIGHT_IN_PX,
  RANGE_CHART_HEIGHT_RATIO,
  SERIES_ENCODING_INDEX,
  X_ENCODING_INDEX,
  Y_ENCODING_INDEX
} from "./line-chart-constants"
import {
  xAxisTickFormat,
  xDomain,
  xScale
} from "charts/utils/coordinate-helpers"
import { toAggMode } from "utils/selector-helpers"
import Services from "services/immerse"
import { registry } from "./line-chart-registry"

/** @param {any} _focusChart */
export default function createLineChartInterface(
  _focusChart,
  _rangeChart = null
) {
  const focus = _focusChart
  let range = _rangeChart

  const chartInterface = {
    // eslint-disable-next-line no-underscore-dangle
    __dcFlag__: focus.__dcFlag__,
    focus: getFocus,
    range: getRange,
    renderAsync,
    redrawAsync,
    on,
    filter: setFilter,
    filters,
    resize,
    setState,
    updateColorSolid: updateColorSolidHandler,
    disableRangeChart,
    enableRangeChart,
    setExtractInterval,
    setDateTruncInterval,
    setSeriesDimension,
    updateGroupAggregation,
    updateBinExtent,
    renderArea,
    destroyChart,
    toggleBinning
  }

  // eslint-disable-next-line no-underscore-dangle
  ;/** @type {any} */(registry)[focus.__dcFlag__] = chartInterface

  /** @param {any} rangeFilter */
function setFilter(rangeFilter) {
    if (range && rangeFilter.length === 0) {
      ;/** @type {any} */(range).filter(rangeFilter)
    }

    focus.filter(rangeFilter)
    focus.redrawGroup()
  }

  function filters() {
    return focus.filters()
  }

  function on(...listeners) {
    focus.on(...listeners)
  }

  function getFocus() {
    return focus
  }

  /** @param {any} chart */
function getRange(chart) {
    if (!arguments.length) {
      return range
    }
    range = chart

    return chartInterface
  }

  function renderAsync() {
    return range
      ? Promise.all([/** @type {any} */(range).renderAsync(), focus.renderAsync()])
      : focus.renderAsync()
  }

  function redrawAsync() {
    return range
      ? Promise.all([/** @type {any} */(range).redrawAsync(), focus.redrawAsync()])
      : focus.redrawAsync()
  }

  /** @param {any} width @param {any} height */
function resize(width, height) {
    if (range) {
      focus.height(height * FOCUS_CHART_HEIGHT_RATIO - FOCUS_MARGIN)
      focus.width(width)
      ;/** @type {any} */(range).height(
        Math.min(
          Math.max(height * RANGE_CHART_HEIGHT_RATIO, MIN_RANGE_HEIGHT_IN_PX)
        ),
        MAX_RANGE_HEIGHT_IN_PX
      )
      ;/** @type {any} */(range).width(width)
    } else {
      focus.height(height)
      focus.width(width)
    }

    return renderAsync()
  }

  /** @param {any} state */
function setState(state) {
    focus.setState(state)
    if (range) {
      ;/** @type {any} */(range).setState(state)
    }
  }

  /** @param {any} color */
function updateColorSolidHandler(color) {
    updateColor(focus, { color })
    if (range) {
      updateColor(range, { color })
    }
  }

  function disableRangeChart() {
    focus.rangeChart(null)
    range.destroyChart()
    focus.height(focus.height() * (4 / 3))
    focus.margins(DEFAULT_CHART_MARGINS)
    focus.renderHorizontalGridLines(false)
    range = null
  }

  /** @param {any} spec */
function enableRangeChart(spec) {
    const height = focus.height()
    const rangeChartSpec = {
      ...spec,
      filters: [],
      height: height * RANGE_CHART_HEIGHT_RATIO,
      margins: DEFAULT_RANGE_MARGINS,
      showGrid: false,
      isRange: true,
      yAxisLabel: ""
    }

    const rangeChart = createLineChart(
      spec.id,
      document.getElementById(`chart${spec.id}-range`),
      focus.dimension(),
      rangeChartSpec
    )

    focus.rangeChart(rangeChart)
    focus.height(height * FOCUS_CHART_HEIGHT_RATIO)
    focus.margins(DEFAULT_CHART_MARGINS_W_RANGE)
    focus.renderHorizontalGridLines(true)
    updateColor(rangeChart, rangeChartSpec)
    range = rangeChart
  }

  /** @param {any} xField @param {any} binParams */
function updateBinParams(xField, binParams) {
    if ((range && !/** @type {any} */(range).filters().length) || !range) {
      focus.binParams(binParams)
      focus.timeBinInputVal(xField.timeBin)

      focus.x(xScale(xField).domain(xDomain(xField)))
      focus.xAxis().scale(focus.x()).tickFormat(xAxisTickFormat(xField))

      if (xField.timeBin && !xField.extract) {
        focus.rangeInput(true).binInput(true)
      }
    }

    if (range) {
      if (xField.extract || !xField.timeBin) {
        focus.binParams(binParams)
        focus.timeBinInputVal(xField.timeBin)

        focus.x(xScale(xField).domain(xDomain(xField)))

        ;/** @type {any} */(range).binParams(binParams)
        ;/** @type {any} */(range).timeBinInputVal(xField.timeBin)
        ;/** @type {any} */(range).x(xScale(xField).domain(xDomain(xField)))
        ;/** @type {any} */(range).xAxis().scale(/** @type {any} */(range).x()).tickFormat(xAxisTickFormat(xField))
      } else if (/** @type {any} */(range).group().binParams()[X_ENCODING_INDEX].extract) {
        focus.binParams({
          timeBin: "auto",
          binBounds: [xField.currentLowValue, xField.currentHighValue],
          numBins: xField.numOfBins,
          extract: false
        })
        focus.timeBinInputVal(binParams.timeBin)

        focus.x(xScale(xField).domain(xDomain(xField)))

        ;/** @type {any} */(range).binParams({
          timeBin: "auto",
          binBounds: [xField.currentLowValue, xField.currentHighValue],
          numBins: xField.numOfBins,
          extract: false
        })
        ;/** @type {any} */(range).timeBinInputVal(xField.timeBin)
        ;/** @type {any} */(range).x(xScale(xField).domain(xDomain(xField)))
        ;/** @type {any} */(range).xAxis().scale(/** @type {any} */(range).x()).tickFormat(xAxisTickFormat(xField))
      }
    }
  }

  /** @param {any} xField */
function setExtractInterval(xField) {
    focus.rangeInput(false)
    focus.binInput(false)
    if (range) {
      ;/** @type {any} */(range).rangeInput(false)
      ;/** @type {any} */(range).binInput(false)
    }

    const binParams = focus.group().binParams()
    binParams[X_ENCODING_INDEX].timeBin = xField.timeBin
    binParams[X_ENCODING_INDEX].extract = true
    updateBinParams(xField, binParams)
  }

  /** @param {any} xField */
function setDateTruncInterval(xField) {
    const binParams = focus.group().binParams()
    binParams[X_ENCODING_INDEX].timeBin = xField.timeBin
    binParams[X_ENCODING_INDEX].extract = false
    binParams[X_ENCODING_INDEX].auto = false
    updateBinParams(xField, binParams)
  }

  /** @param {any} chartId @param {any} spec @param {any} param2 */
function setSeriesDimension(chartId, spec, [focusFilter, rangeFilter]) {
    setFilter([])
    const crossfilter = Services.get("crossfilter").getCrossfilter(
      spec.dataSource,
      chartId
    )
    const xField = spec.dimensions[X_ENCODING_INDEX]
    const seriesField = spec.dimensions[SERIES_ENCODING_INDEX]
    const projections = spec.dimensions.map((/** @param {any} dimension */ (dimension) => dimension.value))
    const dimension = crossfilter.dimension(projections)
    const measure = spec.measures[Y_ENCODING_INDEX]

    focus.dimension(dimension).group(dimension.group().reduceCount())

    if (measure.value === "*") {
      focus.group(dimension.group().reduceCount())
    } else {
      focus.group(
        dimension.group().reduce([
          {
            expression: measure.value,
            agg_mode: toAggMode(measure.aggType),
            name: "val",
            isComposite:
              measure.aggType === "# Unique" ? true : Boolean(measure.custom)
          }
        ])
      )
    }

    focus.binParams({
      timeBin: xField.timeBin,
      binBounds: [xField.currentLowValue, xField.currentHighValue],
      numBins: xField.numOfBins,
      extract: xField.extract
    })

    if (seriesField) {
      focus.dimension().multiDim(false)
      focus.series().selected(null)
      focus.series().group(crossfilter.dimension(seriesField.value).group())
    }

    focus.filter(focusFilter || [])

    if (range) {
      const binParams = /** @type {any} */(range).group().binParams()[X_ENCODING_INDEX]

      ;/** @type {any} */(range).dimension(dimension).group(dimension.group().reduceCount())

      if (measure.value === "*") {
        ;/** @type {any} */(range).group(dimension.group().reduceCount())
      } else {
        ;/** @type {any} */(range).group(
          dimension.group().reduce([
            {
              expression: measure.value,
              agg_mode: toAggMode(measure.aggType),
              name: "val",
              isComposite:
                measure.aggType === "# Unique" ? true : Boolean(measure.custom)
            }
          ])
        )
      }

      if (xField.extract) {
        ;/** @type {any} */(range).binParams({
          timeBin: xField.timeBin,
          binBounds: [xField.currentLowValue, xField.currentHighValue],
          numBins: xField.numOfBins,
          extract: xField.extract
        })
      } else {
        ;/** @type {any} */(range).binParams(binParams)
      }

      if (seriesField) {
        ;/** @type {any} */(range).dimension().multiDim(false)
        ;/** @type {any} */(range).series().selected(null)

        ;/** @type {any} */(range).series().group(crossfilter.dimension(seriesField.value).group())
      }

      ;/** @type {any} */(range).filter(rangeFilter || [])
      if (rangeFilter) {
        focus.x().domain([...rangeFilter])
      }
    }
  }

  /** @param {any} spec */
function updateGroupAggregation(spec) {
    const measure = spec.measures[Y_ENCODING_INDEX]
    const dimension = focus.dimension()
    const xField = spec.dimensions[X_ENCODING_INDEX]

    if (measure.value === "*") {
      focus.group(dimension.group().reduceCount())
    } else {
      focus.group(
        dimension.group().reduce([
          {
            expression: measure.value,
            agg_mode: toAggMode(measure.aggType),
            name: "val",
            isComposite:
              measure.aggType === "# Unique" ? true : Boolean(measure.custom)
          }
        ])
      )
    }

    focus.binParams({
      timeBin: xField.timeBin,
      binBounds: [xField.currentLowValue, xField.currentHighValue],
      numBins: xField.numOfBins,
      extract: xField.extract
    })

    if (range) {
      const binParams = /** @type {any} */(range).group().binParams()[X_ENCODING_INDEX]

      if (measure.value === "*") {
        ;/** @type {any} */(range).group(dimension.group().reduceCount())
      } else {
        ;/** @type {any} */(range).group(
          dimension.group().reduce([
            {
              expression: measure.value,
              agg_mode: toAggMode(measure.aggType),
              name: "val",
              isComposite:
                measure.aggType === "# Unique" ? true : Boolean(measure.custom)
            }
          ])
        )
      }

      if (xField.extract) {
        ;/** @type {any} */(range).binParams({
          timeBin: xField.timeBin,
          binBounds: [xField.currentLowValue, xField.currentHighValue],
          numBins: xField.numOfBins,
          extract: xField.extract
        })
      } else {
        ;/** @type {any} */(range).binParams(binParams)
      }
    }
  }

  /** @param {any} spec */
function toggleBinning(spec) {
    const xField = spec.dimensions[X_ENCODING_INDEX]
    if (xField.isBinned) {
      focus.binParams({
        timeBin: xField.timeBin,
        binBounds: [xField.currentLowValue, xField.currentHighValue],
        numBins: xField.numOfBins,
        extract: xField.extract
      })
      if (range) {
        ;/** @type {any} */(range).binParams({
          timeBin: xField.timeBin,
          binBounds: [xField.currentLowValue, xField.currentHighValue],
          numBins: xField.numOfBins,
          extract: xField.extract
        })
      }
    } else {
      focus.binParams(null)
      if (range) {
        ;/** @type {any} */(range).binParams(null)
      }
    }
  }

  /** @param {any} spec */
function updateBinExtent(spec) {
    const binParams = [...focus.group().binParams()]
    const xField = spec.dimensions[X_ENCODING_INDEX]
    binParams[X_ENCODING_INDEX] = {
      ...binParams[X_ENCODING_INDEX],
      binBounds: [xField.currentLowValue, xField.currentHighValue],
      numBins: xField.numOfBins
    }

    updateBinParams(xField, binParams)
  }

  function destroyChart() {
    // eslint-disable-next-line no-underscore-dangle
    delete /** @type {any} */(registry)[chartInterface.__dcFlag__]
    if (range) {
      disableRangeChart()
    }
    focus.destroyChart()
  }

  /** @param {any} area */
function renderArea(area) {
    focus.renderArea(area)
    if (range) {
      ;/** @type {any} */(range).renderArea(area)
    }
  }

  return chartInterface
}
