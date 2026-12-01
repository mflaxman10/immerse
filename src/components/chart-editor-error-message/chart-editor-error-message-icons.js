// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const chartLabelsIcons = {}

/** @param {any} chartType @param {any} labelsIcons */
export function addChartLabelsIcons(chartType, labelsIcons) {
  ;/** @type {any} */(chartLabelsIcons)[chartType] = labelsIcons
}
