// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import specificChartUpdates from "charts/utils/specific-chart-updates"
import { mapBinnedDimensions } from "utils/map-binned-dimensions"

describe("specificChartUpdates", () => {
  const chart = {}

  const sortColumn = {
    col: {
      name: "val"
    },
    index: 0,
    order: "asc"
  }

  const measures = [
    {
      name: "val"
    }
  ]

  const dimensions = [{}, {}]

  describe("dimensions", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).expireCache = jest.fn()
      ;/** @type {any} */(chart).group = () => chart
      ;/** @type {any} */(chart).binParams = jest.fn()
      ;/** @type {any} */(chart).setBinParams = /** @type {any} */(chart).binParams
    })

    it("calls the appropriate chart dimension methods", () => {
      const transformation = mapBinnedDimensions(dimensions)
      specificChartUpdates.dimensions(chart, { dimensions })
      expect(/** @type {any} */(chart).setBinParams).toHaveBeenCalledWith(transformation)
      expect(/** @type {any} */(chart).expireCache).toHaveBeenCalled()
    })
  })

  describe("sortColumn", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).expireCache = jest.fn()
      ;/** @type {any} */(chart).group = () => chart
      ;/** @type {any} */(chart).order = jest.fn()
      ;/** @type {any} */(chart).ordering = jest.fn()
    })

    it("updates the chart sorting from the diff", () => {
      specificChartUpdates.sortColumn(chart, { sortColumn }, { measures })
      expect(/** @type {any} */(chart).expireCache).toHaveBeenCalled()
      expect(/** @type {any} */(chart).order).toHaveBeenCalledWith(sortColumn.col.name)
      expect(/** @type {any} */(chart).ordering).toHaveBeenCalledWith(sortColumn.order)
    })

    it("accepts a empty object as diff", () => {
      specificChartUpdates.sortColumn(chart, {}, { measures })
      expect(/** @type {any} */(chart).expireCache).toHaveBeenCalled()
      expect(/** @type {any} */(chart).ordering).toHaveBeenCalledWith(undefined)
    })

    it("does not order if sortColumn is not in measures", () => {
      const removedSortColumn = Object.assign({}, sortColumn, {
        col: { name: "color" }
      })

      specificChartUpdates.sortColumn(
        chart,
        { sortColumn: removedSortColumn },
        { measures }
      )

      expect(/** @type {any} */(chart).order).not.toHaveBeenLastCalledWith(sortColumn.col.name)
    })
  })

  describe("ordering", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).ordering = jest.fn()
    })

    it("updates the chart ordering from the diff", () => {
      specificChartUpdates.ordering(chart, { sortColumn })
      expect(/** @type {any} */(chart).ordering).toHaveBeenCalledWith("asc")
    })
  })

  describe("ticks", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).xAxis = () => chart
      ;/** @type {any} */(chart).ticks = jest.fn()
    })

    it("updates ticks on chart from diff", () => {
      specificChartUpdates.ticks(chart, { ticks: 10 })
      expect(/** @type {any} */(chart).ticks).toHaveBeenCalledWith(10)
    })
  })

  describe("colorDomain", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).colorDomain = jest.fn()
    })

    it("calls colorDomain to update colorDomain", () => {
      specificChartUpdates.colorDomain(chart, { colorDomain: ["#ff0000"] })
      expect(/** @type {any} */(chart).colorDomain).toHaveBeenCalledWith(["#ff0000"])
    })

    it("calls does not call colorDomain if colorDomain no present in diff", () => {
      specificChartUpdates.colorDomain(chart, { fooo: ["#ff0000"] })
      expect(/** @type {any} */(chart).colorDomain).not.toHaveBeenCalled()
    })
  })

  describe("filters", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).filterAll = jest.fn()
    })

    it("calls filterAll when there are no filters", () => {
      specificChartUpdates.filters(chart, { filters: [] })
      expect(/** @type {any} */(chart).filterAll).toHaveBeenCalled()
    })

    it("does not call filterAll when filters are present", () => {
      specificChartUpdates.filters(chart, { filters: ["bar"] })
      expect(/** @type {any} */(chart).filterAll).not.toHaveBeenCalled()
    })
  })

  describe("rangeFilter", () => {
    beforeEach(() => {
      ;/** @type {any} */(chart).filterAll = jest.fn()
      ;/** @type {any} */(chart).rangeChart = () => chart
    })

    it("calls filterAll when there are no filters", () => {
      specificChartUpdates.rangeFilter(chart, { rangeFilter: [] })
      expect(/** @type {any} */(chart).filterAll).toHaveBeenCalled()
    })

    it("does not call filterAll when filters are present", () => {
      specificChartUpdates.rangeFilter(chart, { rangeFilter: ["bar"] })
      expect(/** @type {any} */(chart).filterAll).not.toHaveBeenCalled()
    })
  })
})
