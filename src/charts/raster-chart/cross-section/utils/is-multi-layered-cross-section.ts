// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { ChartState } from "reducers/charts/charts-reducer-types"
import { CHART_TYPES } from "constants/charts"

export const isMultiLayeredCrossSection = (chart: ChartState) => {
  const layerTypes = (chart as any)?.layers?.map((l: any) => l?.type)
  if (!layerTypes) {
    return false
  }
  return (
    layerTypes.includes((CHART_TYPES as any).CROSS_SECTION) &&
    layerTypes.includes((CHART_TYPES as any).CROSS_SECTION_TERRAIN)
  )
}
