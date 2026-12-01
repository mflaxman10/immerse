// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

// @heavyai/data-layer ships no TypeScript types; declare the members consumed
// by typed files (raster export SQL parser).
declare module "@heavyai/data-layer" {
  export const createParser: () => {
    writeSQL: (spec: any) => string
    parseDataState: (state: any, parser?: any) => any
  }
}
