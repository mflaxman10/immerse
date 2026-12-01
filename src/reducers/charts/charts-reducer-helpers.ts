// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  ALWAYS_BINNED_TYPES,
  DIFF_TO_AUTOBIN,
  NONCUSTOM_NUMERICAL_TYPES,
  NUM_BINS_FOR_HEATMAP,
  NUM_BINS_FOR_NOT_TIME,
  NUM_BINS_FOR_TIME,
  TEXT_AND_BOOL_TYPES,
  TIME_UNITS
} from "constants/data-types"
import { CHART_TYPES, CHARTS, LINE_STYLES } from "constants/charts"
import {
  compose,
  cond,
  curry,
  identity,
  ifElse,
  isNil,
  lensIndex,
  lensPath,
  lensProp,
  over,
  set,
  view
} from "ramda"
import { mergeR } from "utils/ramda-helpers"
import { MAX_BIN_SIZE } from "constants/magic-variables"
import {
  CHARTS_DEFAULT_COLORS,
  MEASURE_DEFAULT_COLORS,
  getColors,
  CUSTOM_COLORS
} from "services/colors"
import {
  getColorDimension,
  isChartMultiSource
} from "./helpers/multi-source-helpers"
import {
  ChartState,
  ColorHexList,
  ColorKey,
  ColorKeysList
} from "./charts-reducer-types"
import { percentageEnabledForPieMeasure } from "charts/pie/pie-chart"
import { getOrdinalOrSolidPalette } from "vega/charts/color-utils"

export const updateChart = curry((id: any, key: any, setter: any) =>
  over(lensPath([id, key]), setter)
)

export const setChart = curry((id: any, key: any, value: any) =>
  set(lensPath([id, key]), value)
)

export function updateMeasures(id: any, setter: any) {
  return updateChart(id, "measures", setter)
}

export function updateDimensions(id: any, setter: any) {
  return updateChart(id, "dimensions", setter)
}

export function updateMeasure(id: any, index: any, setter: any) {
  return updateMeasures(id, over(lensIndex(index), setter))
}

export function updatePostFilters(id: any, setter: any) {
  return updateChart(id, "postFilters", setter)
}

export function setMeasure(id: any, index: any, value: any) {
  return updateMeasures(id, set(lensIndex(index), value))
}

export function updateDimension(id: any, index: any, setter: any) {
  return updateDimensions(id, over(lensIndex(index), setter))
}

export function setDimension(id: any, index: any, value: any) {
  return updateDimensions(id, set(lensIndex(index), value))
}

export function setChartColor(chartId: any, value: any) {
  return setChart(chartId, "color", value)
}

export function removeColor(id: any) {
  return setChartColor(id, null)
}

export function resetColorDomain(id: any) {
  return setChart(id, "colorDomain", null)
}

export function maybeResetColorDomain(
  chartId: any,
  selectorType: any,
  index: any
) {
  return (charts: any) =>
    ifElse(
      () =>
        selectorType === "measures" &&
        charts[chartId].measures[index].name === "color",
      resetColorDomain(chartId),
      identity
    )(charts)
}

export function maybeResetColorByDimension(chartId: any) {
  return (charts: any) => {
    const chart = charts[chartId]
    const hasColorMeasure = chart.measures.some(
      (measure: any) => measure.name === "color" && measure.value
    )
    // If the user selected "color by dimension" (in the color palette)
    // and then they decide to add a color measure, the color measure should
    // take precedence - and the colorByDimension should be cleared.
    if (chart.colorByDimension && hasColorMeasure) {
      return {
        ...charts,
        [chartId]: {
          ...chart,
          colorByDimension: null,
          color: {
            ...chart.color,
            isCustom: false
          }
        }
      }
    }
    return charts
  }
}

export function addSelector(selector: any, index: any) {
  return (compose as any)(set(lensProp("originIndex"), index), mergeR(selector))
}

export function maybeOffsetSorting(
  incOrDec: any,
  index: any,
  selType: any,
  chartId: any,
  { type, sortColumn, dimensions }: any
) {
  if (type === "table" && sortColumn) {
    const updateName = (name: any) =>
      name.substr(0, name.length - 1) + incOrDec(Number(name[name.length - 1]))

    if (selType === "dimensions" && index <= sortColumn.index) {
      if (sortColumn.col.name.includes("col")) {
        return over(lensPath([chartId, "sortColumn", "index"]), incOrDec)
      } else {
        return (compose as any)(
          over(lensPath([chartId, "sortColumn", "col", "name"]), updateName),
          over(lensPath([chartId, "sortColumn", "index"]), incOrDec)
        )
      }
    } else if (
      selType === "measures" &&
      index + dimensions.length <= sortColumn.index
    ) {
      return (compose as any)(
        over(lensPath([chartId, "sortColumn", "col", "name"]), updateName),
        over(lensPath([chartId, "sortColumn", "index"]), incOrDec)
      )
    }
  }

  return identity
}

const getLastSelector = (selectors: any, multiSourceIndex: any) => {
  if (isNil(multiSourceIndex)) {
    return selectors[selectors.length - 1]
  } else {
    const selectorsForSource = selectors.filter(
      (selector: any) => selector.multiSourceIndex === multiSourceIndex
    )
    return selectorsForSource[selectorsForSource.length - 1]
  }
}

export function maybeAddEmptySelector(
  selectorType: any,
  chartId: any,
  chartType: any,
  multiSourceIndex: any
) {
  const MAX = {
    dimensions: (CHARTS as any)[chartType || "table"].maxDimensions,
    measures: (CHARTS as any)[chartType || "table"].maxMeasures
  }

  const max = (MAX as any)[selectorType]
  const selectorPrototype = {
    ...(CHARTS as any)[chartType || "table"][`${selectorType}_proto`],
    ...(!isNil(multiSourceIndex) && { multiSourceIndex })
  }

  return updateChart(chartId, selectorType, (selectors: any) => {
    const lastSelector = getLastSelector(selectors, multiSourceIndex)

    const lastSelectorValue = lastSelector.value
    const lastSelectorCustom = lastSelector.custom
    return max === Infinity && (lastSelectorValue || lastSelectorCustom)
      ? [...selectors, ...[selectorPrototype]]
      : selectors
  })
}

export function isLineAndColorDimension(chart: any) {
  return (
    (chart.type === "line" || chart.type === "line2") &&
    Boolean(chart.dimensions[1] && chart.dimensions[1].value)
  )
}

export function isBarAndColorDimension(chart: any) {
  return (
    chart.type === "bar" &&
    Boolean(chart.dimensions[1] && chart.dimensions[1].value)
  )
}

export function getColorType(chart: any) {
  const colorMeasure = chart.measures.filter(
    (measure: any) => measure.name === "color" && measure.value
  )[0]

  if (isLineAndColorDimension(chart) || isBarAndColorDimension(chart)) {
    return `custom_${chart.dimensions[1].value}`
  } else if (colorMeasure) {
    return selectorColorType(colorMeasure)
  } else if (
    chart.color &&
    chart.color.type !== "none" &&
    chart.color.type !== "quantitative"
  ) {
    return chart.color.type
  } else {
    return getColors(CHARTS_DEFAULT_COLORS)[chart.type].type
  }
}

function getDefaultColor(chart: any) {
  const colorType = getColorType(chart)
  const colorMeasure = chart.measures.filter(
    (measure: any) => measure.name === "color" && measure.value
  )[0]

  if (
    [(CHART_TYPES as any).PIE, (CHART_TYPES as any).SCATTER].includes(
      chart.type
    ) &&
    colorType === "ordinal"
  ) {
    const key = getColors(CHARTS_DEFAULT_COLORS)[chart.type]?.key
    return {
      type: "ordinal",
      val: getOrdinalOrSolidPalette(key)
    }
  } else {
    return colorMeasure
      ? getColors(MEASURE_DEFAULT_COLORS)[colorType]
      : getColors(CHARTS_DEFAULT_COLORS)[chart.type]
  }
}

export const colorKeyToHexMapInvert = (keyToHexMap: any) =>
  Object.keys(keyToHexMap).reduce(
    (map, k) => ({
      ...map,
      [keyToHexMap[k]]: k
    }),
    {}
  )

export const getColorHexsUsedInChart = (chart: ChartState) =>
  chart.multiSources && Object.keys(chart.multiSources).length
    ? Object.keys(chart.color)
        .filter((msi) => chart.color[msi].isCustom)
        .reduce<any>((colorHexs, msi) => {
          const colorObj = chart.color[msi]
          const colorsUsedInSource = colorObj.customRange || colorObj.val || []
          return [...colorHexs, ...colorsUsedInSource]
        }, [])
    : chart.color.customRange || chart.color.val || []

export const getUsedColorSetCountsForChart = (
  chart: ChartState,
  colorSet: Record<string, any>,
  addlUsedHexs: ColorHexList = []
) => {
  const colorHexsToKeysMap = colorKeyToHexMapInvert(colorSet)
  const usedColorHexs: ColorHexList = [
    ...getColorHexsUsedInChart(chart),
    ...addlUsedHexs
  ]
  const usedColorKeys = usedColorHexs.map(
    (hex) => (colorHexsToKeysMap as any)[hex]
  )
  return usedColorHexs.reduce<any>(
    (colorCounts, hex) => {
      const colorKey = (colorHexsToKeysMap as any)[hex]
      const colorCount = ((colorCounts as any)[colorKey] || 0) + 1
      return {
        ...colorCounts,
        [colorKey]: colorCount,
        maxColorCount:
          colorCount >= colorCounts.maxColorCount
            ? colorCount
            : colorCounts.maxColorCount,
        maxColor:
          colorCount >= colorCounts.maxColorCount
            ? colorKey
            : colorCounts.maxColor,
        usedColorHexs,
        usedColorKeys
      }
    },
    {
      maxColor: null,
      maxColorCount: 0,
      usedColorHexs: [],
      usedColorKeys: []
    }
  )
}

export const getUnusedColorKeysFromSet = (
  colorSetKeys: ColorKeysList,
  usedColorKeys: ColorKeysList
) => colorSetKeys.filter((colorKey) => !usedColorKeys.includes(colorKey))

export const getNextLeastUsedColorSetKeysIndex = (
  colorSetKeys: ColorKeysList,
  maxColor: ColorKey
) => {
  const maxColorKeyIndex = colorSetKeys.indexOf(maxColor)
  const isLastColorKeyIndex = maxColorKeyIndex === colorSetKeys.length - 1
  return isLastColorKeyIndex ? 0 : maxColorKeyIndex + 1
}

export const getNextColorObjectForColorSet = (
  chart: ChartState,
  colorSet: Record<string, any>,
  colorSetKeys: ColorKeysList = Object.keys(colorSet),
  usedColorCounts: Record<string, any> = getUsedColorSetCountsForChart(
    chart,
    colorSet
  )!
) => {
  const notAllColorKeysUsed =
    usedColorCounts.usedColorHexs.length < colorSetKeys.length
  const newColorKey = notAllColorKeysUsed
    ? getUnusedColorKeysFromSet(colorSetKeys, usedColorCounts.usedColorKeys)[0]
    : colorSetKeys[
        getNextLeastUsedColorSetKeysIndex(
          colorSetKeys,
          usedColorCounts.maxColor
        )
      ]
  return {
    type: "solid",
    key: newColorKey,
    val: colorSet[newColorKey]
  }
}

export const resetCustomColors = (id: string) => (state: any) => ({
  ...state,
  [id]: {
    ...state[id],
    color: {
      ...state[id].color,
      customDomain: [],
      isCustom: false
    }
  }
})

export const clearColorByDimension = (id: any) => (state: any) => {
  const newChartState = { ...state[id] }
  delete newChartState.colorByDimension
  return {
    ...state,
    [id]: newChartState
  }
}

export function setChartNextColor(id: any, multiSourceIndex: any) {
  const multi = !isNil(multiSourceIndex)

  return (charts: any) => {
    const chart = charts[id]
    const dimensions = chart.dimensions
    const measures = chart.measures
    const savedColors = multi
      ? chart.savedColors[multiSourceIndex]
      : chart.savedColors
    const color = multi ? chart.color[multiSourceIndex] : chart.color

    if (
      chart.type === "pointmap" ||
      chart.type === "backendScatter" ||
      chart.type === "geoheat" ||
      chart.type === "linemap" ||
      chart.type === "backendChoropleth" ||
      !(dimensions && measures && savedColors)
    ) {
      return charts
    }

    const colorType = getColorType(chart)
    const defaultColor = getDefaultColor(chart)
    let nextColor = null
    if (
      colorByDimensionActive(chart.colorByDimension, dimensions) &&
      colorType !== "quantitative" &&
      !isLineAndColorDimension(chart)
    ) {
      nextColor =
        savedColors[`custom_${chart.colorByDimension}`] ||
        Object.assign({}, getColors(CHARTS_DEFAULT_COLORS).custom, {
          column: chart.colorByDimension
        })
    } else if (savedColors[colorType]) {
      nextColor = Object.assign({}, savedColors[colorType], {
        defaultOtherDomain: color.defaultOtherDomain
      }) // always use the current defaultOtherDomain
    } else if (colorType === "ordinal" && savedColors.solid) {
      // allow ordinal to pick up solid colors
      nextColor = savedColors.solid
    } else if (/^custom_.+/.test(colorType) || (color && color.isCustom)) {
      nextColor = color.type !== "custom" ? defaultColor : color
    } else {
      nextColor = defaultColor
    }

    return multi
      ? {
          ...charts,
          [id]: {
            ...chart,
            color: {
              ...chart.color,
              [multiSourceIndex]: nextColor
            }
          }
        }
      : {
          ...charts,
          [id]: {
            ...chart,
            color: nextColor
          }
        }
  }
}

function selectorColorType(selector: any) {
  return selector.categories && selector.colorType !== "quantitative"
    ? `custom_${selector.value}`
    : cond([
        [(type) => (TEXT_AND_BOOL_TYPES as any)[type], () => "ordinal"],
        [
          (type) => (NONCUSTOM_NUMERICAL_TYPES as any)[type],
          () => "quantitative"
        ],
        [(type) => (TIME_UNITS as any)[type], () => "quantitative"],
        [() => true, () => "solid"]
      ])(selector.type)
}

export function colorByDimensionActive(colorByDimension: any, dimensions: any) {
  const colorByDimensions = dimensions.filter(
    (d: any) => d.value && d.value === colorByDimension
  )
  return (
    colorByDimensions.length &&
    !view(lensPath([0, "inactive"]), colorByDimensions)
  )
}

export const savedColorKey = (color: any) =>
  color.column ? `custom_${color.column}` : color.type

export const mergeSavedColorWithColorImmer = (
  chart: any,
  multiSourceIndex: any
) => {
  const isMulti = !isNil(multiSourceIndex)
  const color = isMulti ? chart.color[multiSourceIndex] : chart.color
  const savedColorK = savedColorKey(color)
  if (isMulti) {
    chart.savedColors = {
      ...(chart.savedColors || {}),
      [multiSourceIndex]: {
        ...(chart.savedColors[multiSourceIndex] || {}),
        [savedColorK]: color
      }
    }
  } else {
    chart.savedColors[savedColorK] = color
  }
}

export const mergeSavedColorWithColor = (multiSourceIndex: any) => (
  chart: any
) => {
  const isMulti = !isNil(multiSourceIndex)
  const newChart = {
    ...chart
  }
  const color = isMulti ? newChart.color[multiSourceIndex] : newChart.color
  const savedColorK = savedColorKey(color)
  if (isMulti) {
    newChart.savedColors = {
      ...(newChart.savedColors || {}),
      [multiSourceIndex]: {
        ...(newChart.savedColors[multiSourceIndex] || {}),
        [savedColorK]: color
      }
    }
  } else {
    newChart.savedColors = { ...newChart.savedColors, [savedColorK]: color }
  }
  return newChart
}

export const setCustomColorDomainAndRange = (
  value: any,
  domain: any = [],
  range: any = [],
  lineStyles: any = [],
  multiSourceIndex?: any
) => (chart: any) => {
  const colorRef = isNil(multiSourceIndex)
    ? chart.color
    : chart.color[multiSourceIndex]

  const reconciledLineStyles = domain.map((d: any, i: any) =>
    colorRef.customDomain && colorRef.customDomain[i] === d && lineStyles[i]
      ? lineStyles[i]
      : "solid"
  )

  const newColor = {
    ...colorRef,
    column: value,
    customKey: "key1",
    isCustom: true,
    type: "custom",
    customDomain: domain,
    customRange: range,
    lineStyles: reconciledLineStyles
  }

  return mergeSavedColorWithColor(multiSourceIndex)({
    ...chart,
    color: isNil(multiSourceIndex)
      ? { ...newColor }
      : {
          ...chart.color,
          [multiSourceIndex]: { ...newColor }
        }
  })
}

export const setCustomColorValue = (
  value: any,
  index: any,
  key: any,
  color: any
) => ({
  [key]: set(
    lensIndex(index),
    value,
    key === "lineStyles" &&
      (!color[key] || color[key].length !== color.customDomain.length)
      ? color.customDomain.map(() => LINE_STYLES[0])
      : color[key]
  ),
  // Keep domainIsDirty around if it was already true
  domainIsDirty: color.domainIsDirty || key === "customDomain",
  paletteMappingId: null as any
})

export const setCustomColorDefaultOtherDomainAndRange = (
  defaultOtherDomain: any,
  defaultOtherRange: any,
  multiSourceIndex: any
) =>
  compose(
    mergeSavedColorWithColor(multiSourceIndex),
    over(
      isNil(multiSourceIndex)
        ? lensProp("color")
        : lensPath(["color", multiSourceIndex]),
      mergeR({
        defaultOtherDomain,
        defaultOtherRange
      })
    )
  )

export const getBinParams = (
  { min_val, max_val }: any,
  cardinality: any,
  chartType: any,
  columnType: any
) => {
  const isBinnable =
    chartType !== (CHART_TYPES as any).POINTMAP &&
    chartType !== (CHART_TYPES as any).BACKEND_SCATTER
  const autobin = Boolean(
    isBinnable &&
      (cardinality > DIFF_TO_AUTOBIN ||
        (ALWAYS_BINNED_TYPES as any)[columnType])
  )
  return {
    min_val,
    max_val,
    currentLowValue: min_val,
    currentHighValue: max_val,
    cardinality,
    isBinned: autobin,
    isBinnable,
    autobin,
    maxBinSize: MAX_BIN_SIZE
  }
}

export function getNumOfBins(dimType: any, chartType: any) {
  let numOfBins = NUM_BINS_FOR_NOT_TIME
  const isTimeUnit = dimType in TIME_UNITS
  const isHeatMap = chartType === (CHART_TYPES as any).HEAT
  if (isTimeUnit && isHeatMap) {
    numOfBins = NUM_BINS_FOR_HEATMAP
  } else if (isTimeUnit && !isHeatMap) {
    numOfBins = NUM_BINS_FOR_TIME
  }
  return numOfBins
}

export function maybeSetCustomColor(
  selectorIndex: any,
  selectorType: any,
  chartId: any
) {
  return (charts: any) => {
    const activeChart = charts[chartId]
    const selector = activeChart[selectorType][selectorIndex]
    const chartIsCustomColorable = !(
      (activeChart.type === "pointmap" ||
        activeChart.type === "backendScatter") &&
      activeChart.dimensions.filter((d: any) => d.value).length
    )
    const shouldUpdate =
      selectorType === "measures" &&
      selector.value &&
      selector.name === "color" &&
      selector.categories
    const customColors = getColors(CUSTOM_COLORS)

    if (shouldUpdate && chartIsCustomColorable) {
      const customColorsWithDefault = Object.keys(customColors).map(
        (key) => customColors[key][0]
      )
      activeChart.color = {
        customDomain: selector.categories.slice(),
        customKey: "key0",
        customPalette: customColors,
        customRange: customColorsWithDefault.slice(
          0,
          selector.categories.length
        ),
        isCustom: true,
        key: "custom",
        type: "custom",
        val: customColorsWithDefault,
        column: selector.value,
        defaultOtherDomain: "Default",
        defaultOtherRange:
          activeChart.color.defaultOtherRange ||
          getColors(CHARTS_DEFAULT_COLORS).custom.defaultOtherRange
      }
    }
    return charts
  }
}

const updateMeasureInactiveState = (firstIndex: any) => (
  measure: any,
  index: any
) => {
  // The first measure always remains active
  if (index === firstIndex) {
    return {
      ...measure,
      inactive: false
    }
  } else if (typeof measure.value === "undefined") {
    return {
      ...measure,
      inactive: true
    }
  } else {
    return measure
  }
}

export function maybeSetMeasureState(chartId: any, multiSourceIndex: any) {
  return (charts: any) => {
    const chart = charts[chartId]
    const colorDimension = getColorDimension(chart.dimensions, multiSourceIndex)
    const hasColorDimension = Boolean(colorDimension && colorDimension.value)

    const updateOnlyForSource = (updater: any) => (
      measure: any,
      index: any
    ) => {
      if (measure.multiSourceIndex === Number(multiSourceIndex)) {
        return updater(measure, index)
      } else {
        return measure
      }
    }

    if (chart.type === "line2" && hasColorDimension) {
      if (isChartMultiSource(chart)) {
        const firstMeasureIndexForSource = chart.measures.findIndex(
          (measure: any) =>
            measure.multiSourceIndex === Number(multiSourceIndex)
        )

        return {
          ...charts,
          [chartId]: {
            ...chart,
            measures: chart.measures.map(
              updateOnlyForSource(
                updateMeasureInactiveState(firstMeasureIndexForSource)
              )
            )
          }
        }
      } else {
        const firstMeasureIndex = (CHARTS as any).line2.minMeasures - 1

        return {
          ...charts,
          [chartId]: {
            ...chart,
            measures: chart.measures.map(
              updateMeasureInactiveState(firstMeasureIndex)
            )
          }
        }
      }
    } else {
      return charts
    }
  }
}

export const maybeSetDateFormatForTable = (
  chartId: any,
  chartType: any,
  selector: any,
  selectorType: any,
  selectorIndex: any
) => {
  return (state: any) => {
    if (chartType === "table" && ["DATE", "TIME"].includes(selector.type)) {
      const dateFormat = selector.type === "DATE" ? "%B %d, %Y" : "%H:%M:%S"
      return {
        ...state,
        [chartId]: {
          ...state[chartId],
          [selectorType]: state[chartId][selectorType].map((s: any, i: any) =>
            selectorIndex === i
              ? {
                  ...s,
                  [selectorType === "dimensions"
                    ? "dateFormat"
                    : "numberFormat"]: dateFormat
                }
              : { ...s }
          )
        }
      }
    }
    return state
  }
}

// Disable the 'All Others' slice and percent value labels for Pie chart, when
// it has a size measure (index 0) that is not 'summable' - that is, for which
// a summed total is not meaningful.
export const setSummableStateForPie = (
  chartId: any,
  chartType: any,
  selector: any,
  selectorType: any,
  selectorIndex: any
) => {
  if (
    chartType === "pie" &&
    selectorType === "measures" &&
    selectorIndex === 0
  ) {
    return (state: any) => {
      if (percentageEnabledForPieMeasure(selector)) {
        return {
          ...state,
          [chartId]: {
            ...state[chartId],
            showPercentValuesInPopup: true
          }
        }
      } else {
        return {
          ...state,
          [chartId]: {
            ...state[chartId],
            showAllOthers: false,
            showPercentValues: false,
            showPercentValuesInPopup: false
          }
        }
      }
    }
  } else {
    return identity
  }
}
