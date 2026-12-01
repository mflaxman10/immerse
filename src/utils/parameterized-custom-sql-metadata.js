// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  makeGetNamedSelectorParametersForTable,
  makeGetParameterValueColumnMetadata
} from "components/parameters/selectors"
import { getStore } from "services/ImmerseCrossFilter/utils"
import { DATA_TYPE_CATEGORY } from "components/data-column-selector/constants"
import { ParameterTypes } from "components/parameters/parameters-types"

export const parameterDefinitionToOldSelectorMetadata = /** @param {any} def @param {any} param1 */
(
  def,
  { name: _, ...columnMetadata }
) => ({
  ...columnMetadata,
  column: def.name,
  label: def.displayName,
  value: `$\{${def.name}}`,
  table: def.source
})
export const parameterDefinitionToSelectorMetadata = /** @param {any} def @param {any} columnMetadata */
(def, columnMetadata) => ({
  column: columnMetadata,
  label: def.displayName,
  value: `$\{${def.name}}`,
  table: def.source,
  type: "custom_sql"
})
export const parameterDefinitionToFilterMetadata = /** @param {any} def @param {any} columnMetadata */
(def, columnMetadata) => ({
  ...columnMetadata,
  label: def.displayName,
  value: `$\{${def.name}}`,
  table: def.source,
  type: DATA_TYPE_CATEGORY.CUSTOM
})
/** @type {any} */
export const getParameterizedCustomSqlMetadata = /** @param {any} table @param {any} parameterType */
(
  table,
  parameterType,
  parameterToMetadata = parameterDefinitionToOldSelectorMetadata
) => {
  /** @type {any} */
const metadata = []
  const thisStore = getStore()
  const namedSelectorParameters = makeGetNamedSelectorParametersForTable(
    /** @type {any} */(thisStore).getState()
  )(table, parameterType)
  const getParameterValueColumnMetadata = makeGetParameterValueColumnMetadata(
    /** @type {any} */(thisStore).getState()
  )

  const additionalMetadata = {}
  if (
    [
      ParameterTypes.CUSTOM_MEASURE,
      ParameterTypes.CUSTOM_DIMENSION,
      ParameterTypes.CUSTOM_FILTER
    ].includes(parameterType)
  ) {
    additionalMetadata.sharedCustom = true
  } else if (
    [
      ParameterTypes.GLOBAL_DIMENSION,
      ParameterTypes.GLOBAL_MEASURE,
      ParameterTypes.GLOBAL_FILTER
    ].includes(parameterType)
  ) {
    additionalMetadata.globalCustom = true
  }

  Object.values(namedSelectorParameters).forEach((d) => {
    const columnMetadata = getParameterValueColumnMetadata(d.name)
    metadata.push({
      ...parameterToMetadata(d, columnMetadata),
      ...additionalMetadata
    })
  })

  return metadata.sort((a, b) => a.label.localeCompare(b.label))
}
