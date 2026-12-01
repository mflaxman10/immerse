// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

// @heavyai/d3-combo-chart ships no TypeScript types; the import-shims
// re-export loses the only symbol imported from .ts files.
declare module "import-shims/heavyai-d3-combo-chart" {
  export const autoFormatter: (
    spec: any
  ) => ((value: any, key?: any) => any) | undefined
  export const Chart: any
  export const d3: any
}
