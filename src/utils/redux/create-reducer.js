// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/** @param {any} reducers @param {any} initialState */
export default function createReducer(
  reducers,
  initialState,
  finalReduce = (/** @param {any} a */ (a) => a)
) {
  return (/** @param {any} action */ (state = initialState, action) => {
    const reducer = reducers[action.type]

    if (reducer) {
      if (typeof reducer !== "function") {
        throw new Error("A Reducer must be a function!")
      }

      const nextState = reducer(state, action)
      return finalReduce(nextState, action, state)
    }

    return state
  })
}
