// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { PureComponent } from "react"
import Line2ChartRenderer from "./line2-chart-render"
import { noop } from "utils/helpers"
import { Config, Props } from "./line2-prop-types"
import { getXDomain } from "./utils"

const getRangeConfigSpec = (configSpec: Config) => ({
  ...configSpec,
  margin: {
    top: 4,
    right: 32,
    bottom: 64,
    left: 70
  },
  xDomain: getXDomain(configSpec.dimensions, configSpec.extract),
  brushRangeIsEnabled: false,
  yDomainEditorIsEnabled: false,
  y2DomainEditorIsEnabled: false,
  binningIsEnabled: false,
  legendIsEnabled: false,
  tooltipIsEnabled: false,
  brushIsEnabled: true,
  zoomIsEnabled: () => false,
  yTicks: 2,
  brushExtent: configSpec.rangeBrushExtent,
  yAxisLabel: "",
  y2AxisLabel: ""
})

const fetchData = ({
  baseCrossfilter: { getCrossfilter = noop as any },
  fetchRangeData = noop,
  dataSources = {} as any,
  configSpec = {} as any,
  querySpec = {} as any,
  id = null as any
}: Props) => {
  const multiGlobalFilterStrings = Object.values(
    dataSources
  ).map(({ table }: any) => getCrossfilter(table).getGlobalFilterString())

  // Map and pass in list of globalfilterstrings
  fetchRangeData({ ...querySpec, multiGlobalFilterStrings }, configSpec, id)
}

const onRangeBrushExtentChange = (
  configSpec: Config,
  setChartConfig: Function
) => {
  setChartConfig({
    brushExtent: configSpec.rangeBrushExtent
  })
}

const getBindings = (
  {
    setXAxisDomain,
    toggleXDomainLockAndRefresh,
    setFocusChartExtent,
    setFocusChartExtentAndClearFilter,
    clearFocusChartExtent
  }: any,
  { props: { id: chartId } = {} as any }
) => ({
  "brushMove.component": setFocusChartExtent,
  "brushEnd.component": setFocusChartExtentAndClearFilter,
  "brushClear.component": clearFocusChartExtent,
  "domainChange.component": ({ extent }: any) =>
    setXAxisDomain(chartId, extent),
  "domainLockToggle.component": ({ isLocked, extent }: any) =>
    toggleXDomainLockAndRefresh(chartId, isLocked, extent)
})

interface Line2RangeChartProps extends Props {
  setFocusChartExtent: Function
  setFocusChartExtentAndClearFilter: Function
  clearFocusChartExtent: Function
}

export default class Line2RangeChart extends PureComponent<
  Line2RangeChartProps
> {
  constructor(props: any) {
    super(props)
    this.bindings = getBindings(this.props, this)
  }

  bindings: any = undefined

  render() {
    const { rangeData, rangeQuerySpec, configSpec } = this.props
    const rangeConfigSpec = getRangeConfigSpec(configSpec)
    return (
      <Line2ChartRenderer
        {...{
          ...this.props,
          fetchData,
          onRangeBrushExtentChange,
          data: rangeData,
          bindings: this.bindings,
          querySpec: rangeQuerySpec,
          configSpec: rangeConfigSpec
        }}
      />
    )
  }
}
