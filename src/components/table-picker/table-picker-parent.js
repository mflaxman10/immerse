// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { connect } from "react-redux"
import {
  setTablePickerSearchVal,
  selectPreviewTable,
  resetPreviewDataSource,
  getDataSourcesList
} from "actions/tables-action-creators"
import TablePicker from "components/table-picker/table-picker"

export const mapStateToProps = (/** @param {any} param0 */ ({
  connection: {
    privileges: { createTable },
    isDemo
  },
  tables
}) => ({
  canCreateTable: createTable,
  tables,
  isDemo
}))

export const mapDispatchToProps = (/** @param {any} dispatch */ (dispatch) => ({
  updateSearchVal: (/** @param {any} searchVal */ (searchVal) => {
    dispatch(setTablePickerSearchVal(searchVal))
  }),
  selectPreviewTable: /** @param {any} index @param {any} name */
(index, name) => {
    dispatch(selectPreviewTable(index, name))
  },
  resetPreviewTable: () => dispatch(resetPreviewDataSource()),
  getDataSourcesList: () => dispatch(getDataSourcesList())
}))

export default connect(mapStateToProps, mapDispatchToProps)(TablePicker)
