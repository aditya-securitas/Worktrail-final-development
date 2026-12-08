/** Dynamic form field from ContributorAdminFormDynamic API */
export interface DynamicField {
  DBFieldName: string
  DisplayFieldName: string
}

export function isContributorField(field: DynamicField | string): boolean {
  const name = typeof field === 'string' ? field : field.DBFieldName
  return /^contributor$/i.test(name.trim())
}

/** Fields shown in forms / bulk templates (excludes Contributor). */
export function getVisibleDynamicFields(fields: DynamicField[]): DynamicField[] {
  return fields.filter((f) => !isContributorField(f))
}

export type DynamicInputKind = 'text' | 'email' | 'phone' | 'amount' | 'date'

/**
 * Drops characters that should not be typed into a dynamic verifier field.
 * Text fields keep letters, numbers, and spaces. Email, phone, amount, and
 * date fields keep only the characters those values require.
 */
export function restrictDynamicFieldValue(value: string, kind: DynamicInputKind): string {
  if (kind === 'date') return value
  if (kind === 'phone') return value.replace(/\D/g, '').slice(0, 10)
  if (kind === 'email') return value.replace(/[^a-zA-Z0-9@._+-]/g, '')
  if (kind === 'amount') {
    const cleaned = value.replace(/[^0-9.]/g, '')
    const dot = cleaned.indexOf('.')
    if (dot === -1) return cleaned
    return `${cleaned.slice(0, dot + 1)}${cleaned.slice(dot + 1).replace(/\./g, '')}`
  }
  return value.replace(/[^\p{L}\p{N}\s]/gu, '')
}

/**
 * Normalize a spreadsheet/form row so keys are DBFieldName values.
 * Accepts either DisplayFieldName or DBFieldName as source keys (case/whitespace-insensitive).
 * Strictly outputs ONLY visible DBFieldName keys from dynamicFields.
 */
export function mapRowToDbFieldKeys(
  row: Record<string, any>,
  fields: DynamicField[]
): Record<string, string> {
  const out: Record<string, string> = {}
  const normalizedEntries = Object.entries(row || {}).map(
    ([k, v]) => [String(k).trim().toLowerCase(), v] as const
  )

  for (const f of getVisibleDynamicFields(fields)) {
    const dbFieldName = f.DBFieldName.trim()
    if (!dbFieldName || Object.prototype.hasOwnProperty.call(out, dbFieldName)) continue

    const hasExactDb = Object.prototype.hasOwnProperty.call(row, dbFieldName)
    const hasExactDisplay = Object.prototype.hasOwnProperty.call(row, f.DisplayFieldName)

    let raw: any
    if (hasExactDb) {
      raw = row[dbFieldName]
    } else if (hasExactDisplay) {
      raw = row[f.DisplayFieldName]
    } else {
      const dbLower = dbFieldName.toLowerCase()
      const displayLower = f.DisplayFieldName.trim().toLowerCase()
      const matched =
        normalizedEntries.find(([k]) => k === dbLower) ??
        normalizedEntries.find(([k]) => k === displayLower)
      raw = matched ? matched[1] : ''
    }

    out[dbFieldName] = String(raw ?? '').trim()
  }
  return out
}

/**
 * Find the first non-empty value from a candidate row matching a dynamic field pattern
 * against DBFieldName or DisplayFieldName.
 */
export function findDynamicFieldValue(
  row: Record<string, any> | null | undefined,
  fields: DynamicField[],
  pattern: RegExp
): string {
  if (!row || typeof row !== 'object') return ''
  for (const field of getVisibleDynamicFields(fields)) {
    if (pattern.test(field.DBFieldName) || pattern.test(field.DisplayFieldName)) {
      const val = String(row[field.DBFieldName] ?? '').trim()
      if (val) return val
    }
  }
  for (const [k, v] of Object.entries(row)) {
    if (pattern.test(k)) {
      const val = String(v ?? '').trim()
      if (val) return val
    }
  }
  return ''
}

/** Parse fully dynamic DBFieldName / DisplayFieldName pairs from API response. */
export function parseDynamicFieldsFromApi(payload: any): DynamicField[] {
  if (!Array.isArray(payload?.data) || payload.data.length === 0) {
    return []
  }
  return payload.data
    .filter((item: any) => item && (item.DBFieldName || item.dbFieldName))
    .map((item: any) => ({
      DBFieldName: String(item.DBFieldName || item.dbFieldName).trim(),
      DisplayFieldName: String(
        item.DisplayFieldName || item.displayFieldName || item.DBFieldName || item.dbFieldName
      ).trim(),
    }))
    .filter((f: DynamicField) => f.DBFieldName.length > 0)
}
