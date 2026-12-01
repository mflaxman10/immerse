// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { getStore } from "services/ImmerseCrossFilter/utils"

import {
  registerExposedAPISchema,
  registerAPIMessages
} from "../ExternalMessenger"

const chartTypeDispatch = {}

/** @param {any} type @param {any} func */
export function registerAPIChartDataFormatter(type, func) {
  ;/** @type {any} */(chartTypeDispatch)[type] = func
}

export const getChartData = ({ payload = {} }) => {
  const { chartId } = payload
  const state = /** @type {any} */(getStore()).getState()

  const chart = state.charts[chartId]
  const getData = /** @type {any} */(chartTypeDispatch)[chart?.type]

  const data =
    chart && getData
      ? getData(chart, state.chartData[chartId])
      : state.chartData[chartId]

  return {
    type: "chartDataResponse",
    payload: { data, chartId, type: chart?.type, filters: chart?.filters }
  }
}

registerAPIMessages({ getChartData })

registerExposedAPISchema("getChartData", {
  input: {
    type: "object",
    properties: {
      type: {
        const: "getChartData"
      },
      payload: {
        type: "object",
        properties: {
          chartId: {
            type: "string",
            pattern: "[1-9][0-9]*"
          }
        },
        required: ["chartId"]
      },
      responseKey: { type: ["integer", "string"] }
    },
    required: ["type"],
    additionalProperties: false
  },
  output: {
    type: "object",
    properties: {
      type: {
        const: "chartDataResponse"
      },
      responseKey: { type: ["integer", "string"] },
      payload: { type: "object" }
    }
  }
})
