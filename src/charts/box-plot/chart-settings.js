// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"

import { BoxPlotChartSettings } from "components/chart-settings/box-plot"

const BoxPlotSettings = (/** @param {any} props */ (props) => {
  return <BoxPlotChartSettings chartId={props.id} />
})

export default BoxPlotSettings
