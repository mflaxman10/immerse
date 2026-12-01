// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useSelector } from "react-redux"

export const useChartAddon = (/** @param {any} chartAddonId */ (chartAddonId) => {
  return useSelector((state) => /** @type {any} */(state).chartAddons?.[chartAddonId])
})
