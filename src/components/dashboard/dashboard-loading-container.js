// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import PropTypes from "prop-types"
import { connect } from "react-redux"
import compose from "utils/compose"
import setPropTypes from "utils/set-prop-types"
import DashboardLoading from "./dashboard-loading"

const propTypes = {
  params: PropTypes.object
}

const mapStateToProps = (/** @param {any} param0 */ ({
  dashboard: {
    loadState: { complete },
    selectedTabId,
    tabs
  }
}) => ({
  loadComplete: complete,
  selectedTabId,
  tabs
}))

export default compose(
  setPropTypes(propTypes),
  connect(mapStateToProps)
)(DashboardLoading)
