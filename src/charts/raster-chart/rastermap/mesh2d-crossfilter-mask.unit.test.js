import rasterLayerMesh2dMixin from "@heavyai/charting/src/mixins/raster-layer-mesh2d-mixin"

describe("mesh2d crossfilter opacity mask", () => {
  it("translates filter predicates into a dense-grid-safe CASE opacity mask", () => {
    const layer = {}
    rasterLayerMesh2dMixin(layer)
    ;/** @type {any} */(layer).setState({
      transform: [{ rasterMesh2d: {} }],
      mark: { type: "mesh2d" },
      encoding: {
        longitude: { field: "raster_lon", label: "longitude" },
        latitude: { field: "raster_lat", label: "latitude" },
        color: {
          field: "value",
          type: "quantitative",
          scale: { domain: "auto", range: ["#CCCCCC", "#999999"], clamp: true }
        },
        fillOpacity: {
          field: "immerse_cf_mask",
          type: "quantitative",
          scale: { domain: [0, 1], range: [0.15, 1] }
        }
      },
      enableHitTesting: false
    })
    const mockChart = { _getPixelRatio: () => 1, usePixelRatio: () => 1, useGeoTypes: () => true }
    const out = /** @type {any} */(layer).__genVega({
      chart: mockChart,
      table: "my_table",
      filter: "my_table.col > 5",
      globalFilter: "",
      lastFilteredSize: 0,
      pixelRatio: 1,
      layerName: "lyr"
    })
    console.log("MARKS:", JSON.stringify(out.marks))
    console.log("TRANSFORMS:", JSON.stringify(out.data.slice(1)))

    // globalFilter AND-combination
    const out2 = /** @type {any} */(layer).__genVega({
      chart: mockChart,
      table: "my_table",
      filter: "my_table.col > 5",
      globalFilter: "my_table.region = 3",
      lastFilteredSize: 0,
      pixelRatio: 1,
      layerName: "lyr"
    })
    expect(out2.data[0].sql).toContain(
      "CASE WHEN (my_table.col > 5) AND (my_table.region = 3) THEN 1 ELSE 0 END"
    )
    expect(out2.data[0].sql).not.toContain("WHERE")

    // no filters: mask is constant 1, query stays dense
    const out3 = /** @type {any} */(layer).__genVega({
      chart: mockChart,
      table: "my_table",
      filter: "",
      globalFilter: "",
      lastFilteredSize: 0,
      pixelRatio: 1,
      layerName: "lyr"
    })
    expect(out3.data[0].sql).toContain("SELECT")
    expect(out3.data[0].sql).toContain("1 AS fillOpacity")
    expect(out3.data[0].sql).not.toContain("WHERE")

    // assertions on the primary case
    expect(out.data[0].sql).not.toContain("WHERE")
    expect(out.marks[0].properties.fillOpacity).toEqual({
      field: "fillOpacity",
      scale: "lyr_fillOpacity"
    })
  })
})
