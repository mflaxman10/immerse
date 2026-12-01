// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/**
 * Local replacement for `recompose/setPropTypes` with identical semantics:
 * assigns the propTypes object onto the component and returns it, so it
 * can sit in a compose() chain. Static prop assignment works fine in
 * modern React — unlike the stateful recompose HOCs this is not a
 * React-version blocker, just a dependency to shed.
 */
export default function setPropTypes(propTypes) {
  return (/** @param {any} Component */ (Component) => {
    Component.propTypes = propTypes
    return Component
  })
}
