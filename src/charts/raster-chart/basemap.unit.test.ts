// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { getAvailableBasemapsForChart } from "./basemap"
import { MINIMALIST_BASEMAP_VALUE } from "constants/charts"

describe("getAvailableBasemapsForChart", () => {
  it("curates the semantically distinct basemaps for rastermap", () => {
    const options = getAvailableBasemapsForChart({ type: "rastermap" } as any)
    const values = options.map((o) => o.value)
    expect(values).toEqual([
      MINIMALIST_BASEMAP_VALUE,
      "mapbox://styles/mapbox/satellite-v9",
      "mapbox://styles/mapbox/streets-v10",
      "mapbox://styles/mapbox/light-v9",
      "mapbox://styles/mapbox/dark-v9",
      "current"
    ])
  })

  it("excludes styled variants from the rastermap list", () => {
    const options = getAvailableBasemapsForChart({ type: "rastermap" } as any)
    const labels = options.map((o) => o.label)
    for (const variant of [
      "Odyssey",
      "Vintage",
      "Decimal",
      "North-Star",
      "Basic",
      "Bright",
      "Outdoors"
    ]) {
      expect(labels).not.toContain(variant)
    }
  })

  it("keeps the full list for other raster charts", () => {
    const raster = getAvailableBasemapsForChart({ type: "geoheat" } as any)
    const rastermap = getAvailableBasemapsForChart({ type: "rastermap" } as any)
    expect(raster.length).toBeGreaterThan(rastermap.length)
  })
})
