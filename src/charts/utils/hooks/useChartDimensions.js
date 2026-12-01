// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useSelector } from "react-redux"

export const useChartDimensions = (/** @param {any} chartId */ (chartId) => {
  return useSelector((state) => /** @type {any} */(state).charts[chartId]?.dimensions)
})
