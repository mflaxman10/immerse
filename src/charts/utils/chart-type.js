// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const chartSupportsChartSpecificFilters = (/** @param {any} param0 */ ({ type: chartType }) =>
  chartType !== "text" && chartType !== "text2")
