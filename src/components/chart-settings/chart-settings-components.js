// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const chartSettingsComponents = {}

/** @param {any} chartType @param {any} SettingsComponent */
export function addChartSettingsComponent(chartType, SettingsComponent) {
  ;/** @type {any} */(chartSettingsComponents)[chartType] = SettingsComponent
}
