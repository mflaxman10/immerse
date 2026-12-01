// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const getNumberChartData = (/** @param {any} chart */ (chart, data = {}) => {
  return /** @type {any} */(data)["groupAll/value:undefined"]?.[0]?.val
})

export default getNumberChartData
