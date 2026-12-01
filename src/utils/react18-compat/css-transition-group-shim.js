// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * Compatibility shim implementing the react-transition-group v1
 * `CSSTransitionGroup` API over v4 primitives, for dead dependencies
 * (react-selectize) that import 'react-transition-group/CSSTransitionGroup'.
 *
 * v1 API: <CSSTransitionGroup transitionName="x" transitionEnter
 * transitionLeave transitionEnterTimeout={n} transitionLeaveTimeout={n}>
 * wrapping children and applying `<name>-enter` / `<name>-leave` classes.
 * v4 closest equivalent: TransitionGroup + per-child CSSTransition with
 * classNames={transitionName} — v4 appends `-active`/`-done` suffixes the
 * same way v1 did. Notably react-selectize renders with enter/leave
 * DISABLED by default, making this effectively a keyed passthrough.
 */

import React from "react"
import PropTypes from "prop-types"
import { TransitionGroup, CSSTransition } from "react-transition-group"

/** @param {any} props */
export default function CSSTransitionGroupShim(props) {
  const {
    transitionName,
    transitionEnter = true,
    transitionLeave = true,
    transitionEnterTimeout = 200,
    transitionLeaveTimeout = 200,
    children,
    ...rest
  } = props
  return (
    <TransitionGroup {...rest}>
      {React.Children.toArray(children).map((child, index) => (
        <CSSTransition
          key={/** @type {any} */(child).key != null ? /** @type {any} */(child).key : index}
          timeout={{
            enter: transitionEnterTimeout,
            exit: transitionLeaveTimeout
          }}
          classNames={transitionName || ""}
          enter={transitionEnter}
          exit={transitionLeave}
        >
          {child}
        </CSSTransition>
      ))}
    </TransitionGroup>
  )
}

CSSTransitionGroupShim.propTypes = {
  transitionName: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  transitionEnter: PropTypes.bool,
  transitionLeave: PropTypes.bool,
  transitionEnterTimeout: PropTypes.number,
  transitionLeaveTimeout: PropTypes.number,
  children: PropTypes.node
}
