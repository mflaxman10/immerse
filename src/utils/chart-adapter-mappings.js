// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/*
  okay, the chartAdapterDimensionMap exists as an interop to go from chartId ->
  crossfilter dimension object. Both the stacked bar chart and combo chart have
  "fake" dcCharts which use their own custom adapters instead of actually using
  mapd-charting. And they create crossfilter dimension objects and manage them
  internally.

  So in order to get the filters out of crossfilter for a particular chart, we
  need to store this mapping somewhere externally. And, well, here it is.
*/

const chartAdapterDimensionMap = {}

// gets the mapping from chartId -> is internal crossfilter dimension
/** @param {any} chartId @param {any} dimension */
export function setChartAdapterDimensionMapping(chartId, dimension) {
  ;/** @type {any} */(chartAdapterDimensionMap)[chartId] = dimension
  return dimension
}

// given a chartId, returns its internal dimension
/** @param {any} chartId */
export function getChartAdapterDimensionMapping(chartId) {
  return /** @type {any} */(chartAdapterDimensionMap)[chartId]
}

/** @param {any} chartId */
export function removeChartAdapterDimensionMapping(chartId) {
  delete /** @type {any} */(chartAdapterDimensionMap)[chartId]
}

// get all of the mappings from chartId -> internal dimension.
export function getAllChartAdapterDimensionMappings() {
  return chartAdapterDimensionMap
}

const dcAdapterRegistry = {}

/** @param {any} chartId @param {any} dcAdapter */
export function registerDCAdapter(chartId, dcAdapter) {
  ;/** @type {any} */(dcAdapterRegistry)[chartId] = dcAdapter
  return dcAdapter
}

/** @param {any} chartId */
export function dcAdapterForChartId(chartId) {
  return /** @type {any} */(dcAdapterRegistry)[chartId]
}

/** @param {any} chartId */
export function deregisterDCAdapter(chartId) {
  delete /** @type {any} */(dcAdapterRegistry)[chartId]
}
