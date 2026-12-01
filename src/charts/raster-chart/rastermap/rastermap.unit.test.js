// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import "charts/chart-definitions"
import { CHART_TYPES, CHARTS, backendCharts } from "constants/charts"
import {
  isLayerValid,
  isRasterChart,
  isMultiLayer,
  isGeoChart,
  isRasterChartButNotGeoheat,
  isBERendered,
  pointValue
} from "charts/raster-chart/raster-utils"

describe("Rastermap chart type", () => {
  it("registers under the rastermap type constant", () => {
    expect(/** @type {any} */(CHART_TYPES).RASTERMAP).toEqual("rastermap")
    expect(backendCharts).toContain("rastermap")
  })

  it("requires x and y measures; the color slot is optional", () => {
    const measures = /** @type {any} */(CHARTS).rastermap.measures
    expect(measures.map((/** @param {any} m */ (m) => m.name))).toEqual(["x", "y", "color"])
    expect(measures.map((/** @param {any} m */ (m) => m.required))).toEqual([true, true, false])
    expect(/** @type {any} */(CHARTS).rastermap.minMeasures).toBe(2)
    expect(/** @type {any} */(CHARTS).rastermap.minDimensions).toBe(0)
    expect(/** @type {any} */(CHARTS).rastermap.maxDimensions).toBe(0)
  })

  it("is classified as a multi-layer backend-rendered geo chart", () => {
    expect(isRasterChart("rastermap")).toBe(true)
    expect(isMultiLayer("rastermap")).toBe(true)
    expect(isGeoChart("rastermap")).toBe(true)
    expect(isRasterChartButNotGeoheat("rastermap")).toBe(true)
    expect(isBERendered("rastermap")).toBe(true)
  })

  it("is valid when x and y are bound; the color slot may be empty", () => {
    const makeMeasures = /** @param {any} x @param {any} y @param {any} color */
(x, y, color) => [
      { name: "x", value: x, isRequired: true },
      { name: "y", value: y, isRequired: true },
      { name: "color", value: color, isRequired: false }
    ]
    expect(
      isLayerValid({
        type: "rastermap",
        measures: makeMeasures("raster_lon", "raster_lat", "value")
      })
    ).toBe(true)
    // unbound OPTIONAL color slot — native raster encoding
    expect(
      isLayerValid({
        type: "rastermap",
        measures: makeMeasures("raster_lon", "raster_lat", null)
      })
    ).toBe(true)
    // empty optional slot stripped entirely — 2-entry measures array
    expect(
      isLayerValid({
        type: "rastermap",
        measures: makeMeasures("raster_lon", "raster_lat", null).slice(0, 2)
      })
    ).toBe(true)
    // unbound required x — invalid
    expect(
      isLayerValid({
        type: "rastermap",
        measures: makeMeasures("raster_lon", null, "value")
      })
    ).toBe(false)
    // isError on any slot — invalid
    expect(
      isLayerValid({
        type: "rastermap",
        measures: [
          ...makeMeasures("raster_lon", "raster_lat", "value").slice(0, 2),
          { name: "color", value: null, isError: true }
        ]
      })
    ).toBe(false)
    expect(isLayerValid({ type: "rastermap", measures: [] })).toBe(false)
  })

  it("maps POINT measures to ST_X/ST_Y expressions via pointValue", () => {
    const measures = [
      { name: "x", type: "POINT", value: "geom" },
      { name: "y", type: "POINT", value: "geom" }
    ]
    expect(pointValue(measures, 0)).toEqual("ST_X(geom)")
    expect(pointValue(measures, 1)).toEqual("ST_Y(geom)")
  })

  describe("truecolor packed-rgb emission", () => {
    const baseSpec = {
      measures: [
        { name: "x", value: "raster_lon" },
        { name: "y", value: "raster_lat" },
        { name: "color", value: "r" }
      ],
      color: {
        type: "rgb",
        bands: { r: "r", g: "g", b: "b" },
        val: ["#115f9a"]
      }
    }

    it("emits the packed column with explicit null scale when the spec is rgb+bands", async () => {
      const { getRastermapLayerState, PACKED_RGBA_FIELD } = await import(
        "charts/raster-chart/rastermap"
      )
      const state = getRastermapLayerState(baseSpec)
      expect(/** @type {any} */(state.encoding).color).toEqual({
        field: PACKED_RGBA_FIELD,
        type: "quantitative",
        // heavydb only takes the packed-RGBA passthrough when NO scale is
        // present — null suppresses charting's default scale materialization
        scale: null
      })
    })

    it("falls back to the scalar colormap encoding without a bands mapping", async () => {
      const { getRastermapLayerState } = await import(
        "charts/raster-chart/rastermap"
      )
      const state = getRastermapLayerState({
        ...baseSpec,
        color: { type: "rgb", val: ["#115f9a"] }
      })
      expect(/** @type {any} */(state.encoding).color.field).toEqual("r")
      expect(/** @type {any} */(state.encoding).color.scale).toBeDefined()
    })

    it("keeps the scalar colormap encoding for quantitative color specs", async () => {
      const { getRastermapLayerState } = await import(
        "charts/raster-chart/rastermap"
      )
      const state = getRastermapLayerState({
        ...baseSpec,
        color: { type: "quantitative", val: ["#115f9a"] }
      })
      expect(/** @type {any} */(state.encoding).color.field).toEqual("r")
      expect(/** @type {any} */(state.encoding).color.scale.range).toEqual(["#115f9a"])
    })
  })

  describe("truecolor auto-synthesis (fsRgbFallback port)", () => {
    /** @type {any} */
let synthesizeRgbColorSpec
    beforeAll(async () => {
      ;({ synthesizeRgbColorSpec } = await import(
        "charts/raster-chart/rastermap"
      ))
    })

    const unbound = {
      dataSource: "tbl",
      measures: [
        { name: "x", value: "raster_lon" },
        { name: "y", value: "raster_lat" },
        { name: "color", value: null }
      ],
      color: { type: "quantitative", val: ["#115f9a"] }
    }

    it("synthesizes rgb spec when color unbound and packed column present", () => {
      /** @type {any} */
const out = synthesizeRgbColorSpec(unbound, [
        "raster_lon",
        "raster_lat",
        "r",
        "g",
        "b",
        "packed_rgba"
      ])
      expect(out.color.type).toBe("rgb")
      expect(out.color.bands).toEqual({ r: "r", g: "g", b: "b" })
    })

    it("detects band_1_N families and alpha", () => {
      /** @type {any} */
const out = synthesizeRgbColorSpec(unbound, [
        "raster_lon",
        "raster_lat",
        "band_1_1",
        "band_1_2",
        "band_1_3",
        "band_1_4",
        "packed_rgba"
      ])
      expect(out.color.type).toBe("rgba")
      expect(out.color.bands).toEqual({
        r: "band_1_1",
        g: "band_1_2",
        b: "band_1_3",
        a: "band_1_4"
      })
    })

    it("strips table-qualified metadata keys", () => {
      /** @type {any} */
const out = synthesizeRgbColorSpec(unbound, [
        "tbl.raster_lon",
        "tbl.packed_rgba"
      ])
      expect(out.color.type).toBe("rgb")
    })

    it("does not fire without the packed column", () => {
      expect(synthesizeRgbColorSpec(unbound, ["r", "g", "b"])).toBe(unbound)
    })

    it("does not fire when the color measure is bound", () => {
      const bound = {
        ...unbound,
        measures: [...unbound.measures.slice(0, 2), { name: "color", value: "r" }]
      }
      expect(synthesizeRgbColorSpec(bound, ["packed_rgba"])).toBe(bound)
    })

    it("does not override an existing rgb/rgba spec", () => {
      const rgb = { ...unbound, color: { type: "rgb", bands: { r: "r" } } }
      expect(synthesizeRgbColorSpec(rgb, ["packed_rgba"])).toBe(rgb)
    })

    it("passes through degenerate inputs unchanged", () => {
      expect(synthesizeRgbColorSpec(null, [])).toBe(null)
      expect(synthesizeRgbColorSpec(unbound, null)).toBe(unbound)
    })
  })

  describe("selectDataSourceColumnNames", () => {
    /** @type {any} */
let selectDataSourceColumnNames
    beforeAll(async () => {
      ;({ selectDataSourceColumnNames } = await import(
        "charts/raster-chart/rastermap"
      ))
    })

    const stateWith = (/** @param {any} meta */ (meta) => ({
      dashboard: { dataSources: { tbl: { columnMetadata: meta } } }
    }))

    it("extracts bare column names from array-shaped metadata", () => {
      // the live redux shape: array of {column, label, table, ...}
      /** @type {any} */
const names = selectDataSourceColumnNames(
        stateWith([
          { column: "raster_lon", label: "raster_lon", table: "tbl" },
          { column: "packed_rgba", label: "packed_rgba", table: "tbl" }
        ]),
        "tbl"
      )
      expect(names).toEqual(["raster_lon", "packed_rgba"])
    })

    it("extracts keys from object-keyed metadata", () => {
      /** @type {any} */
const names = selectDataSourceColumnNames(
        stateWith({ raster_lon: {}, packed_rgba: {} }),
        "tbl"
      )
      expect(names).toEqual(["raster_lon", "packed_rgba"])
    })

    it("returns empty for missing datasource or metadata", () => {
      expect(selectDataSourceColumnNames(stateWith(null), "tbl")).toEqual([])
      expect(selectDataSourceColumnNames(stateWith([]), "nope")).toEqual([])
      expect(selectDataSourceColumnNames({}, "tbl")).toEqual([])
      expect(selectDataSourceColumnNames(null, "tbl")).toEqual([])
    })

    it("filters degenerate array entries", () => {
      /** @type {any} */
const names = selectDataSourceColumnNames(
        stateWith([null, { column: "a" }, {}]),
        "tbl"
      )
      expect(names).toEqual(["a"])
    })
  })

  describe("synthesis-to-emission chain", () => {
    it("a synthesized spec produces the packed scale-less emission", async () => {
      const { synthesizeRgbColorSpec, getRastermapLayerState, PACKED_RGBA_FIELD } =
        await import("charts/raster-chart/rastermap")
      const unbound = {
        dataSource: "tbl",
        measures: [
          { name: "x", value: "raster_lon" },
          { name: "y", value: "raster_lat" },
          { name: "color", value: null }
        ],
        color: { type: "quantitative", val: ["#115f9a"] }
      }
      // the exact dashboard-1336-chart-2 regression canary: unbound color on
      // a packed-capable source must end up on the packed-RGBA render path
      const synthesized = synthesizeRgbColorSpec(unbound, [
        "raster_lon",
        "raster_lat",
        "r",
        "g",
        "b",
        "packed_rgba"
      ])
      const state = getRastermapLayerState(synthesized)
      expect(/** @type {any} */(state.encoding).color).toEqual({
        field: PACKED_RGBA_FIELD,
        type: "quantitative",
        scale: null
      })
    })

    it("a table without packed_rgba stays on the default-fill path", async () => {
      const { synthesizeRgbColorSpec, getRastermapLayerState, PACKED_RGBA_FIELD } =
        await import("charts/raster-chart/rastermap")
      const unbound = {
        dataSource: "tbl",
        measures: [
          { name: "x", value: "raster_lon" },
          { name: "y", value: "raster_lat" },
          { name: "color", value: null }
        ],
        color: { type: "quantitative", val: ["#115f9a"] }
      }
      const unsynthesized = synthesizeRgbColorSpec(unbound, ["r", "g", "b"])
      const state = getRastermapLayerState(unsynthesized)
      // unbound + unsynthesized emits NO color encoding at all — the layer
      // renders the default fill (black), never the packed truecolor path
      expect(/** @type {any} */(state.encoding).color?.field ?? null).not.toBe(PACKED_RGBA_FIELD)
    })
  })
})
