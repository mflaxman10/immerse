// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { CHARTS, CHARTS_DEFAULT_OTHER_ALIASES } from "constants/charts"
import d3 from "services/d3"
import dc from "services/dc"
import { CHARTS_DEFAULT_COLORS, getColors } from "services/colors"
import { isD3ChartWithCustomDomainRange } from "reducers/charts/helpers/color-helpers"
import { importableStore as store } from "store/importableStore"

const defaultQuantitativeVal = () =>
  getColors(CHARTS_DEFAULT_COLORS).defaultQuantitative.val

/** @param {any} d */
function basicColorAccessor(d) {
  if ((d || d === 0) && !d.isAllOthers) {
    return d.color || d.color === 0 ? d.color : d.val || d
  }

  return null
}

/** @param {any} measures @param {any} type */
export function findMeasureByName(measures, type) {
  const varType =
    type === "choropleth" || type === "backendChoropleth" ? "val" : "color"
  return measures.filter((/** @param {any} measure */ (measure) => measure.name === varType))[0]
}

/** @param {any} defaultOtherDomain @param {any} numDomains @param {any} isMulti */
export function aliasDefaultOtherDomain(
  defaultOtherDomain,
  numDomains,
  isMulti
) {
  if (isMulti) {
    return CHARTS_DEFAULT_OTHER_ALIASES.other
  }

  return numDomains ? CHARTS_DEFAULT_OTHER_ALIASES.default : defaultOtherDomain
}

/** @param {any} key */
function customColorDimIndex(key) {
  return parseInt(key.replace(/[^0-9.]/g, ""), 10)
}

/** @param {any} type @param {any} colorValues */
function existingDataColorAccessor(type, colorValues) {
  return /** @param {any} d @param {any} i */ function colorAccessor(d, i) {
    if (type === "line" || type === "line2" || type === "histogram") {
      return i % colorValues.length
    } else if (Array.isArray(d.key0)) {
      return d.key0.map((/** @param {any} data */ (data) => (data.value ? data.value : data)))
    } else {
      return d.key0
    }
  }
}

/** @param {any} chart @param {any} color */
function customColorAccessor(chart, color) {
  return /** @param {any} d */ function colorAccessor(d) {
    return chart.colorDomain().includes(d[color.customKey])
      ? d[color.customKey]
      : aliasDefaultOtherDomain(
          color.defaultOtherDomain,
          color.customDomain.length
        )
  }
}

/** @param {any} chart @param {any} color */
function customMultiLineAccessor(chart, color) {
  return /** @param {any} d */ function colorAccessor(d) {
    return chart.colorDomain().includes(chart.series().keys()[d.layer])
      ? chart.series().keys()[d.layer]
      : aliasDefaultOtherDomain(
          color.defaultOtherDomain,
          color.customDomain.length,
          chart.isMulti()
        )
  }
}

/** @param {any} chart @param {any} color */
export function shouldRemoveLegend(chart, color) {
  if (chart.legend().legendType() !== color.type) {
    return true
  } else if (color.type === "custom" && !color.customDomain.length) {
    return true
  } else {
    return false
  }
}

/** @param {any} chart @param {any} color @param {any} type @param {any} colorMeasure @param {any} data @param {any} colorDomain */
export function colorChartWithMeasure(
  chart,
  color,
  type,
  colorMeasure,
  data,
  colorDomain
) {
  if (isD3ChartWithCustomDomainRange(chart)) {
    chart.customDomain([])
    chart.customRange([])
  }

  const colorRange =
    color.type === "quantitative" ? color.val : defaultQuantitativeVal()
  const colorScale = d3.scale
    .quantize()
    .range(color.reverse ? colorRange.slice(0).reverse() : colorRange)

  if (data) {
    const sliceData = data.filter((/** @param {any} datum */ (datum) => !datum.isAllOthers))
    colorScale.domain(d3.extent(sliceData, basicColorAccessor))
  }

  if (chart) {
    return chart
      .colorAccessor(basicColorAccessor)
      .colors(colorScale)
      .legend(
        dc
          .legendCont()
          .isLocked(Boolean(colorDomain))
          .legendTitle(colorMeasure.label)
          .chartType(type)
      )
  } else {
    return colorScale
  }
}

/** @param {any} chart @param {any} color @param {any} type */
function colorChartWithExistingData(chart, color, type) {
  const colorValues = color.reverse ? color.val.slice(0).reverse() : color.val
  if (type === "number") {
    chart.colors(colorValues)
  } else {
    chart
      .colorAccessor(existingDataColorAccessor(type, colorValues))
      .ordinalColors(colorValues)
  }
}

/** @param {any} chart @param {any} color @param {any} dimensions */
export function colorChartWithCustomColors(chart, color, dimensions) {
  /* eslint complexity: ["error", 25] */ // this function is too complex. Sorry.
  const colorScale = d3.scale
    .ordinal()
    .domain(color.customDomain || [])
    .range(color.customRange || [])

  const addDefaultOtherColor =
    (!chart && colorScale.domain().length) ||
    (chart && !chart.showOther) ||
    (chart && chart.showOther && chart.showOther())

  if (addDefaultOtherColor) {
    const defaultOtherDomainAlias = aliasDefaultOtherDomain(
      color.defaultOtherDomain ||
        getColors(CHARTS_DEFAULT_COLORS).custom.defaultOtherDomain,
      color.customDomain.length,
      chart && chart.isMulti()
    )
    colorScale
      .domain(color.customDomain.concat([defaultOtherDomainAlias]))
      .range(
        color.customRange.concat([
          color.defaultOtherRange ||
            getColors(CHARTS_DEFAULT_COLORS).custom.defaultOtherRange
        ])
      )
  }

  if (chart) {
    const multi = chart.isMulti()

    chart
      .colorAccessor(
        multi
          ? customMultiLineAccessor(chart, color)
          : customColorAccessor(chart, color)
      )
      .colors(colorScale)

    if (
      dimensions.length === 0 ||
      (dimensions.length > 1 &&
        (color.customRange.length || (color.showOther && color.showOther())))
    ) {
      const legend = chart.legend(dc.legend()).legend().setKey(color.customKey)

      if (dimensions.length) {
        legend.setTitle(dimensions[customColorDimIndex(color.customKey)].value)
      }
    }
  }

  return colorScale
}

/** @param {any} chart @param {any} param1 @param {any} callback @param {any} mapping */
export default function colorChart(
  chart,
  { type, color, measures, dimensions, colorDomain },
  callback,
  mapping
) {
  const colorMeasure = findMeasureByName(measures, type)
  const chartState = /** @type {any} */(store).getState().charts[chart.id]
  const sharedSettings = /** @type {any} */(store).getState().sharedSettings
  const foundMapping = sharedSettings?.mappings.find(
    (/** @param {any} m */ (m) => m.id === chartState?.color?.paletteMappingId)
  )?.mapping
  const paletteMapping = mapping ?? foundMapping ?? null

  color = paletteMapping || color || getColors(CHARTS_DEFAULT_COLORS)[type]

  if (chart && chart.legend() && shouldRemoveLegend(chart, color)) {
    chart.legend().removeLegend()
  }

  if (colorMeasure && type !== "pointmap" && type !== "backendScatter") {
    return chart.dataAsync(/** @param {any} error @param {any} data */
(error, data) => {
      if (error) {
        return callback(error)
      } else {
        const colorData = colorDomain ? colorDomain : data
        colorChartWithMeasure(
          chart,
          color,
          type,
          colorMeasure,
          colorData,
          colorDomain
        )
        return callback(null, data)
      }
    })
  } else if (color.isCustom && /** @type {any} */(CHARTS)[type].customColorable) {
    colorChartWithCustomColors(chart, color, dimensions)
    return callback()
  } else {
    colorChartWithExistingData(chart, color, type)
    return callback()
  }
}
