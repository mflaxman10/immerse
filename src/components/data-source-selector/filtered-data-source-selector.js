// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"
import {
  BaseDataSourceSelector,
  BaseDataSourceSelectorPropTypes
} from "./base-data-source-selector"
import { connect } from "react-redux"
import { getTablesWithMeta } from "actions/tables-action-creators"

/** @param {any} param0 @param {any} ownProps */
export function mapStateToProps(
  { tables: { listWithMeta, loading, loaded } },
  ownProps
) {
  const filteredList = listWithMeta.filter((/** @param {any} a */ (a) =>
    ownProps.dataSourceFilterFunc(a))
  )
  return {
    tables: filteredList.map((/** @param {any} table */ (table) => ({
      value: table.name, // TODO(adb): deprecate
      label: table.name
    }))),
    loadingTables: loading,
    loadedTables: loaded
  }
}

/** @param {any} dispatch */
export function mapDispatchToProps(dispatch) {
  return {
    getTables() {
      dispatch(getTablesWithMeta())
    }
  }
}

export const FilteredDataSourceSelector = (/** @param {any} props */ (props) => (
  <BaseDataSourceSelector
    dataSource={props.dataSource}
    getTables={props.getTables}
    onClickOutside={props.onClickOutside}
    onDropdownClose={props.onDropdownClose}
    onHidePreview={props.onHidePreview}
    onHoverPreview={props.onHoverPreview}
    onSelect={props.onSelect}
    tables={props.tables}
    loadingTables={props.loadingTables}
    loadedTables={props.loadedTables}
  />
))

;/** @type {any} */(FilteredDataSourceSelector).propTypes = {
  ...BaseDataSourceSelectorPropTypes,
  dataSourceFilterFunc: PropTypes.func.isRequired
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(FilteredDataSourceSelector)
