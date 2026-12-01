// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  DGGS_CONFIG_VERSION,
  DGGS_RESOLUTION_RANGES,
  clampDggsResolution,
  getDggsResolutionRange,
  getLayerDggs,
  normalizeLegacyDggs,
  validateDggsConfig
} from "./dggs"

describe("dggs config model", () => {
  describe("getDggsResolutionRange", () => {
    it("returns full system ranges", () => {
      expect(getDggsResolutionRange("h3")).toEqual({ min: 0, max: 15 })
      expect(getDggsResolutionRange("s2")).toEqual({ min: 0, max: 30 })
      expect(getDggsResolutionRange("a5")).toEqual({ min: 0, max: 30 })
    })

    it("does not mutate the shared range table", () => {
      const range = getDggsResolutionRange("h3")
      range.max = 999
      expect(DGGS_RESOLUTION_RANGES.h3.max).toBe(15)
    })
  })

  describe("clampDggsResolution", () => {
    it("clamps into the system range", () => {
      expect(clampDggsResolution("h3", -4)).toBe(0)
      expect(clampDggsResolution("h3", 99)).toBe(15)
      expect(clampDggsResolution("s2", 22)).toBe(22)
      expect(clampDggsResolution("a5", 31)).toBe(30)
    })

    it("rounds fractional resolutions and handles non-numbers", () => {
      expect(clampDggsResolution("h3", 7.6)).toBe(8)
      expect(clampDggsResolution("h3", NaN)).toBe(0)
      expect(clampDggsResolution("h3", "9")).toBe(9)
    })
  })

  describe("validateDggsConfig", () => {
    const validConfig = {
      version: DGGS_CONFIG_VERSION,
      system: "h3",
      mode: "dynamic",
      resolution: 8
    }

    it("accepts a minimal valid config", () => {
      expect(validateDggsConfig(validConfig)).toEqual({
        valid: true,
        errors: []
      })
    })

    it("accepts a fully-populated valid config", () => {
      const full = {
        ...validConfig,
        system: "s2",
        mode: "materialized",
        resolution: 12,
        levels: { min: 4, max: 16, values: [4, 8, 12, 16], stats: {} },
        assignment: { type: "lonlat", lonColumn: "lon", latColumn: "lat" },
        geometry: { type: "engine" },
        cap: 10000
      }
      expect(validateDggsConfig(full).valid).toBe(true)
    })

    it("rejects non-object input", () => {
      expect(validateDggsConfig(null).valid).toBe(false)
      expect(validateDggsConfig("h3").valid).toBe(false)
    })

    it("rejects bad version/system/mode", () => {
      expect(validateDggsConfig({ ...validConfig, version: 2 }).valid).toBe(
        false
      )
      expect(
        validateDggsConfig({ ...validConfig, system: "isea3h" }).valid
      ).toBe(false)
      expect(validateDggsConfig({ ...validConfig, mode: "static" }).valid).toBe(
        false
      )
    })

    it("rejects out-of-range resolutions per system", () => {
      expect(validateDggsConfig({ ...validConfig, resolution: 16 }).valid).toBe(
        false
      )
      expect(
        validateDggsConfig({ ...validConfig, system: "s2", resolution: 30 })
          .valid
      ).toBe(true)
      expect(
        validateDggsConfig({ ...validConfig, system: "s2", resolution: 31 })
          .valid
      ).toBe(false)
    })

    it("validates the assignment union", () => {
      expect(
        validateDggsConfig({
          ...validConfig,
          assignment: { type: "lonlat", lonColumn: "lon" }
        }).valid
      ).toBe(false)
      expect(
        validateDggsConfig({
          ...validConfig,
          assignment: { type: "point", pointColumn: "geom" }
        }).valid
      ).toBe(true)
      expect(
        validateDggsConfig({
          ...validConfig,
          assignment: { type: "base-cell" }
        }).valid
      ).toBe(false)
      expect(
        validateDggsConfig({
          ...validConfig,
          assignment: { type: "resolution-columns", columns: { 8: "h3_8" } }
        }).valid
      ).toBe(true)
      expect(
        validateDggsConfig({
          ...validConfig,
          assignment: { type: "bogus" }
        }).valid
      ).toBe(false)
    })

    it("validates the geometry union", () => {
      expect(
        validateDggsConfig({
          ...validConfig,
          geometry: { type: "dimension-join", column: "geom" }
        }).valid
      ).toBe(true)
      expect(
        validateDggsConfig({
          ...validConfig,
          geometry: { type: "materialized-column" }
        }).valid
      ).toBe(false)
      expect(
        validateDggsConfig({ ...validConfig, geometry: { type: "engine" } })
          .valid
      ).toBe(true)
      expect(
        validateDggsConfig({ ...validConfig, geometry: { type: "nope" } }).valid
      ).toBe(false)
    })

    it("validates levels and cap", () => {
      expect(
        validateDggsConfig({ ...validConfig, levels: { min: 0 } }).valid
      ).toBe(false)
      expect(validateDggsConfig({ ...validConfig, cap: 0 }).valid).toBe(false)
      expect(validateDggsConfig({ ...validConfig, cap: 500 }).valid).toBe(true)
    })
  })

  describe("normalizeLegacyDggs", () => {
    it("passes through normalized configs, clamping resolution", () => {
      const normalized = normalizeLegacyDggs({
        version: 1,
        system: "h3",
        mode: "dynamic",
        resolution: 99
      })
      expect(normalized).toEqual({
        version: 1,
        system: "h3",
        mode: "dynamic",
        resolution: 15
      })
    })

    it("normalizes bare legacy configs without version/mode", () => {
      expect(normalizeLegacyDggs({ system: "s2", resolution: 10 })).toEqual({
        version: 1,
        system: "s2",
        mode: "dynamic",
        resolution: 10
      })
    })

    it("normalizes patch-era shapes", () => {
      expect(normalizeLegacyDggs({ dggs: "h3", res: 6 })).toEqual({
        version: 1,
        system: "h3",
        mode: "dynamic",
        resolution: 6
      })
      expect(normalizeLegacyDggs({ binShape: "a5", level: 3 })).toEqual({
        version: 1,
        system: "a5",
        mode: "dynamic",
        resolution: 3
      })
    })

    it("coerces numeric-string resolutions", () => {
      expect(
        normalizeLegacyDggs({ system: "h3", resolution: "7" })!.resolution
      ).toBe(7)
    })

    it("preserves optional fields and materialized mode", () => {
      const normalized = normalizeLegacyDggs({
        system: "h3",
        resolution: 4,
        mode: "materialized",
        cap: 100,
        levels: { min: 0, max: 10 },
        assignment: { type: "point", pointColumn: "geom" },
        geometry: { type: "materialized-column", column: "geom_h3" }
      })
      expect(normalized!.mode).toBe("materialized")
      expect(normalized!.cap).toBe(100)
      expect(normalized!.levels).toEqual({ min: 0, max: 10 })
      expect(normalized!.assignment).toEqual({
        type: "point",
        pointColumn: "geom"
      })
      expect(normalized!.geometry).toEqual({
        type: "materialized-column",
        column: "geom_h3"
      })
    })

    it("returns null when no usable dggs information is present", () => {
      expect(normalizeLegacyDggs(null)).toBeNull()
      expect(normalizeLegacyDggs({})).toBeNull()
      expect(
        normalizeLegacyDggs({ system: "unknown", resolution: 4 })
      ).toBeNull()
      expect(normalizeLegacyDggs({ resolution: 4 })).toBeNull()
    })
  })

  describe("getLayerDggs", () => {
    const dggs = { system: "h3", resolution: 5 }

    it("reads chart-level config for single-layer charts", () => {
      expect(getLayerDggs({ dggs }, null)).toMatchObject({
        system: "h3",
        resolution: 5,
        version: 1
      })
    })

    it("reads layer config for multilayer charts", () => {
      const chart = {
        layers: [{ dggs }, { dggs: { system: "s2", resolution: 12 } }]
      }
      expect(getLayerDggs(chart, 0)).toMatchObject({
        system: "h3",
        resolution: 5
      })
      expect(getLayerDggs(chart, 1)).toMatchObject({
        system: "s2",
        resolution: 12
      })
    })

    it("falls back to chart-level config when a layer carries none", () => {
      const chart = {
        dggs,
        layers: [{ type: "backendChoropleth" }, { type: "pointmap" }]
      }
      expect(getLayerDggs(chart, 0)).toMatchObject({ system: "h3" })
    })

    it("reads the single layer's config for single-layer charts with a layers array", () => {
      const chart = { layers: [{ dggs }] }
      expect(getLayerDggs(chart, null)).toMatchObject({ system: "h3" })
    })

    it("returns null when nothing carries dggs config", () => {
      expect(getLayerDggs({}, null)).toBeNull()
      expect(getLayerDggs({ layers: [{}] }, 0)).toBeNull()
      expect(getLayerDggs(null, null)).toBeNull()
    })
  })
})
