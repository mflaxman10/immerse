// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { call, put, select } from "redux-saga/effects"
import type { AnyAction } from "redux"
import * as ActionTypes from "charts/raster-chart/raster-chart-actions"
import * as AppActions from "actions/app-action-creators"
import * as ChartActions from "actions/charts-action-creators"
import * as rasterUtils from "./raster-utils"
import Services from "services/immerse"
import { mergeR } from "utils/ramda-helpers"
import { updateChart } from "actions/update-chart-action-creator"
import { layerDefaultOpacity } from "constants/magic-variables"
import { getDisplayOrParameterName } from "utils/get-display-or-parameter-name"
import { findIndex } from "ramda"
import { getSelectorMetaData } from "./point/utils/get-selector-meta-data"

export const RASTERMAP_LAYER_NAME = "rastermap"

/**
 * The raster_mesh2d backend data format expects the source query to return a
 * dense W x H grid of rows: each row is a grid cell and the row order defines
 * the cell's position in the raster. A crossfilter WHERE clause would drop
 * rows, desynchronize the grid and corrupt the rendered image, so the mesh
 * query must never receive filter SQL.
 *
 * Instead, the layer consumes crossfilters through the fillOpacity channel:
 * the encoding below references the reserved `immerse_cf_mask` field, which
 * the charting mesh2d mixin rewrites at render time into a per-row
 * `CASE WHEN (<current filter predicate>) THEN 1 ELSE 0 END` projection.
 * The query stays dense while cells outside the active filter fade to the
 * bottom of the opacity scale. When no filters are active the mask is a
 * constant 1, so the raster renders at full layer opacity.
 */
export const CROSSFILTER_MASK_FIELD = "immerse_cf_mask"

// Opacity of filtered-out cells, as a fraction of the layer opacity. Kept
// small-but-nonzero so the full-coverage imagery stays faintly visible as
// spatial context rather than clipping holes into the raster.
const CROSSFILTER_DIM_FRACTION = 0.15

// Reserved column name carrying the per-pixel packed RGBA value
// (r<<24|g<<16|b<<8|a) on raster sources built for truecolor rendering.
// Materialized at table-build time so the render query stays a bare column
// projection and padding bins can carry alpha=0 (fully transparent).
export const PACKED_RGBA_FIELD = "packed_rgba"

// Band-column families recognized when synthesizing the bands mapping.
// The fourth entry, when present, is treated as alpha.
const BAND_FAMILIES = [
  ["r", "g", "b", "a"],
  ["band1", "band2", "band3", "band4"],
  ["band_1_1", "band_1_2", "band_1_3", "band_1_4"]
]

/**
 * Truecolor auto-synthesis: a rastermap whose color measure is unbound on a
 * datasource carrying the packed_rgba column gets a color spec of
 * type "rgb"/"rgba" with a best-effort bands mapping synthesized, so the
 * layer takes the packed-RGBA render path with no manual spec editing.
 *
 * packed_rgba presence is the capability marker — it is the actual render
 * payload, and tables lacking it cannot take the packed path regardless of
 * what band columns they carry (they would render the default fill). Specs
 * that already bind a color measure or already carry an rgb/rgba type pass
 * through untouched. Pure function; the saga supplies column names from
 * the datasource metadata.
 */
export const synthesizeRgbColorSpec = (spec: any, columnNames: any) => {
  if (!spec || !Array.isArray(columnNames)) {
    return spec
  }
  const colorMeasure = spec.measures?.[2]
  if (colorMeasure?.value || colorMeasure?.column) {
    return spec
  }
  if (spec.color?.type === "rgb" || spec.color?.type === "rgba") {
    return spec
  }
  // table-qualified metadata keys ("tbl.col") — strip to bare column names
  const bare = {}
  columnNames.forEach((name) => {
    const cn = String(name).split(".").pop()
    if (cn) {
      ;(bare as any)[cn.toLowerCase()] = cn
    }
  })
  if (!(bare as any)[PACKED_RGBA_FIELD]) {
    return spec
  }
  let bands = null
  let hasAlpha = false
  for (const family of BAND_FAMILIES) {
    if (
      (bare as any)[family[0]] &&
      (bare as any)[family[1]] &&
      (bare as any)[family[2]]
    ) {
      bands = {
        r: (bare as any)[family[0]],
        g: (bare as any)[family[1]],
        b: (bare as any)[family[2]]
      }
      if ((bare as any)[family[3]]) {
        ;(bands as any).a = (bare as any)[family[3]]
        hasAlpha = true
      }
      break
    }
  }
  // the bands mapping is documentary — the emission reads only the packed
  // column — so a packed-only table still synthesizes with nominal names
  if (!bands) {
    bands = { r: "r", g: "g", b: "b" }
  }
  return {
    ...spec,
    color: {
      ...(spec.color || {}),
      type: hasAlpha ? "rgba" : "rgb",
      bands
    }
  }
}

export const getRastermapLayerState = (layerSpec: any) => {
  const colorScale =
    layerSpec.color?.val && layerSpec.color?.reverse
      ? [...layerSpec.color.val].reverse()
      : layerSpec.color?.val

  const [xMeasure, yMeasure, colorMeasure] = layerSpec.measures

  // Truecolor opt-in: the color spec type "rgb"/"rgba" with a bands mapping
  // is written when a raster source carries color band columns (see the
  // load-side spec normalization). It takes priority over any scalar color
  // measure binding — the binding exists only because chart validation
  // requires the slot to be populated.
  const isRgbSpec =
    (layerSpec.color?.type === "rgb" || layerSpec.color?.type === "rgba") &&
    layerSpec.color?.bands?.r

  const fillOpacity =
    typeof layerSpec.opacity === "undefined"
      ? layerDefaultOpacity(layerSpec.type)
      : layerSpec.opacity

  return {
    // rasterMesh2d tells the backend to interpret the result rows as a dense
    // raster grid rather than discrete marks
    transform: [{ rasterMesh2d: {} }],
    mark: { type: "mesh2d", fillOpacity },
    encoding: {
      // Crossfilter-as-opacity mask: the field is a reserved placeholder that
      // the charting mesh2d mixin rewrites per render into the current filter
      // predicate (see the comment above CROSSFILTER_MASK_FIELD). mask=1 rows
      // (inside the filter) render at full layer opacity; mask=0 rows fade.
      fillOpacity: {
        field: CROSSFILTER_MASK_FIELD,
        type: "quantitative",
        scale: {
          domain: [0, 1],
          range: [fillOpacity * CROSSFILTER_DIM_FRACTION, fillOpacity],
          clamp: true
        }
      },
      longitude: {
        field: rasterUtils.pointValue(layerSpec.measures, 0),
        label: xMeasure?.label || "longitude"
      },
      latitude: {
        field: rasterUtils.pointValue(layerSpec.measures, 1),
        label: yMeasure?.label || "latitude"
      },
      // The color slot is optional: when unbound, omit the encoding
      // entirely so the backend renders the raster's native encoding
      // (packed RGBA bands or the default fill) — a color encoding
      // with `field: undefined` produces an invalid spec and the layer
      // silently fails to render.
      //
      // Truecolor path: a color spec of type "rgb"/"rgba" (carrying a bands
      // mapping) renders the source's packed RGBA column directly. heavydb's
      // render engine interprets an integer fillColor column as packed
      // (r<<24|g<<16|b<<8|a) per-pixel color ONLY when the encoding carries
      // no scale — the moment a scale is present the value goes through the
      // colormap instead. See ColorRenderProperty::isColorPacked in heavydb.
      ...(isRgbSpec
        ? {
            color: {
              field: PACKED_RGBA_FIELD,
              type: "quantitative",
              // Explicit null — NOT omission: charting force-materializes a
              // default scale when the key is absent, and a scaled color
              // renders through the colormap instead of the packed passthrough
              scale: null
            }
          }
        : colorMeasure?.value
        ? {
            color: {
              field: colorMeasure.value,
              type: "quantitative",
              scale: {
                domain: layerSpec.colorDomain || "auto",
                range: colorScale || ["#CCCCCC", "#999999"],
                clamp: true
              },
              legend: {
                title: `${colorMeasure.label} [${getDisplayOrParameterName(
                  layerSpec.dataSource
                )}]`,
                open: layerSpec.legendOpen,
                locked: layerSpec.legendLocked
              }
            }
          }
        : {})
    },
    enableHitTesting: false
  }
}

// Reads the bare column names of a datasource from redux metadata — the
// synthesis input. Handles both array-shaped ({column|value|label}) and
// object-keyed columnMetadata, stripping table qualification.
export const selectDataSourceColumnNames = (state: any, table: any) => {
  const meta = state?.dashboard?.dataSources?.[table]?.columnMetadata
  if (!meta) {
    return []
  }
  if (Array.isArray(meta)) {
    return meta
      .map((c) => c && (c.column || c.value || c.label))
      .filter(Boolean)
  }
  return Object.keys(meta)
}

export function* createRastermapLayer(layerSpec: any): any {
  const dc = Services.get("dc")
  const cfManager = Services.get("crossfilter")
  const cf = yield call(
    cfManager.getCrossfilter,
    layerSpec.dataSource,
    layerSpec.chartId
  )
  const columnNames = yield select((state) =>
    selectDataSourceColumnNames(state, layerSpec.dataSource)
  )
  layerSpec = synthesizeRgbColorSpec(layerSpec, columnNames)

  const RastermapLayer = yield call(dc.rasterLayer, "mesh2d")

  // Real crossfilter dimensions on the lon/lat columns: the draw machinery
  // uses them as the column references in generated shape-filter SQL (e.g.
  // ST_DWithin for circle selections), so selections drawn on this chart
  // propagate to the shared crossfilter like any other raster chart — and
  // flow back into this layer through the fillOpacity mask. Unlike pointmap
  // no viewport range is seeded: row reduction is meaningless for a dense
  // grid that must always return W x H rows.
  const xDim = rasterUtils.getLayerCrossfilterDimension(
    layerSpec.chartId,
    layerSpec.dataSource,
    rasterUtils.pointValue(layerSpec.measures, 0),
    cf
  )
  const yDim = rasterUtils.getLayerCrossfilterDimension(
    layerSpec.chartId,
    layerSpec.dataSource,
    rasterUtils.pointValue(layerSpec.measures, 1),
    cf
  )
  yield call(RastermapLayer.xDim, xDim)
  yield call(RastermapLayer.yDim, yDim)

  // The real crossfilter is handed through so the layer sees filters from
  // other charts. The mesh2d mixin translates them into the fillOpacity mask
  // projection rather than a WHERE clause — see the comment above
  // CROSSFILTER_MASK_FIELD. (The bounding-box viewport filter ends up in the
  // mask too, which is harmless: off-viewport cells are invisible either way.)
  yield call(RastermapLayer.crossfilter, cf)
  yield call(RastermapLayer.setState, getRastermapLayerState(layerSpec))

  return RastermapLayer
}

export function* handleUpdateRastermapSettings({
  chartId,
  layerName,
  layerSpec
}: {
  chartId: string
  layerName?: string
  layerSpec?: any
}): Generator {
  const { dcFlag, ...chartStateSpec } = yield select(
    rasterUtils.selectChart(chartId)
  )
  let chartSpec = layerSpec ? layerSpec : chartStateSpec

  const synthColumnNames = yield select((state) =>
    selectDataSourceColumnNames(state, chartSpec.dataSource)
  )
  chartSpec = synthesizeRgbColorSpec(chartSpec, synthColumnNames)

  // Rebuilding the layer state reads raw field values, so bail out while the
  // spec is incomplete (e.g. a measure was just removed)
  if (!rasterUtils.isLayerValid(chartSpec)) {
    return
  }

  const dcChart = yield call(Services.get("dc").getChart, dcFlag)
  if (dcChart) {
    const rastermapLayer = dcChart.getLayer(layerName || RASTERMAP_LAYER_NAME)
    if (rastermapLayer) {
      yield call(rastermapLayer.setState, getRastermapLayerState(chartSpec))
    }

    yield call(dcChart.renderAsync)
  }
}

export function* setRastermapMeasure(action: any) {
  try {
    yield put(ActionTypes.addMeasure(action))
    yield* getSelectorMetaData(action)

    if (action.selector.type === "POINT") {
      // A POINT column supplies both x and y, so fill both measures at once
      // (same behavior as pointmap)
      const { measures } = yield select(rasterUtils.selectChart(action.chartId))
      const xMeasureIndex = findIndex(
        (measure: { name: string }) => measure.name === "x",
        measures
      )
      const yMeasureIndex = findIndex(
        (measure: { name: string }) => measure.name === "y",
        measures
      )

      if (action.index === xMeasureIndex) {
        const yMeasureAction = { ...action, index: yMeasureIndex }
        yield put(ActionTypes.addMeasure(yMeasureAction))
        yield* getSelectorMetaData(yMeasureAction)
      } else if (action.index === yMeasureIndex) {
        const xMeasureAction = { ...action, index: xMeasureIndex }
        yield put(ActionTypes.addMeasure(xMeasureAction))
        yield* getSelectorMetaData(xMeasureAction)
      }
    }

    yield* handleUpdateRastermapSettings({ chartId: action.chartId })
  } catch (e) {
    yield put(AppActions.setAppError("CHART_RENDER_ERROR", e))
    yield put(
      (ChartActions.updateSelector(
        action.chartId,
        "measures",
        action.index,
        mergeR({ loading: false, isError: true })
      ) as unknown) as AnyAction
    )
    yield put(
      (updateChart(action.chartId, { loading: false }) as unknown) as AnyAction
    )
  }
}

export function* updateRastermapMeasure({ chartId, index }: any) {
  const { measures } = yield select(rasterUtils.selectChart(chartId))

  yield* getSelectorMetaData({
    chartId,
    index,
    selector: measures[index]
  })

  const { dcFlag } = yield select(rasterUtils.selectChart(chartId))
  const dcChart =
    typeof dcFlag === "number" ? Services.get("dc").getChart(dcFlag) : null

  if (dcChart) {
    yield* handleUpdateRastermapSettings({
      chartId
    })
  }
}
