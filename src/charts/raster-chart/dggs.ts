// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * Source-native DGGS (Discrete Global Grid System) configuration model.
 *
 * This module is the typed/versioned groundwork for dynamic DGGS support.
 * It deliberately contains NO SQL generation — the GPU scalar functions and
 * vega emission are built separately. Everything here is pure state shape,
 * validation, normalization and resolution-range metadata.
 *
 * The config object is persisted per raster layer (`chart.layers[i].dggs`)
 * for multilayer charts and on the chart itself (`chart.dggs`) for
 * single-layer charts, mirroring how other layer settings travel through
 * save/set raster layer reducers.
 */

export const DGGS_CONFIG_VERSION = 1

export type DggsSystem = "h3" | "s2" | "a5"
export type DggsMode = "dynamic" | "materialized"

export const DGGS_SYSTEMS: DggsSystem[] = ["h3", "s2", "a5"]

/**
 * Valid resolution ranges per system. These are the full system ranges —
 * clamping to data-dependent level stats happens elsewhere (not yet built).
 */
export const DGGS_RESOLUTION_RANGES: Record<
  DggsSystem,
  { min: number; max: number }
> = {
  h3: { min: 0, max: 15 },
  s2: { min: 0, max: 30 },
  a5: { min: 0, max: 30 }
}

/**
 * How source rows are assigned to grid cells:
 * - lonlat: separate longitude/latitude columns
 * - point: a single point/geometry column
 * - base-cell: a column of cell ids at the system's base resolution
 * - resolution-columns: per-resolution materialized cell id columns
 */
export type DggsAssignment =
  | { type: "lonlat"; lonColumn: string; latColumn: string }
  | { type: "point"; pointColumn: string }
  | { type: "base-cell"; cellColumn: string }
  | {
      type: "resolution-columns"
      columns: Record<number, string>
    }

/**
 * How cell geometry is obtained for rendering:
 * - dimension-join: join against a geometry dimension/table column
 * - materialized-column: geometry materialized in a column of the source table
 * - engine: computed on the fly by engine (GPU scalar) functions
 */
export type DggsGeometry =
  | { type: "dimension-join"; column: string; table?: string }
  | { type: "materialized-column"; column: string }
  | { type: "engine" }

export type DggsLevels = {
  min: number
  max: number
  values?: number[]
  stats?: Record<string, any>
}

export type DggsConfig = {
  version: typeof DGGS_CONFIG_VERSION
  system: DggsSystem
  mode: DggsMode
  resolution: number
  levels?: DggsLevels
  assignment?: DggsAssignment
  geometry?: DggsGeometry
  cap?: number
}

export function getDggsResolutionRange(
  system: DggsSystem
): { min: number; max: number } {
  const range = DGGS_RESOLUTION_RANGES[system]
  if (!range) {
    // Unknown systems fall back to the widest supported range rather than crashing
    return { min: 0, max: 30 }
  }
  return { ...range }
}

export function clampDggsResolution(
  system: DggsSystem,
  resolution: unknown
): number {
  const { min, max } = getDggsResolutionRange(system)
  const asNumber = Number(resolution)
  if (!Number.isFinite(asNumber)) {
    return min
  }
  return Math.min(max, Math.max(min, Math.round(asNumber)))
}

function isPlainObject(value: any): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function validateAssignment(assignment: any, errors: string[]): void {
  if (assignment === undefined) {
    return
  }
  if (!isPlainObject(assignment) || typeof assignment.type !== "string") {
    errors.push("assignment must be an object with a type")
    return
  }
  switch (assignment.type) {
    case "lonlat":
      if (!assignment.lonColumn || !assignment.latColumn) {
        errors.push("lonlat assignment requires lonColumn and latColumn")
      }
      break
    case "point":
      if (!assignment.pointColumn) {
        errors.push("point assignment requires pointColumn")
      }
      break
    case "base-cell":
      if (!assignment.cellColumn) {
        errors.push("base-cell assignment requires cellColumn")
      }
      break
    case "resolution-columns":
      if (!isPlainObject(assignment.columns)) {
        errors.push("resolution-columns assignment requires a columns map")
      }
      break
    default:
      errors.push(`unknown assignment type: ${assignment.type}`)
  }
}

function validateGeometry(geometry: any, errors: string[]): void {
  if (geometry === undefined) {
    return
  }
  if (!isPlainObject(geometry) || typeof geometry.type !== "string") {
    errors.push("geometry must be an object with a type")
    return
  }
  switch (geometry.type) {
    case "dimension-join":
      if (!geometry.column) {
        errors.push("dimension-join geometry requires a column")
      }
      break
    case "materialized-column":
      if (!geometry.column) {
        errors.push("materialized-column geometry requires a column")
      }
      break
    case "engine":
      break
    default:
      errors.push(`unknown geometry type: ${geometry.type}`)
  }
}

export function validateDggsConfig(
  config: any
): {
  valid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (!isPlainObject(config)) {
    return { valid: false, errors: ["dggs config must be an object"] }
  }

  if (config.version !== DGGS_CONFIG_VERSION) {
    errors.push(`version must be ${DGGS_CONFIG_VERSION}`)
  }

  if (!DGGS_SYSTEMS.includes(config.system)) {
    errors.push(`system must be one of ${DGGS_SYSTEMS.join(", ")}`)
  }

  if (config.mode !== "dynamic" && config.mode !== "materialized") {
    errors.push("mode must be 'dynamic' or 'materialized'")
  }

  if (!Number.isFinite(config.resolution)) {
    errors.push("resolution must be a finite number")
  } else if (DGGS_SYSTEMS.includes(config.system)) {
    const { min, max } = getDggsResolutionRange(config.system)
    if (config.resolution < min || config.resolution > max) {
      errors.push(
        `resolution ${config.resolution} out of range for ${config.system} (${min}-${max})`
      )
    }
  }

  if (config.levels !== undefined) {
    if (
      !isPlainObject(config.levels) ||
      !Number.isFinite(config.levels.min) ||
      !Number.isFinite(config.levels.max)
    ) {
      errors.push("levels must be an object with numeric min and max")
    }
  }

  if (
    config.cap !== undefined &&
    (!Number.isFinite(config.cap) || config.cap < 1)
  ) {
    errors.push("cap must be a positive number")
  }

  validateAssignment(config.assignment, errors)
  validateGeometry(config.geometry, errors)

  return { valid: errors.length === 0, errors }
}

/**
 * Tolerantly normalize arbitrary/patch-era persisted shapes into a valid
 * version-1 DggsConfig. Returns null when the input carries no usable DGGS
 * information at all.
 *
 * Accepted legacy shapes include:
 * - bare `{ system: "h3", resolution: 8 }` (no version/mode)
 * - patch-era `{ dggs: "h3", res: 8 }` or `{ binShape: "s2", level: 10 }`
 * - resolution given as a numeric string
 * Out-of-range resolutions are clamped into the system range.
 */
export function normalizeLegacyDggs(raw: any): DggsConfig | null {
  if (!isPlainObject(raw)) {
    return null
  }

  // Already-normalized configs pass through (with resolution clamped)
  const system: DggsSystem | undefined = DGGS_SYSTEMS.includes(raw.system)
    ? raw.system
    : DGGS_SYSTEMS.includes(raw.dggs)
    ? raw.dggs
    : DGGS_SYSTEMS.includes(raw.binShape)
    ? raw.binShape
    : undefined

  if (!system) {
    return null
  }

  const rawResolution = raw.resolution ?? raw.res ?? raw.level
  const resolution = clampDggsResolution(
    system,
    rawResolution === undefined || rawResolution === null
      ? getDggsResolutionRange(system).min
      : Number(rawResolution)
  )

  const mode: DggsMode =
    raw.mode === "materialized" ? "materialized" : "dynamic"

  const normalized: DggsConfig = {
    version: DGGS_CONFIG_VERSION,
    system,
    mode,
    resolution
  }

  if (isPlainObject(raw.levels)) {
    normalized.levels = { ...raw.levels }
  }
  if (isPlainObject(raw.assignment)) {
    normalized.assignment = { ...raw.assignment } as DggsAssignment
  }
  if (isPlainObject(raw.geometry)) {
    normalized.geometry = { ...raw.geometry } as DggsGeometry
  }
  if (Number.isFinite(raw.cap)) {
    normalized.cap = raw.cap
  }

  return normalized
}

/**
 * Resolve the effective dggs config for a layer of a chart.
 *
 * Multilayer charts (more than one layer, or an explicit layerIndex into a
 * layers array) read from `layers[layerIndex].dggs`; single-layer charts
 * read from `chart.dggs`. Falls back to the chart-level config when a layer
 * carries none, so mixed-era dashboards keep rendering. All results pass
 * through normalizeLegacyDggs so consumers always see version-1 shape.
 */
export function getLayerDggs(
  chartState: any,
  layerIndex?: number | null
): DggsConfig | null {
  if (!isPlainObject(chartState)) {
    return null
  }

  const layers = chartState.layers
  const hasLayers = Array.isArray(layers) && layers.length > 0
  const isMultilayer = hasLayers && layers.length > 1

  if (
    typeof layerIndex === "number" &&
    hasLayers &&
    layers[layerIndex] &&
    layers[layerIndex].dggs
  ) {
    return normalizeLegacyDggs(layers[layerIndex].dggs)
  }

  if (isMultilayer && typeof layerIndex === "number") {
    // explicit layer in a multilayer chart without its own config:
    // fall back to chart-level config below
  } else if (!isMultilayer && hasLayers && layers.length === 1) {
    const single = normalizeLegacyDggs(layers[0]?.dggs)
    if (single) {
      return single
    }
  }

  return normalizeLegacyDggs(chartState.dggs)
}
