// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { FC, useEffect, useRef, useState } from "react"
import Highlighter from "react-highlight-words"
import { Icon as RMWCIcon } from "@rmwc/icon"

const Icon = RMWCIcon as any

import { PrimaryButton } from "widgets/button/Button"

import { DataCatalogItem } from "./types"

type Props = {
  catalogItem: DataCatalogItem
  search: string
  onSelect: (item: DataCatalogItem) => void
  onConnect: (item: DataCatalogItem) => void
  serverURL: string
}

// firescore-api: session-scoped token minted per browser session,
// same pattern as the s3-browser bundle patch.
const API = "http://127.0.0.1:6275"

function apiToken(): Promise<string> {
  const cached = sessionStorage.getItem("fs_s3_tok")
  if (cached) {
    return Promise.resolve(cached)
  }
  return fetch(`${API}/api/v1/s3/session`, { method: "POST" })
    .then((r) => r.json())
    .then((j) => {
      sessionStorage.setItem("fs_s3_tok", j.token)
      return j.token
    })
}

function apiReq(method: string, path: string, body?: object): Promise<any> {
  return apiToken().then((k) =>
    fetch(`${API}${path}`, {
      method,
      headers: { "X-API-Key": k, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : null
    }).then((r) =>
      r.json().then((j) => {
        if (!r.ok) {
          throw new Error(j.detail || `http ${r.status}`)
        }
        return j
      })
    )
  )
}

function inferCopyParams(file: string, hasGeo: boolean): object {
  // TSourceType: 0=delimited 1=geo_file 2=parquet 3=raster_file
  const lower = file.toLowerCase()
  if (lower.endsWith(".parquet")) {
    return { source_type: 2 }
  }
  if (
    lower.endsWith(".vrt") ||
    lower.endsWith(".tif") ||
    lower.endsWith(".tiff") ||
    lower.endsWith(".zarr")
  ) {
    return { source_type: 3 }
  }
  if (
    lower.endsWith(".geojson") ||
    lower.endsWith(".zip") ||
    lower.endsWith(".shp") ||
    hasGeo
  ) {
    return { source_type: 1 }
  }
  return {}
}

function suggestTable(name: string): string {
  const n = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
  return n || "catalog_import"
}

type ImportState =
  | { phase: "idle" }
  | { phase: "running"; elapsed: number }
  | { phase: "done"; rows: number | null }
  | { phase: "error"; message: string }

const MetadataPopover: FC<{ item: DataCatalogItem; onClose: () => void }> = ({
  item,
  onClose
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [onClose])

  const links: { label: string; href: string }[] = []
  if (item.manifestURL) {
    links.push({ label: "MANIFEST.json", href: item.manifestURL })
  }
  if (item.sha256URL) {
    links.push({ label: "SHA256SUMS", href: item.sha256URL })
  }
  if (item.filesURL) {
    links.push({ label: "files/", href: item.filesURL })
  }
  if (item.thumbnailURL) {
    links.push({ label: "thumbnail", href: item.thumbnailURL })
  }
  if (item.s3URL && !links.length) {
    links.push({ label: "s3", href: item.s3URL })
  }

  const copy = (href: string, label: string) => {
    navigator.clipboard?.writeText(href).then(() => {
      setCopied(label)
      setTimeout(() => setCopied(null), 1200)
    })
  }

  return (
    <div className="data-catalog-metadata-popover" ref={ref}>
      {links.length === 0 && (
        <div className="metadata-link-row">
          <span className="metadata-link-label">no metadata links</span>
        </div>
      )}
      {links.map(({ label, href }) => (
        <div className="metadata-link-row" key={label}>
          <span className="metadata-link-label">{label}</span>
          <code className="metadata-link-href" title={href}>
            {href}
          </code>
          <button
            className="metadata-copy-btn"
            onClick={() => copy(href, label)}
            title={`copy ${label} link`}
          >
            {copied === label ? "copied" : "copy"}
          </button>
        </div>
      ))}
    </div>
  )
}

const DataCatalogCard: FC<Props> = ({ catalogItem, search, serverURL }) => {
  const [showMeta, setShowMeta] = useState(false)
  const [imp, setImp] = useState<ImportState>({ phase: "idle" })
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) {
        clearInterval(timer.current)
      }
    },
    []
  )

  // Single-click import: fire-and-poll against firescore-api's async
  // import endpoint. No wizard, no metadata interstitial.
  const onClickImport = () => {
    if (imp.phase === "running") {
      return
    }
    const file = catalogItem.s3URL || catalogItem.localFilename
    if (!file) {
      setImp({ phase: "error", message: "no source path on catalog item" })
      return
    }
    const table = suggestTable(catalogItem.name)
    setImp({ phase: "running", elapsed: 0 })
    const started = Date.now()
    timer.current = setInterval(
      () =>
        setImp((s) =>
          s.phase === "running"
            ? { phase: "running", elapsed: (Date.now() - started) / 1000 }
            : s
        ),
      500
    )
    // heavydb thrift import_table blocks server-side until the COPY
    // finishes — the response payload IS the final status, and the
    // elapsed timer above is the progress indicator while it runs.
    apiReq("POST", "/api/v1/imports", {
      table,
      file,
      copy_params: inferCopyParams(file, catalogItem.hasGeo)
    })
      .then((st) => {
        if (timer.current) {
          clearInterval(timer.current)
        }
        if (st.rows_rejected && !st.rows_completed) {
          setImp({
            phase: "error",
            message: `all ${st.rows_rejected} rows rejected`
          })
        } else {
          setImp({ phase: "done", rows: st.rows_completed ?? null })
        }
      })
      .catch((e) => {
        if (timer.current) {
          clearInterval(timer.current)
        }
        setImp({ phase: "error", message: String(e.message || e) })
      })
  }

  const isInSearch =
    !search ||
    catalogItem.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())

  return (
    <div className={`data-catalog-card${isInSearch ? "" : " hidden"}`}>
      <div
        className="data-catalog-card-header"
        style={
          (catalogItem.localImageFilename
            ? {
                backgroundImage: `url('${serverURL}/data-catalog/${catalogItem.localImageFilename}')`
              }
            : catalogItem.imageURL && {
                backgroundImage: `url('${catalogItem.imageURL}')`
              }) as any
        }
      >
        <button
          className="data-catalog-metadata-icon"
          title="metadata & data links"
          onClick={(e) => {
            e.stopPropagation()
            setShowMeta((s) => !s)
          }}
        >
          <Icon icon="info" size="small" />
        </button>
        {showMeta && (
          <MetadataPopover
            item={catalogItem}
            onClose={() => setShowMeta(false)}
          />
        )}
        <div className="data-catalog-name-tag">
          <Highlighter
            searchWords={[search]}
            autoEscape
            textToHighlight={catalogItem.name}
            highlightClassName="data-catalog-name-highlight"
          />
        </div>
      </div>
      <div className="data-catalog-card-footer">
        <div className="button-container">
          {imp.phase === "running" ? (
            <div className="data-catalog-progress">
              <div className="data-catalog-progress-bar" />
              <span className="data-catalog-progress-label">
                importing… {imp.elapsed.toFixed(0)}s
              </span>
            </div>
          ) : imp.phase === "done" ? (
            <div className="data-catalog-import-done">
              imported
              {imp.rows != null ? ` — ${imp.rows.toLocaleString()} rows` : ""}
            </div>
          ) : (
            <PrimaryButton onClick={onClickImport}>Import</PrimaryButton>
          )}
        </div>
        {imp.phase === "error" && (
          <div className="data-catalog-import-error" title={imp.message}>
            import failed: {imp.message.slice(0, 120)}
          </div>
        )}
      </div>
    </div>
  )
}

export default DataCatalogCard
