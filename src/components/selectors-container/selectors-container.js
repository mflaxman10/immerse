// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import * as ChartActions from "actions/charts-action-creators"
import {
  customDimension,
  customMeasure,
  customPostFilter
} from "actions/custom-selector-thunks"
import compose from "utils/compose"
import { connect } from "react-redux"
import PropTypes from "prop-types"
import setPropTypes from "utils/set-prop-types"
import {
  editParameterizedCustomSQLSelector,
  OLD_SELECTORS_TO_MODAL_TYPE,
  openCustomSQLSelectorModal
} from "components/custom-sql-manager/custom-sql-manager-actions"

const propTypes = {
  type: PropTypes.oneOf(["measures", "dimensions", "postFilters"]),
  selectors: PropTypes.arrayOf(PropTypes.object).isRequired,
  chartId: PropTypes.string.isRequired,
  chartType: PropTypes.string.isRequired,
  multiSourceIndex: PropTypes.number.isRequired
}

/** @param {any} param0 @param {any} param1 */
function mapStateToProps({ charts }, { chartId }) {
  return {
    chartType: charts[chartId].type,
    dimensions: charts[chartId].dimensions
  }
}

/** @param {any} dispatch @param {any} param1 */
function mapDispatchToProps(dispatch, { chartId, type, multiSourceIndex }) {
  return {
    addCustomMeasure: (/** @param {any} chartType */ (chartType) => /** @param {any} index @param {any} value @param {any} label */
(index, value, label) => {
      dispatch(
        customMeasure(
          chartId,
          chartType,
          index,
          {
            value,
            custom: true,
            isError: false,
            label: label || "Custom Measure",
            type: "CUSTOM"
          },
          multiSourceIndex
        )
      )
    }),
    addCustomPostFilter: (/** @param {any} chartType */ (chartType) => /** @param {any} index @param {any} value @param {any} label */
(index, value, label) => {
      dispatch(
        customPostFilter(chartId, chartType, index, {
          value,
          custom: true,
          isError: false,
          label: label || "Custom Measure",
          type: "CUSTOM"
        })
      )
    }),
    addCustomDimension: (/** @param {any} chartType */ (chartType) => /** @param {any} index @param {any} value @param {any} label */
(index, value, label) => {
      dispatch(
        customDimension(
          chartId,
          chartType,
          index,
          {
            value,
            custom: true,
            isError: false,
            label: label || "Custom Dimension",
            type: "CUSTOM"
          },
          multiSourceIndex
        )
      )
    }),
    createNewCustomSQL: (/** @param {any} dataSource */ (dataSource) => (/** @param {any} index */ (index) => {
      dispatch(
        openCustomSQLSelectorModal(
          chartId,
          multiSourceIndex,
          dataSource,
          null,
          index,
          {},
          /** @type {any} */(OLD_SELECTORS_TO_MODAL_TYPE)[type],
          true
        )
      )
    })),
    editParameterizedCustomSql: /** @param {any} dataSource @param {any} selectorType */
(dataSource, selectorType) => /** @param {any} name @param {any} customSQLType */
(
      name,
      customSQLType
    ) =>
      dispatch(
        editParameterizedCustomSQLSelector({
          customSelectorValue: name,
          activeDataSource: dataSource,
          chartId,
          selectorType,
          customSQLType,
          isOldSelector: true,
          layerId: multiSourceIndex
        })
      ),
    addSelector: (/** @param {any} chartType */ (chartType) => /** @param {any} index @param {any} selector */
(index, selector) => {
      dispatch(
        ChartActions.addSelector(type)(
          chartId,
          chartType,
          index,
          selector,
          multiSourceIndex
        )
      )
    }),
    /** @param {any} index @param {any} dataType */
removeSelector(index, dataType) {
      dispatch(ChartActions.removeSelector(chartId, { index, type, dataType }))
    },
    /** @param {any} index */
clearSelector(index) {
      dispatch(ChartActions.clearSelector(chartId, { index, type }))
    }
  }
}

/** @param {any} stateProps @param {any} dispatchProps @param {any} param2 */
function mergeProps(
  stateProps,
  dispatchProps,
  {
    selectors,
    chartId,
    dataSource,
    type,
    index,
    multiSourceIndex,
    dimensionsFilter
  }
) {
  return {
    type,
    chartId,
    chartType: stateProps.chartType,
    dataSource,
    [type]: selectors,
    hasActiveDimensions:
      stateProps.dimensions.filter((/** @param {any} d */ (d) => d.value && !d.inactive)).length > 0,
    index,
    addSelector: dispatchProps.addSelector(stateProps.chartType),
    clearSelector: dispatchProps.clearSelector,
    removeSelector: dispatchProps.removeSelector,
    addCustomMeasure: dispatchProps.addCustomMeasure(stateProps.chartType),
    addCustomPostFilter: dispatchProps.addCustomPostFilter(
      stateProps.chartType
    ),
    addCustomDimension: dispatchProps.addCustomDimension(stateProps.chartType),
    createNewCustomSQL: dispatchProps.createNewCustomSQL(dataSource),
    multiSourceIndex,
    editParameterizedCustomSql: dispatchProps.editParameterizedCustomSql(
      dataSource,
      type
    ),
    dimensions: dimensionsFilter
      ? stateProps.dimensions.filter(dimensionsFilter)
      : stateProps.dimensions
  }
}

export default compose(
  setPropTypes(propTypes),
  connect(mapStateToProps, mapDispatchToProps, mergeProps)
)
