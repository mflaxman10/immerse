// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { getSavedAndActiveDataSources } from "./currently-active-datasources"

describe("getSavedAndActiveDataSources", () => {
  it("includes saved sources and sources referenced only by charts or filters", () => {
    const state = {
      dashboard: {
        dataSources: {
          saved_table: {}
        }
      },
      charts: {
        1: {
          type: "backendChoropleth",
          dataSource: "rebound_table",
          layers: [{ dataSource: "rebound_table" }]
        },
        2: {
          type: "row",
          dataSource: "picker_table"
        }
      },
      omnifilters: [
        {
          dataSources: ["filter_table"]
        }
      ],
      filterZones: {}
    }

    expect(getSavedAndActiveDataSources(state)).toEqual([
      "saved_table",
      "filter_table",
      "rebound_table",
      "picker_table"
    ])
  })

  it("tolerates malformed chart and omnifilter entries while repairing state", () => {
    const state = {
      dashboard: { dataSources: {} },
      charts: {
        bad: null,
        good: { dataSource: "good_table" }
      },
      omnifilters: [null, {}, { dataSources: ["filter_table"] }],
      filterZones: {}
    }

    expect(getSavedAndActiveDataSources(state)).toEqual([
      "filter_table",
      "good_table"
    ])
  })

  it("deduplicates sources across saved state, charts, layers, and filters", () => {
    const state = {
      dashboard: {
        dataSources: {
          shared_table: {}
        }
      },
      charts: {
        1: {
          dataSource: "shared_table",
          layers: [{ dataSource: "shared_table" }]
        }
      },
      omnifilters: [{ dataSources: ["shared_table"] }],
      filterZones: {}
    }

    expect(getSavedAndActiveDataSources(state)).toEqual(["shared_table"])
  })
})
