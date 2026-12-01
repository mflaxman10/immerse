// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { isSelectorUsable, toSQLAgg } from "utils/selector-helpers"

/** @param {any} dimensions */
function buildDimensionSQL(dimensions = []) {
  return dimensions
    .filter(isSelectorUsable)
    .map((d, i) => {
      let dVal = d.value
      if (d.timeBin && !d.extract && d.timeBin !== "auto") {
        dVal = `date_trunc(${d.timeBin}, ${d.value})`
      }
      return `${dVal} AS key${i}`
    })
    .toString()
}

/** @param {any} dimensions */
function buildGroupBySQL(dimensions = []) {
  return dimensions
    .filter(isSelectorUsable)
    .map((d, i) => `key${i}`)
    .toString()
}

/** @param {any} i */
function getMeasureLabel(measure = {}, i) {
  /* if (!measure.label) {
    return `measure${i}`
  } else */
  if (/** @type {any} */(measure).name) {
    return /** @type {any} */(measure).name
  } else if (/** @type {any} */(measure).label.match(/\${/)) {
    const param = /** @type {any} */(measure).label.replace(/(\${|})/g, "").replace(/.+_/, "")

    return `${param}__`
  } else {
    return `measure${i}`
    // return measure.label
  }
}

/** @param {any} measures @param {any} is_aggregate */
function buildMeasureSQL(measures = [], is_aggregate) {
  if (is_aggregate) {
    return measures
      .filter(isSelectorUsable)
      .map((m, i) => `${toSQLAgg(m)} AS ${getMeasureLabel(m, i)}`)
      .toString()
  } else {
    return measures
      .filter(isSelectorUsable)
      .map((m, i) => `${m.value} AS ${getMeasureLabel(m, i)}`)
      .toString()
  }
}

export function buildQuery(querySpec = {}) {
  const dimensionSQL = buildDimensionSQL(/** @type {any} */(querySpec).dimensions)
  const measureSQL = buildMeasureSQL(
    /** @type {any} */(querySpec).measures,
    dimensionSQL.length || /** @type {any} */(querySpec).forceAggregate
  )

  if (!dimensionSQL && !measureSQL) {
    return undefined
  }

  const query = [
    "SELECT",
    [dimensionSQL, measureSQL].filter((c) => c.length).join(", "),
    "FROM",
    /** @type {any} */(querySpec).dataSource
  ]

  const filterString = !/** @type {any} */(querySpec).unfiltered && /** @type {any} */(querySpec).filterString

  if (filterString?.length) {
    query.push("WHERE", filterString)
  }

  if (dimensionSQL.length) {
    query.push("GROUP BY", buildGroupBySQL(/** @type {any} */(querySpec).dimensions))
  }

  if (/** @type {any} */(querySpec).orderBy) {
    query.push("ORDER BY", /** @type {any} */(querySpec).orderBy)
  }

  if (/** @type {any} */(querySpec).limit) {
    query.push("LIMIT", /** @type {any} */(querySpec).limit)
  }

  return query.join(" ")
}
