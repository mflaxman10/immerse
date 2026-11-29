// SPDX-License-Identifier: Apache-2.0

/**
 * Regression tests for dynamic DGGS bbox-filter emission.
 *
 * Dynamic DGGS union views (geoTable names ending in `_dyn`) expose geom as a
 * post-aggregation computed expression. After view expansion the bbox bounds
 * functions (ST_XMax etc.) cannot bind — they require physical geo columns —
 * so the backend throws "Could not bind ST_XMax_Bounds(GEOMETRY(POLYGON...))".
 * The emission path must skip bbox filters for `_dyn` geoTables and keep them
 * for ordinary physical tables.
 */

import rasterLayer from "@heavyai/charting/src/mixins/raster-layer"

const BOUNDS = { _sw: { lng: -119, lat: 33.5 }, _ne: { lng: -117, lat: 34.5 } }

function mockChart() {
  return {
    map: () => ({ getBounds: () => BOUNDS }),
    useGeoTypes: () => false,
    getDataRenderBounds: () => null,
    _updateXAndYScales: () => null
  }
}

function mockCrossfilter() {
  return {
    getId: () => 1,
    getFilter: () => [],
    getGlobalFilterString: () => ""
  }
}

function polyLayerState(geoTable) {
  return {
    data: [{ table: geoTable, attr: "geom" }],
    mark: { type: "poly", strokeColor: "black", strokeWidth: 1 },
    encoding: {
      color: {
        type: "quantitative",
        aggregate: "AVG(mean_flame_ft)",
        domain: [0, 100],
        range: ["black", "blue"]
      },
      geocol: "geom",
      geoTable
    },
    enableHitTesting: false
  }
}

function genVegaFor(geoTable) {
  const layer = rasterLayer("polys")
  layer.setState(polyLayerState(geoTable))
  layer.crossfilter(mockCrossfilter())
  // _genVega is the wrapper that computes bboxFilter from the map bounds
  const vega = layer._genVega(mockChart(), "polys")
  return vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
}

describe("dynamic DGGS bbox-filter emission", () => {
  test("_dyn geoTable emits no bbox bounds functions", () => {
    const sql = genVegaFor("glendale_bld_h3_dyn")
    expect(sql).not.toMatch(/ST_XMax|ST_XMin|ST_YMax|ST_YMin/)
  })

  test("physical geoTable keeps bbox bounds filter", () => {
    const sql = genVegaFor("glendale_bld_h3_geo")
    expect(sql).toMatch(/ST_XMax/)
    expect(sql).toMatch(/ST_YMin/)
  })
})
