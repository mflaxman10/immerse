// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"

// NOTE: this consumes the LEGACY context API because HeavyServicesProvider
// provides MapD via childContextTypes. Legacy context still works through
// React 18; modernizing provider+consumers to createContext/useContext is a
// separate step. This replaces recompose getContext/setDisplayName with the
// equivalent direct implementation.
/** @param {any} BaseComponent */
export default function connectToMapDServices(BaseComponent) {
  /** @param {any} props @param {any} legacyContext */
function MapDContextInjector(props, legacyContext) {
    return <BaseComponent {...props} MapD={legacyContext.MapD} />
  }
  MapDContextInjector.contextTypes = { MapD: PropTypes.object }
  MapDContextInjector.displayName = `MapD(${
    BaseComponent.displayName || BaseComponent.name || "Component"
  })`
  return MapDContextInjector
}
