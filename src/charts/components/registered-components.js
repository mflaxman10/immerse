// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const chartTypes = {}

/** @param {any} chartType @param {any} component */
export function addChartComponent(chartType, component) {
  ;/** @type {any} */(chartTypes)[chartType] = component
}

/** @param {any} type */
export function selectChartComponent(type) {
  return /** @type {any} */(chartTypes)[type] || null
}
