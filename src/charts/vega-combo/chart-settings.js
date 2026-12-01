// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"

import VegaComboChartSettings from "components/chart-settings/vega-combo"

const VegaComboSettings = (/** @param {any} props */ (props) => {
  return <VegaComboChartSettings chartId={props.id} />
})

export default VegaComboSettings
