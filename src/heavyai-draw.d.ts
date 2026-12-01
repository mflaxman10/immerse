// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

// @heavyai/draw ships no TypeScript types; declare the members consumed by
// typed files (shape bbox indices, point transforms, math helpers).
declare module "import-shims/heavyai-draw" {
  export const AABox2d: {
    MINX: number
    MINY: number
    MAXX: number
    MAXY: number
  }
  export const Point2d: {
    create(x?: number, y?: number): [number, number]
    clone(p: number[]): [number, number]
    set(out: number[], x: number, y: number): number[]
    transformMat2d(out: number[], p: number[], m: any): number[]
  }
  export const Math: any
}
