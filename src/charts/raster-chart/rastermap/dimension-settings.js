// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { getColors, QUANTITATIVE_COLORS } from "services/colors"
import { ALL_NUMERICAL_TYPES, GEO_POINT_TYPES } from "constants/data-types"

const rastermapDimensionSettings = {
  minDimensions: 0,
  maxDimensions: 0,
  dimensionTypes: {},
  dimensions: [],
  // Two required measures: the color slot is OPTIONAL — an unbound color
  // measure renders the raster's native encoding (packed RGBA bands or
  // the backend's default fill). Same shape as pointmap (minMeasures: 2
  // + an optional color slot). With minMeasures: 3 the
  // check-for-missing-measures reducer re-marks the slot isRequired
  // on every action, so an empty color slot is flagged "missing" by
  // update-has-error, hasError unmounts the chart card mid-mount, and
  // the card dies permanently.
  minMeasures: 2,
  maxMeasures: 3,
  measures: [
    { name: "x", required: true, type: GEO_POINT_TYPES },
    { name: "y", required: true, type: GEO_POINT_TYPES },
    { name: "color", required: false, type: ALL_NUMERICAL_TYPES }
  ],
  aliases: {
    measures: {
      x: "Lon",
      y: "Lat",
      color: "color"
    }
  },
  customColorable: true,
  allowedColorTypes: { quantitative: true },
  defaultColors: {
    type: "quantitative",
    key: "mapDScale",
    val: getColors(QUANTITATIVE_COLORS).mapDScale
  }
}
export default rastermapDimensionSettings
