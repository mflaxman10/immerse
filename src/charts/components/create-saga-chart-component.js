// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { Component } from "react"
import PropTypes from "prop-types"
import { chartSpecShape } from "constants/prop-types"
/** @param {any} param0 */
function isSelectorLoading({ measures, dimensions }) {
  return (
    measures.some((/** @param {any} measure */ (measure) => measure.loading)) ||
    dimensions.some((/** @param {any} dimension */ (dimension) => dimension.loading))
  )
}

const createSagaChart = /** @param {any} createChart @param {any} updateChart */
(createChart, updateChart) =>
  class SagaChartComponent extends Component {
    static propTypes = {
      chart: chartSpecShape.isRequired,
      dispatch: PropTypes.func.isRequired,
      hasError: PropTypes.bool.isRequired,
      id: PropTypes.string.isRequired
    }

    componentDidMount() {
      if (!this.props.hasError && !isSelectorLoading(this.props.chart)) {
        this.props.dispatch(createChart(this.props.id, this.props.chart))
      }
    }

    /** @param {any} nextProps */
UNSAFE_componentWillReceiveProps(nextProps) {
      if (
        this.props.chart.width !== nextProps.chart.width ||
        this.props.chart.height !== nextProps.chart.height
      ) {
        this.props.dispatch(
          updateChart(this.props.id, {
            width: nextProps.chart.width,
            height: nextProps.chart.height
          })
        )
      }
    }

    shouldComponentUpdate() {
      return false
    }

    render() {
      return <div id={`chart${this.props.id}`} />
    }
  }

export default createSagaChart
