// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { connect } from "react-redux"
import Table from "./table"
import {
  updateColumnComment,
  updateColumnType
} from "actions/importer-action-creators"

export const mapStateToProps = (/** @param {any} param0 */ ({
  importer,
  tablePreview: { fields: destTableFields = {}, tableDetails }
}) => ({
  incomingFields: importer.data.row_set.row_desc,
  rows: importer.data.row_set.rows,
  destTableFields: Object.values(destTableFields),
  existingColumnComments: tableDetails?.row_desc.map((/** @param {any} row */ (row) => row.comment)),
  columnComments: importer.columnComments
}))

export const mapDispatchToProps = (/** @param {any} dispatch */ (dispatch) => ({
  /** @param {any} columnId */
handleUpdateDataType(columnId) {
    return (/** @param {any} newDataType */ (newDataType) => dispatch(updateColumnType(newDataType, columnId)))
  },
  /** @param {any} columnIndex @param {any} comment */
updateColumnComment(columnIndex, comment) {
    dispatch(updateColumnComment(columnIndex, comment))
  }
}))

export default connect(mapStateToProps, mapDispatchToProps)(Table)
