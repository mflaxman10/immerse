// SPDX-License-Identifier: Apache-2.0

/**
 * Regression tests for dynamic DGGS bbox-filter emission.
 *
 * Dynamic DGGS union views (geoTable names ending in `_dyn`) expose geom as a
 * post-aggregation computed expression. After view expansion the bbox bounds
 * functions (ST_XMax etc.) cannot bind — they require physical geo columns —
 * so the backend throws "Could not bind ST_XMax_Bounds(GEOMETRY(POLYGON...))".
 *
 * Layer-1 contract (commit 7173f6d, validated end-to-end in production
 * 2026-11-30 on dashboard 675): v3 `_dyn` views carry xmin/xmax/ymin/ymax as
 * plain DOUBLE columns computed by constructor-fused backend UDFs, and `_dyn`
 * geoTables emit viewport clipping as plain-column comparisons
 * (xmax >= sw.lng AND xmin <= ne.lng AND ...) with zero geo scalar functions.
 * Physical tables keep the ST_XMax(geom) path unchanged.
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

/** @param {any} geoTable */
function polyLayerState(geoTable) {
  return {
    data: [{ table: geoTable, attr: "geom" }],
    mark: { type: "poly", strokeColor: "black", strokeWidth: 1 },
    encoding: {
      color: {
        type: "quantitative",
        field: "mean_flame_ft",
        domain: [0, 100],
        range: ["black", "blue"]
      },
      geocol: "geom",
      geoTable
    },
    enableHitTesting: false
  }
}

/** @param {any} geoTable */
function genVegaFor(geoTable) {
  const layer = rasterLayer("polys")
  layer.setState(polyLayerState(geoTable))
  layer.crossfilter(mockCrossfilter())
  // _genVega is the wrapper that computes bboxFilter from the map bounds
  const vega = layer._genVega(mockChart(), "polys")
  return vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
}

describe("dynamic DGGS bbox-filter emission", () => {
  test("_dyn geoTable emits plain-column bounds filter, no geo scalar functions", () => {
    const sql = genVegaFor("glendale_bld_h3_dyn")
    // v3 views carry constructor-fused bounds as plain DOUBLE columns —
    // the viewport clip filters those directly (Layer 1 of the bounds plan)
    expect(sql).not.toMatch(/ST_XMax|ST_XMin|ST_YMax|ST_YMin/)
    expect(sql).toMatch(/xmax >=/)
    expect(sql).toMatch(/xmin <=/)
    expect(sql).toMatch(/ymax >=/)
    expect(sql).toMatch(/ymin <=/)
  })

  test("physical geoTable keeps bbox bounds filter", () => {
    const sql = genVegaFor("glendale_bld_h3_geo")
    expect(sql).toMatch(/ST_XMax/)
    expect(sql).toMatch(/ST_YMin/)
  })
})

describe("dynamic DGGS bbox crossfilter emission", () => {
  // eslint-disable-next-line global-require
  const { buildFilterSql } = require("vega/constants/filter-types")
  // eslint-disable-next-line global-require
  const {
    FILTER_TYPE_AND,
    FILTER_TYPE_BOUNDING_BOX,
    FILTER_TYPE_SIMPLE
  } = require("vega/constants/filter-type-constants")

  /** @param {any} dataSource */
function bboxGeoFilter(dataSource) {
    return {
      filterType: FILTER_TYPE_BOUNDING_BOX,
      dataSource,
      geoExpression: "geom",
      lonMin: -119,
      lonMax: -117,
      latMin: 33.5,
      latMax: 34.5
    }
  }

  /** @param {any} dataSource */
function resFilter(dataSource) {
    return {
      filterType: FILTER_TYPE_SIMPLE,
      dataSource,
      dataExpression: "res",
      dataType: "INTEGER",
      operator: "=",
      value: 9
    }
  }

  test("_dyn bbox inside AND compound produces no dangling AND", () => {
    const filter = {
      filterType: FILTER_TYPE_AND,
      filters: [bboxGeoFilter("glendale_bld_h3_dyn"), resFilter("glendale_bld_h3_dyn")]
    }
    const built = buildFilterSql([filter], "glendale_bld_h3_dyn")
    built.forEach(sql => {
      expect(sql).not.toMatch(/\(\s*AND/i)
      expect(sql).not.toMatch(/AND\s*\)/i)
      expect(sql).not.toMatch(/AND\s+AND/i)
      expect(sql).not.toMatch(/ST_XMax/)
    })
    // the resolution predicate must survive
    expect(built.join(" ")).toMatch(/res\s*=/)
  })

  test("physical-table bbox inside AND compound keeps bounds", () => {
    const filter = {
      filterType: FILTER_TYPE_AND,
      filters: [bboxGeoFilter("glendale_bld_h3_geo"), resFilter("glendale_bld_h3_geo")]
    }
    const built = buildFilterSql([filter], "glendale_bld_h3_geo")
    expect(built.join(" ")).toMatch(/ST_XMax/)
  })

  test("production shape: AND[empty-multisource, dyn-bbox, res] has no dangling AND", () => {
    // captured from dashboard 675 render SQL 2026-11-29:
    // WHERE ( AND 77=77 AND "res" = 9) — the leading empty fragment is a
    // multisource clause whose children all drop out for the _dyn datasource
    const {
      FILTER_TYPE_MULTISOURCE
    } = require("vega/constants/filter-type-constants")
    const multisourceEmpty = {
      filterType: FILTER_TYPE_MULTISOURCE,
      filtersByDataSource: {
        some_other_table: {
          filterType: FILTER_TYPE_SIMPLE,
          dataSource: "some_other_table",
          dataExpression: "foo",
          dataType: "FLOAT",
          operator: "=",
          value: 1
        }
      }
    }
    const filter = {
      filterType: FILTER_TYPE_AND,
      filters: [
        multisourceEmpty,
        bboxGeoFilter("glendale_bld_h3_dyn"),
        resFilter("glendale_bld_h3_dyn")
      ]
    }
    const built = buildFilterSql([filter], "glendale_bld_h3_dyn")
    built.forEach(sql => {
      expect(sql).not.toMatch(/\(\s*AND/i)
      expect(sql).not.toMatch(/AND\s*\)/i)
      expect(sql).not.toMatch(/AND\s+AND/i)
    })
    expect(built.join(" ")).toMatch(/res\s*=/)
  })
})


describe("dynamic DGGS choropleth render SQL composition", () => {
  /** @param {any} geoTable @param {any} filterStrings @param {any} globalFilter */
function genVegaWithFilters(geoTable, filterStrings, globalFilter) {
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState(geoTable))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => filterStrings,
      getGlobalFilterString: () => globalFilter
    })
    const vega = layer._genVega(mockChart(), "polys")
    return vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
  }

  test("_dyn empty bbox never leaves dangling AND before crossfilter fragments", () => {
    // production failure captured 2026-11-29 in render_vega payload:
    // WHERE ( AND 77=77 AND "res" = 9) AND ("res" = 9)
    // charting's non-join path prepends `${bboxFilter} AND ${filter}`
    // unconditionally — with the _dyn bbox skip, bboxFilter is "" and the
    // leading empty operand is a syntax error
    const sql = genVegaWithFilters(
      "glendale_bld_h3_dyn",
      ['77=77 AND "glendale_bld_h3_dyn"."res" = 9'],
      '"glendale_bld_h3_dyn"."res" = 9'
    )
    expect(sql).not.toMatch(/\(\s*AND/i)
    expect(sql).not.toMatch(/AND\s*\)/i)
    expect(sql).not.toMatch(/AND\s+AND/i)
    expect(sql).not.toMatch(/ST_XMax/)
    expect(sql).toMatch(/77=77/)
  })

  test("physical table keeps bbox prefix in composed filter", () => {
    const sql = genVegaWithFilters(
      "glendale_bld_h3_geo",
      ['"glendale_bld_h3_geo"."res" = 9'],
      ""
    )
    expect(sql).toMatch(/ST_XMax/)
    expect(sql).not.toMatch(/\(\s*AND/i)
  })

  test("_dyn layer ignores rowid selection filters in render SQL", () => {
    // the dggs slider stores the active resolution in chart.filters, which
    // choropleths otherwise interpret as rowid selections — producing
    // CASE WHEN rowid IN ('9') ... ELSE NULL and rendering every cell NULL.
    // dynamic views have no meaningful rowid selection semantics, so _dyn
    // layers must not emit the selection CASE at all.
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState("glendale_bld_h3_dyn"))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => [],
      getGlobalFilterString: () => ""
    })
    layer.filters = () => ["9"]
    const vega = layer._genVega(mockChart(), "polys")
    const sql = vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
    expect(sql).not.toMatch(/rowid IN/i)
    expect(sql).not.toMatch(/ELSE NULL/i)
  })

  test("physical layer keeps rowid selection CASE", () => {
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState("glendale_bld_h3_geo"))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => [],
      getGlobalFilterString: () => ""
    })
    layer.filters = () => ["12345"]
    const vega = layer._genVega(mockChart(), "polys")
    const sql = vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
    expect(sql).toMatch(/rowid/i)
  })

  test("_dyn layer projects popup columns into render SQL for hit-test cache", () => {
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState("glendale_bld_h3_dyn"))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => [],
      getGlobalFilterString: () => ""
    })
    layer.popupColumns([
      "res",
      "n_bld",
      "mean_flame_ft",
      "max_flame_ft",
      "n_extreme"
    ])
    const vega = layer._genVega(mockChart(), "polys")
    const sql = vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
    ;[
      "res",
      "n_bld",
      "mean_flame_ft",
      "max_flame_ft",
      "n_extreme"
    ].forEach(col => {
      expect(sql).toContain(`glendale_bld_h3_dyn.${col} AS ${col}`)
    })
    expect(sql).toContain("mean_flame_ft AS color")
  })

  test("_dyn popup projections dedupe and skip non-column or semantic entries", () => {
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState("glendale_bld_h3_dyn"))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => [],
      getGlobalFilterString: () => ""
    })
    layer.popupColumns([
      "res",
      "res",
      "glendale_bld_h3_dyn.n_bld",
      "other_table.max_flame_ft",
      "color",
      "color_attr",
      "geom",
      "rowid",
      "friendly label",
      "AVG(mean_flame_ft)"
    ])
    const vega = layer._genVega(mockChart(), "polys")
    const sql = vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
    expect((sql.match(/glendale_bld_h3_dyn\.res AS res/g) || []).length).toBe(1)
    expect((sql.match(/glendale_bld_h3_dyn\.n_bld AS n_bld/g) || []).length).toBe(1)
    expect((sql.match(/glendale_bld_h3_dyn\.geom AS geom/g) || []).length).toBe(1)
    expect(sql).not.toContain("other_table.max_flame_ft")
    expect(sql).not.toContain("friendly label")
    expect(sql).not.toContain("AVG(mean_flame_ft) AS AVG")
  })


  test("production shape validated 2026-11-30: bbox precedes 77=77 + res in the compound", () => {
    // captured server-side from dashboard 675 render SQL:
    // WHERE (glendale_bld_h3_dyn.xmax >= N AND glendale_bld_h3_dyn.xmin <= N
    //   AND glendale_bld_h3_dyn.ymax >= N AND glendale_bld_h3_dyn.ymin <= N
    //   AND 77=77 AND "res" = 9) AND ("res" = 9)
    // the bbox predicate must come before the crossfilter fragments inside
    // the same parenthesized compound — the render is viewport-clipped and
    // the UI counter reads viewport-rows-of-total ("310 of 69,987")
    const sql = genVegaWithFilters(
      "glendale_bld_h3_dyn",
      ['77=77 AND "glendale_bld_h3_dyn"."res" = 9'],
      '"glendale_bld_h3_dyn"."res" = 9'
    )
    const bboxPos = sql.search(/xmax >=/)
    const fragPos = sql.search(/77=77/)
    expect(bboxPos).toBeGreaterThanOrEqual(0)
    expect(fragPos).toBeGreaterThan(bboxPos)
    // all four bounds predicates present with correct comparison directions
    expect(sql).toMatch(/xmax >= -?[0-9.]/)
    expect(sql).toMatch(/xmin <= -?[0-9.]/)
    expect(sql).toMatch(/ymax >= -?[0-9.]/)
    expect(sql).toMatch(/ymin <= -?[0-9.]/)
  })

  test("physical layer does not gain extra popup projections", () => {
    const layer = rasterLayer("polys")
    layer.setState(polyLayerState("glendale_bld_h3_geo"))
    layer.crossfilter({
      getId: () => 1,
      getFilter: () => [],
      getGlobalFilterString: () => ""
    })
    layer.popupColumns(["res", "n_bld"])
    const vega = layer._genVega(mockChart(), "polys")
    const sql = vega && vega.data && vega.data[0] ? vega.data[0].sql || "" : ""
    expect(sql).not.toContain("glendale_bld_h3_geo.res AS res")
    expect(sql).not.toContain("glendale_bld_h3_geo.n_bld AS n_bld")
  })
})
