// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import sql from "vega/utils/sql-tag"
import { isEqual } from "lodash"
import {
  andFilter,
  buildCohortSql,
  buildFilterSql,
  notNullFilter,
  nullFilter,
  orFilter,
  simpleFilter,
  getDataExpressionsForFilter
} from "vega/constants/filter-types"
import { VegaBoxPlotChartQuerySpec, VegaComboChartQuerySpec } from "../types"
import {
  ComboSizeMeasureExpression,
  DimensionExpression,
  isGroupableTime,
  TIME_LAG_EXPRESSION_TYPE,
  BoxPlotCenterLineType
} from "vega/constants/data-selection-types"
import { dimensionToExprStr, measureToExprStr } from "vega/utils/data-selection"

import {
  getDimensionExpression,
  getBinnedDimExpression,
  buildTimeLagExpr,
  MinMax
} from "vega/utils/query-building"
import { DEFAULT_VIOLIN_PRECISION } from "components/chart-settings/box-plot/components/data-formatting-components/data-settings"

const rawMeasureExprStr = (measure: ComboSizeMeasureExpression): string => {
  if (measure.type === "custom_sql") {
    return measure.sql
  }
  if (measure.type === "column" || measure.type === "column_aggregate") {
    return measure.column.value
  }
  throw new Error(
    `Unsupported box plot measure expression type: ${measure.type}`
  )
}

export const buildBoxPlotQuery = ({
  querySpec,
  // layerIndex,
  minmax,
  numTopNGroups,
  enabledTopNGroups,
  allOthersGroupEnabled,
  allOthersSentinel
}: {
  querySpec: VegaBoxPlotChartQuerySpec
  layerIndex: number
  minmax?: MinMax
  numTopNGroups?: number
  enabledTopNGroups?: any[]
  allOthersGroupEnabled?: boolean
  allOthersSentinel?: any
}) => {
  const nullDimensionsEnabled =
    !querySpec.binSettings && querySpec.nullDimensionsEnabled
  let sortColumnName = querySpec.sortColumn.col.name

  const dimensions = querySpec.baseDimensions
  const sizeMeasureExprs = querySpec.sizeMeasures.map((sizeMeasure) =>
    sizeMeasure.type === TIME_LAG_EXPRESSION_TYPE
      ? buildTimeLagExpr(
          sizeMeasure,
          minmax!,
          numTopNGroups!,
          (querySpec as unknown) as VegaComboChartQuerySpec
        )
      : rawMeasureExprStr(sizeMeasure)
  )

  const withSubqueries: Record<string, string> = {}

  // All the things + params we need
  const boxPlotAggs = [
    ["q1", "APPROX_PERCENTILE", 0.25],
    ["q3", "APPROX_PERCENTILE", 0.75],
    ["median", "APPROX_MEDIAN"],
    ["min", "MIN"],
    ["max", "MAX"],
    ["avg", "AVG"],
    ["mode", "MODE"],
    ["count", "COUNT"]
  ]

  // There can only be one measure I believe....
  // so we can probably remove the measure{idx} stuff later
  const select = sizeMeasureExprs
    .filter((e) => e !== null)
    .map((sizeMeasureExpr, index) =>
      boxPlotAggs.map((agg) => {
        if (agg.length > 2) {
          return `${agg[1]}(${sizeMeasureExpr}, ${agg
            .slice(2)
            .join(",")}) as measure${index}_${agg[0]}`
        } else {
          return `${agg[1]}(${sizeMeasureExpr}) AS measure${index}_${agg[0]}`
        }
      })
    )
    .flat()

  // add hint for query caching; this is needed so we don't get different results
  // for q1 and q3 from APPROX_PERCENTILE every render, otherwise measureDomainSelector
  // can cause an infinite render loop as getBoxPlotAutoScaling will calculate
  // different extents on every run and fail the equality check
  if (select.length > 0) {
    select[0] = `/*+ keep_result */ ${select[0]}`
  }

  if (sortColumnName === "countval") {
    // We're asked to order by # Records - search to see if there's a # Records
    // (count(*)) size measure already. If so, we don't want to add another one
    // but just reuse that one.
    const countIndex = querySpec.sizeMeasures.findIndex(
      (measure) => measure.type === "count"
    )

    if (countIndex >= 0) {
      sortColumnName = `measure${countIndex}`
    } else {
      // No existing count(*) measure, so we have to add one
      select.push("count(*) as countval")
    }
  }

  const where = querySpec.appliedFilters.map((af) => {
    if (af.cohortDimension) {
      return buildCohortSql(
        af.cohortDimension.dataSource!,
        af.cohortDimension,
        af.filter,
        af.cohortDimension.negated,
        af.cohortDimension.postFilters
      )
    } else {
      return buildFilterSql([af.filter], querySpec.table)[0]
    }
  })

  const groupBy = dimensions.map((_, index) => `dimension${index}`)
  const having: string[] = []

  // A defined minmax limits the results to a set of bins already (and we limit
  // the max number of bins elsewhere)
  let limit = minmax ? undefined : querySpec.numberOfGroups

  const colorMeasure = querySpec.colorMeasure
  if (colorMeasure) {
    if (
      colorMeasure.type === "column_aggregate" &&
      colorMeasure.aggregate === "Mode" &&
      dimensions.some(({ column }) => isEqual(colorMeasure.column, column))
    ) {
      // if Mode aggregated colorMeasure matches one of the dimensions, omit MODE() for performance
      select.push(`${colorMeasure.column.value} as measureColor`)
    } else {
      select.push(`${measureToExprStr(colorMeasure)} AS measureColor`)
    }
  }

  // currently only allowing to show first source color measure column in Sort By dropdown
  // When first source color measure column is selected from Sort By dropdown, we will order by on that
  // for first source, but we keep the existing color measure on the second source order by.
  // TODO: Re-add the layerIndex checks when we add layer support
  // if (layerIndex && layerIndex !== 0 && sortColumnName === "measureColor") {
  //   colorMeasureAlias = "measure0"
  const aggAlias =
    querySpec.centerLineType === BoxPlotCenterLineType.MEAN ? "avg" : "median"
  const colorMeasureAlias =
    sortColumnName === "measure0" ? `measure0_${aggAlias}` : sortColumnName

  if (
    querySpec.groupByDimension &&
    Array.isArray(enabledTopNGroups) &&
    enabledTopNGroups.length > 0
  ) {
    const groupByDimension = getDimensionExpression(
      querySpec.groupByDimension,
      minmax!,
      numTopNGroups!
    )

    const subquerySortByMeasure =
      colorMeasure && sortColumnName === "measureColor"
        ? measureToExprStr(colorMeasure)
        : sizeMeasureExprs[0]

    const subquerySortByMeasureAlias =
      sortColumnName === "measureColor" ? "measureColor" : "measure0"

    // this is a bit brutal to match the subquery dimension alias with the sortColumn col name, so may need to
    // change when we add layer specific sorting
    // eslint-disable-next-line consistent-return
    // const getSortDimensionAliasForSubquery = (dimString) => {
    //   if (dimString && typeof dimString === "string") {
    //     const nthDimension = dimString.substr(9) // expecting string "dimension" in first 9 characters
    //     return `key${nthDimension}`
    //   } else {
    //     return sortColumnName
    //   }
    // }

    // const subquerySortByDimAlias =
    //   sortColumnName === "measure0" ||
    //   sortColumnName === "measureColor" ||
    //   sortColumnName === "countval"
    //     ? colorMeasureAlias
    //     : getSortDimensionAliasForSubquery(sortColumnName)

    let groupByDimensionIn = enabledTopNGroups.map(sql.escape).join(",")
    let groupByDimensionWhere = `${groupByDimension} IN (${groupByDimensionIn})`
    const groupByCanBeNull = enabledTopNGroups.includes(null)
    if (groupByCanBeNull) {
      groupByDimensionIn = enabledTopNGroups
        .filter((g) => g !== null)
        .map(sql.escape)
        .join(",")
      groupByDimensionWhere = `(${groupByDimension} IS NULL`
      if (groupByDimensionIn.length > 0) {
        groupByDimensionWhere += ` OR ${groupByDimension} IN (${groupByDimensionIn})`
      }
      groupByDimensionWhere += ")"
    }

    if (allOthersGroupEnabled) {
      if (
        !groupByCanBeNull ||
        allOthersSentinel === null ||
        allOthersSentinel === undefined
      ) {
        select.push(
          `CASE WHEN ${groupByDimensionWhere} THEN ${groupByDimension} END AS dimensionColor`
        )
      } else {
        select.push(
          `CASE WHEN ${groupByDimensionWhere} THEN ${groupByDimension} ELSE ${sql.escape(
            allOthersSentinel
          )} END AS dimensionColor`
        )
      }
      if (groupByCanBeNull && allOthersSentinel === undefined) {
        select.push(
          `${groupByDimension} IS NULL AS dimensionColorIsNotAllOthers`
        )
      }
    } else {
      select.push(`${groupByDimension} AS dimensionColor`)
      where.push(groupByDimensionWhere)
    }

    const subQuerySelect = [
      ...dimensions.map(
        (dimension, index) =>
          `${getDimensionExpression(
            dimension,
            minmax!,
            numTopNGroups!,
            querySpec.binSettings
          )} AS key${index}`
      ),
      `${subquerySortByMeasure} AS ${subquerySortByMeasureAlias}`
    ]

    if (sortColumnName === "countval") {
      subQuerySelect.push("count (*) as countval")
    }

    // If this query is continuous on the base dimension (has a min/max), it
    // will naturally limit itself according to the min/max - we trust that
    // prior logic has kept the date resolution or numerical binning resolution
    // below the thresholds we expect.
    //
    // Otherwise (meaning it is categorical on the base dimension), we need to
    // add a subquery to retrieve the top base dimension results up to the
    // specified limit, before doing the full chart query with the dual
    // grouping. If we don't do this query step first, any order/limit we apply
    // can cut off values from some groups.
    //
    // This specifically should come after the block above so the 'where' will
    // pick up the groupByDimensionIn if applicable

    // TODO: Removed this, not sure how we should order these things....
    // Maybe there's some data/format settings that can determine this?
    // ${sql.orderBy(
    //    `${subquerySortByDimAlias} ${querySpec.sortColumn.order} NULLS LAST`
    //  )}
    if (!minmax) {
      withSubqueries.dimensionValues = sql`
      ${sql.select(subQuerySelect)}
      ${sql.from(querySpec.table)}
      ${sql.where(sql.and(where))}
      ${sql.groupBy(dimensions.map((_, index) => `key${index}`))}
      
      ${sql.limit(limit)}
    `

      where.push(
        sql.and(
          dimensions.map((dimension, index) => {
            const expr = getDimensionExpression(
              dimension,
              minmax!,
              numTopNGroups!,
              querySpec.binSettings
            )
            return nullDimensionsEnabled
              ? sql.or(
                  `${expr} IN (SELECT key${index} FROM dimensionValues)`,
                  `${expr} IS NULL`
                )
              : `${expr} IN (SELECT key${index} FROM dimensionValues)`
          })
        )
      )
    }

    for (const sizeMeasure of querySpec.sizeMeasures) {
      if (sizeMeasure.type === "column_aggregate") {
        where.push(`${sizeMeasure.column.value} IS NOT NULL`)
      }
    }

    groupBy.push("dimensionColor")
    if (
      allOthersGroupEnabled &&
      groupByCanBeNull &&
      allOthersSentinel === undefined
    ) {
      groupBy.push("dimensionColorIsNotAllOthers")
    }

    // the subquery limits the results
    limit = undefined
  }

  dimensions.forEach((dimension, index) => {
    const dimensionExpr = dimensionToExprStr(dimension)
    if (querySpec && querySpec.binSettings) {
      const { table: dataSource, column }: DimensionExpression = dimension

      const binningWhereFilters = []
      const binningHavingFilters = []

      const binnedExpression =
        querySpec.binSettings.dimensionType === "binned_numeric" ||
        querySpec.binSettings.dimensionType === "binned_time" ||
        isGroupableTime(dimension.column!)
          ? getBinnedDimExpression(
              dimensionExpr,
              minmax!,
              numTopNGroups!,
              querySpec.binSettings
            )
          : dimensionExpr

      select.push(`${binnedExpression} AS dimension${index}`)

      // where clause logic for numerical and date dimension - nulls are always
      // removed for continuous dimensions
      binningWhereFilters.push(
        notNullFilter(column!.table!, dataSource, dimensionExpr, column!.type!)
      )

      if (querySpec.binSettings) {
        if (
          querySpec.binSettings.dimensionType === "binned_numeric" ||
          querySpec.binSettings.dimensionType === "binned_time"
        ) {
          if (!minmax) {
            throw new Error("Invalid minmax for binned dimension")
          }

          binningWhereFilters.push(
            simpleFilter(
              column!.table!,
              dataSource,
              dimensionExpr,
              column!.type!,
              ">=",
              minmax.min
            )
          )
          binningWhereFilters.push(
            simpleFilter(
              column!.table!,
              dataSource,
              dimensionExpr,
              column!.type!,
              "<=",
              minmax.max
            )
          )
        }

        buildFilterSql(binningWhereFilters, dataSource).map((bwf) =>
          where.push(bwf)
        )

        if (querySpec.binSettings.dimensionType === "binned_numeric") {
          const andFilterHaving = []
          // numOfBins is INT type
          andFilterHaving.push(
            simpleFilter(
              null as any,
              null as any,
              `dimension${index}`,
              "INT",
              ">=",
              0
            )
          )
          andFilterHaving.push(
            simpleFilter(
              null as any,
              null as any,
              `dimension${index}`,
              "INT",
              "<",
              querySpec.binSettings.numOfBins
            )
          )
          const isNullFilterHaving = nullFilter(
            null as any,
            null as any,
            `dimension${index}`,
            "INT"
          )

          binningHavingFilters.push(
            orFilter([andFilter(andFilterHaving), isNullFilterHaving])
          )

          buildFilterSql(binningHavingFilters, dataSource).map((bhf) =>
            having.push(bhf)
          )
        }
      } else if (!querySpec.binSettings && !nullDimensionsEnabled) {
        where.push(`${dimensionExpr} IS NOT NULL`)
      }
    } else {
      if (dimension.column?.is_array) {
        select.push(
          `UNNEST(${dimension.column.table}.${dimensionExpr}) AS dimension${index}`
        )
      } else {
        select.push(`${dimensionExpr} AS dimension${index}`)
      }

      if (!nullDimensionsEnabled) {
        where.push(`${dimensionExpr} IS NOT NULL`)
      }
    }
  })

  return sql`
    ${sql.with(withSubqueries)}
    ${sql.select(select)}
    ${sql.from(querySpec.table)}
    ${sql.where(sql.and(where))}
    ${sql.groupBy(groupBy)}
    ${sql.having(sql.and(having))}
    ${sql.orderBy(
      `${colorMeasureAlias} ${querySpec.sortColumn.order} NULLS LAST`
    )}
    ${sql.limit(limit)}
  `
}

export const buildOutliersQuery = ({
  querySpec
}: {
  querySpec: VegaBoxPlotChartQuerySpec
}) => {
  const dimensions = querySpec.baseDimensions
  const sizeMeasureExprs = querySpec.sizeMeasures.map((sizeMeasure) =>
    rawMeasureExprStr(sizeMeasure)
  )
  const baseDimension = dimensions[0].column!.value
  const dataSource = querySpec.table

  const withSubqueries: Record<string, string> = {}

  const percentileExpr = (measure: string) => sql`
    APPROX_PERCENTILE(${measure}, 0.25) - 1.5 * (APPROX_PERCENTILE(${measure}, 0.75) - APPROX_PERCENTILE(${measure}, 0.25)) AS measure0_lower_bound,
    APPROX_PERCENTILE(${measure}, 0.75) + 1.5 * (APPROX_PERCENTILE(${measure}, 0.75) - APPROX_PERCENTILE(${measure}, 0.25)) AS measure0_upper_bound
  `

  const rankExpr = (measure: string, dimension: string) => sql`
    ${measure} AS measure0,
    ROW_NUMBER() OVER (
      PARTITION BY ${dimension}
      ORDER BY ${measure} ASC NULLS LAST
    ) AS measure0_bottom_rank,
    ROW_NUMBER() OVER (
      PARTITION BY ${dimension}
      ORDER BY ${measure} DESC NULLS LAST
    ) AS measure0_top_rank
  `

  const where = querySpec.appliedFilters.map((af) => {
    if (af.cohortDimension) {
      return buildCohortSql(
        af.cohortDimension.dataSource!,
        af.cohortDimension,
        af.filter,
        af.cohortDimension.negated,
        af.cohortDimension.postFilters
      )
    } else {
      return buildFilterSql([af.filter], querySpec.table)[0]
    }
  })

  const filterDataExpressions = new Set()
  for (const af of querySpec.appliedFilters) {
    if (af.filter) {
      getDataExpressionsForFilter(af.filter, filterDataExpressions)
    }
  }

  // Subquery: threshold - Calculate upper/lower outlier thresholds per measure
  withSubqueries.threshold = sql`
    ${sql.select([
      sql`${baseDimension} AS dimension0`,
      ...sizeMeasureExprs.map(percentileExpr)
    ])}
    ${sql.from(dataSource)}
    ${sql.where(
      sql.and([
        ...sizeMeasureExprs.map((measure) => sql`${measure} IS NOT NULL`),
        ...where
      ])
    )}
    ${sql.groupBy([baseDimension])}
  `

  // Subquery: ranks - Compute ranking for each measure
  withSubqueries.ranks = sql`
      ${sql.select([
        sql`${baseDimension} AS dimension0`,
        [...filterDataExpressions].join(", "),
        ...sizeMeasureExprs.map((m) => rankExpr(m, baseDimension))
      ])}
      ${sql.from(`${dataSource}`)}
      INNER JOIN threshold
          ON ${baseDimension} = threshold.dimension0
          AND (${sizeMeasureExprs
            .map(
              (measure) => `
                ${measure} > threshold.measure0_upper_bound
                OR ${measure} < threshold.measure0_lower_bound
              `
            )
            .join(" OR ")})
      ${sql.where(sql.and(where))} 
    `

  // Final Query: Select outliers based on rank filtering
  return sql`
    ${sql.with(withSubqueries)}
    ${sql.select(["*"])}
    ${sql.from("ranks")}
    ${sql.where(
      ...sizeMeasureExprs.map(
        (_, index) =>
          `measure${index}_bottom_rank <= 10 OR measure${index}_top_rank <= 10`
      )
    )}
  `
}

// Get min max first
// Get domain values as well

export const buildViolinPlotQuery = ({
  querySpec,
  minmax,
  domainValues
}: {
  querySpec: VegaBoxPlotChartQuerySpec
  layerIndex?: number
  minmax?: MinMax
  domainValues?: Set<string>
}) => {
  const violinDistributionPrecision =
    querySpec.violinDistributionPrecision ?? DEFAULT_VIOLIN_PRECISION
  const nullDimensionsEnabled =
    !querySpec.binSettings && querySpec.nullDimensionsEnabled
  let sortColumnName = querySpec.sortColumn.col.name

  const { min, max } = minmax ?? { min: 0, max: 1 }

  if (min === max) {
    throw new Error(
      `Failed to generate box plot, min and max values of ${rawMeasureExprStr(
        querySpec.sizeMeasures[0]
      )} are the same. `
    )
  }

  const dimensions = querySpec.baseDimensions
  const sizeMeasureExprs = querySpec.sizeMeasures.map((sizeMeasure) =>
    rawMeasureExprStr(sizeMeasure)
  )

  const withSubqueries: Record<string, string> = {}

  // There can only be one measure I believe....
  // so we can probably remove the measure{idx} stuff later
  const BUCKET_NUMBER = "bucketNumber"
  const BUCKET_COUNT = "bucketCount"
  const COLOR_DIMENSION = "dimensionColor"
  const baseDimension = dimensions[0].column!.value
  const select = [
    `count(*) as ${BUCKET_COUNT}`,
    `CASE
          WHEN ${baseDimension} IN (
            ${Array.from(domainValues as Set<string>)
              .filter((dv) => dv?.length)
              .map((dv) => sql.escape(dv))
              .join(", ")}
          ) THEN ${baseDimension}
        END AS ${COLOR_DIMENSION} 
    `,
    // ELSE "All Other" works if we want to bucket those like that
    sizeMeasureExprs.map(
      (sizeMeasureExpr) =>
        `CASE
          WHEN ${sizeMeasureExpr} >= ${max} THEN ${violinDistributionPrecision}
          ELSE  WIDTH_BUCKET(${sizeMeasureExpr}, ${min}, ${max}, ${violinDistributionPrecision})
        END - 1 AS ${BUCKET_NUMBER}`
    )
  ].flat()

  if (sortColumnName === "countval") {
    // We're asked to order by # Records - search to see if there's a # Records
    // (count(*)) size measure already. If so, we don't want to add another one
    // but just reuse that one.
    const countIndex = querySpec.sizeMeasures.findIndex(
      (measure) => measure.type === "count"
    )

    if (countIndex >= 0) {
      sortColumnName = `measure${countIndex}`
    } else {
      // No existing count(*) measure, so we have to add one
      select.push("count(*) as countval")
    }
  }

  const where = querySpec.appliedFilters.map((af) => {
    if (af.cohortDimension) {
      return buildCohortSql(
        af.cohortDimension.dataSource!,
        af.cohortDimension,
        af.filter,
        af.cohortDimension.negated,
        af.cohortDimension.postFilters
      )
    } else {
      return buildFilterSql([af.filter], querySpec.table)[0]
    }
  })
  sizeMeasureExprs.forEach((measureExpression) => {
    where.push(
      `(
        ${measureExpression} IS NOT NULL
        AND  ${measureExpression} >= ${min}
        AND  ${measureExpression} <= ${max}
      )`
    )
  })

  const groupBy = [BUCKET_NUMBER, COLOR_DIMENSION]
  const having: string[] = [
    sql.and([
      `${BUCKET_NUMBER} >= 0`,
      `${BUCKET_NUMBER} < ${violinDistributionPrecision}`
    ]),
    `${BUCKET_NUMBER} IS NULL`
  ]

  dimensions.forEach((dimension) => {
    const dimensionExpr = dimensionToExprStr(dimension)
    // select.push(`${dimensionExpr} AS dimension${index}`)

    if (!nullDimensionsEnabled) {
      where.push(`${dimensionExpr} IS NOT NULL`)
    }
  })

  return sql`
    ${sql.with(withSubqueries)}
    ${sql.select(select)}
    ${sql.from(querySpec.table)}
    ${sql.where(sql.and(where))}
    ${sql.groupBy(groupBy)}
    ${sql.having(sql.and("dimensionColor IS NOT NULL", sql.or(having)))}
  `
}
