// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { useSelector } from "react-redux"

export const useIsUserGeneratedFilter = (/** @param {any} filterName */ (filterName) => {
  const filter = useSelector((state) =>
    /** @type {any} */(state).omnifilters.find((/** @param {any} f */ (f) => f.name === filterName))
  )
  return filter?.userGenerated || false
})
