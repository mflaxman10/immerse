// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { DragSource, DropTarget } from "react-dnd"
import compose from "utils/compose"
import {
  isD3ChartWithCategoricalColoring,
  resetD3ChartDomainRange
} from "reducers/charts/helpers/color-helpers"

/** @param {any} props */
function type(props) {
  return props.selectorType
}

/** @param {any} param0 */
function beginDrag({ index }) {
  return {
    index
  }
}

/** @param {any} dragType */
function collect(dragType) {
  if (dragType === "target") {
    return /** @param {any} dragConnect @param {any} monitor */ (dragConnect, monitor) => ({
      connectDropTarget: dragConnect.dropTarget(),
      isOver: monitor.isOver()
    })
  } else if (dragType === "source") {
    return /** @param {any} dragConnect @param {any} monitor */ (dragConnect, monitor) => ({
      connectDragSource: dragConnect.dragSource(),
      isDragging: monitor.isDragging()
    })
  } else {
    return () => {
      "no-op"
    }
  }
}

/** @param {any} props @param {any} monitor */
export function drop(props, monitor) {
  const dragIndex = monitor.getItem().index
  const hoverIndex = props.index
  if (
    props.selectorType === "dimensions" &&
    isD3ChartWithCategoricalColoring(props.chart)
  ) {
    resetD3ChartDomainRange(props.chart)
    props.resetCustomDomainRange()
  }
  props.swapSelectors(hoverIndex, dragIndex)
}

export default compose(
  DropTarget(type, { drop }, collect("target")),
  DragSource(type, { beginDrag }, collect("source"))
)
