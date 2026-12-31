export function projectSuffix(record: object): string {
  return 'projectId' in record && typeof record.projectId === 'string' && record.projectId
    ? `&projectId=${encodeURIComponent(record.projectId)}`
    : ''
}

export function compareOutputUrl(outputId: string, baseId: string, source: object): string {
  return `/eval?new=1&candidateVersionId=${encodeURIComponent(outputId)}&baseVersionId=${encodeURIComponent(baseId)}${projectSuffix(source)}`
}

export function deployVersionUrl(modelId: string | null | undefined, versionId: string, source: object): string {
  return `/deployments?${modelId ? `modelId=${encodeURIComponent(modelId)}&` : ''}versionId=${encodeURIComponent(versionId)}${projectSuffix(source)}`
}
