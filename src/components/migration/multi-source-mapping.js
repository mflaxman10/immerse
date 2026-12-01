// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const createMultiSourceMap = (/** @param {any} defaultLayerId */ (defaultLayerId) => ({
  "0": { layerId: defaultLayerId, dimension: 0, measure: 0 },
  dimension: 0,
  measure: 0,
  layerId: defaultLayerId
}))

export default createMultiSourceMap
