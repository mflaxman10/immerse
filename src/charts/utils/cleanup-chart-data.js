// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const CHART_CLEANUP_DATA = {}

/** @param {any} type @param {any} cleanupData */
export function addCleanupChartData(type, cleanupData) {
  ;/** @type {any} */(CHART_CLEANUP_DATA)[type] = cleanupData
}

/** @param {any} type */
export function getCleanupChartData(type) {
  return /** @type {any} */(CHART_CLEANUP_DATA)[type] || []
}

/** @param {any} type @param {any} chart */
export function cleanupChartData(type, chart) {
  const cleanupData = getCleanupChartData(type)

  return cleanupData.reduce(/** @param {any} newChart @param {any} cleanupKey */
(newChart, cleanupKey) => {
    if (cleanupKey in newChart) {
      const copy = { ...newChart }
      delete copy[cleanupKey]
      return copy
    } else {
      return chart
    }
  }, chart)
}
