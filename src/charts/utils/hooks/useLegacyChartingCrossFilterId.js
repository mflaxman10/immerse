// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useEnabledFilters } from "./useFilters"

export const useLegacyChartingCrossFilterId = (/** @param {any} chartId */ (chartId) => {
  const filters = useEnabledFilters()
  return filters.find(
    (/** @param {any} f */ (f) => f.chartId === chartId && f.appliesTo === "CROSSFILTER")
  )?.name
})
