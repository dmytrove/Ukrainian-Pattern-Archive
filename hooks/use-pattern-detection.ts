"use client"

import { useCallback } from "react"
import type { DetectedGroup, ColorPalette, PatternRegion } from "@/types"

export function usePatternDetection() {
  const getColorDistance = useCallback((color1: [number, number, number], color2: [number, number, number]) => {
    return Math.sqrt(
      Math.pow(color1[0] - color2[0], 2) + Math.pow(color1[1] - color2[1], 2) + Math.pow(color1[2] - color2[2], 2),
    )
  }, [])

  const hexToRgb = useCallback((hex: string): [number, number, number] => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result
      ? [Number.parseInt(result[1], 16), Number.parseInt(result[2], 16), Number.parseInt(result[3], 16)]
      : [0, 0, 0]
  }, [])

  const findClosestColor = useCallback(
    (rgb: [number, number, number], palette: ColorPalette) => {
      let closestColor = palette.colors[0]
      let minDistance = Number.POSITIVE_INFINITY

      palette.colors.forEach((color) => {
        const paletteRgb = hexToRgb(color.hex)
        const distance = getColorDistance(rgb, paletteRgb)
        if (distance < minDistance) {
          minDistance = distance
          closestColor = color
        }
      })

      return closestColor
    },
    [getColorDistance, hexToRgb],
  )

  const isWithinDistance = useCallback(
    (row1: number, col1: number, row2: number, col2: number, maxDistance: number) => {
      return Math.abs(row1 - row2) <= maxDistance && Math.abs(col1 - col2) <= maxDistance
    },
    [],
  )

  const findConnectedCells = useCallback(
    (matrix: string[][], startRow: number, startCol: number, visited: boolean[][]) => {
      const group: { row: number; col: number; symbol: string }[] = []
      const stack = [{ row: startRow, col: startCol }]

      while (stack.length > 0) {
        const { row, col } = stack.pop()!

        if (visited[row][col] || matrix[row][col] === "W") continue

        visited[row][col] = true
        group.push({ row, col, symbol: matrix[row][col] })

        // Check all cells within 2-cell distance
        for (let r = Math.max(0, row - 2); r <= Math.min(matrix.length - 1, row + 2); r++) {
          for (let c = Math.max(0, col - 2); c <= Math.min(matrix[0].length - 1, col + 2); c++) {
            if (!visited[r][c] && matrix[r][c] !== "W" && isWithinDistance(row, col, r, c, 2)) {
              stack.push({ row: r, col: c })
            }
          }
        }
      }

      return group
    },
    [isWithinDistance],
  )

  const calculatePatternSimilarity = useCallback((pattern1: string[][], pattern2: string[][]) => {
    if (pattern1.length !== pattern2.length || pattern1[0]?.length !== pattern2[0]?.length) {
      return 0
    }

    let matches = 0
    let total = 0

    for (let row = 0; row < pattern1.length; row++) {
      for (let col = 0; col < pattern1[0].length; col++) {
        if (pattern1[row][col] === pattern2[row][col]) {
          matches++
        }
        total++
      }
    }

    return total > 0 ? matches / total : 0
  }, [])

  const extractGroupMatrix = useCallback((group: DetectedGroup, matrix: string[][]) => {
    const bounds = group.customBounds || group.bounds
    const width = bounds.maxCol - bounds.minCol + 1
    const height = bounds.maxRow - bounds.minRow + 1
    const groupMatrix: string[][] = []

    for (let row = 0; row < height; row++) {
      const matrixRow: string[] = []
      for (let col = 0; col < width; col++) {
        const actualRow = bounds.minRow + row
        const actualCol = bounds.minCol + col
        const cell = group.cells.find((c) => c.row === actualRow && c.col === actualCol)
        matrixRow.push(cell ? cell.symbol : "W")
      }
      groupMatrix.push(matrixRow)
    }

    return groupMatrix
  }, [])

  const findMinimalPattern = useCallback(
    (groupMatrix: string[][], threshold: number, minHeight?: number, maxHeight?: number) => {
      const height = groupMatrix.length
      const width = groupMatrix[0]?.length || 0

      if (height === 0 || width === 0) return null

      let bestPattern = null
      let bestScore = 0

      // Use provided height constraints or default to full height
      const minPatternHeight = minHeight || height
      const maxPatternHeight = maxHeight || height

      for (let patternHeight = minPatternHeight; patternHeight <= Math.min(maxPatternHeight, height); patternHeight++) {
        for (let patternWidth = 1; patternWidth <= width; patternWidth++) {
          const horizontalReps = width / patternWidth
          const verticalReps = height / patternHeight

          if (horizontalReps < 2 && verticalReps < 2) continue

          const candidatePattern: string[][] = []
          for (let row = 0; row < patternHeight; row++) {
            candidatePattern.push(groupMatrix[row].slice(0, patternWidth))
          }

          let totalComparisons = 0
          let totalMatches = 0

          // Check horizontal repetitions
          for (let startCol = 0; startCol + patternWidth <= width; startCol += patternWidth) {
            for (let startRow = 0; startRow + patternHeight <= height; startRow += patternHeight) {
              const testPattern: string[][] = []
              for (let row = 0; row < patternHeight; row++) {
                testPattern.push(groupMatrix[startRow + row].slice(startCol, startCol + patternWidth))
              }

              const similarity = calculatePatternSimilarity(candidatePattern, testPattern)
              totalMatches += similarity * patternHeight * patternWidth
              totalComparisons += patternHeight * patternWidth
            }
          }

          const confidence = totalComparisons > 0 ? totalMatches / totalComparisons : 0

          if (confidence >= threshold) {
            const score = confidence / (patternWidth * patternHeight)
            if (score > bestScore) {
              bestScore = score
              bestPattern = {
                width: patternWidth,
                height: patternHeight,
                pattern: candidatePattern,
                confidence,
                repetitions: {
                  horizontal: Math.floor(width / patternWidth),
                  vertical: Math.floor(height / patternHeight),
                },
              }
            }
          }
        }
      }

      return bestPattern
    },
    [calculatePatternSimilarity],
  )

  const detectGroups = useCallback(
    (matrix: string[][], patternThreshold: number) => {
      if (matrix.length === 0) return []

      const visited = Array(matrix.length)
        .fill(null)
        .map(() => Array(matrix[0].length).fill(false))
      const groups: DetectedGroup[] = []
      let groupId = 1

      for (let row = 0; row < matrix.length; row++) {
        for (let col = 0; col < matrix[0].length; col++) {
          if (!visited[row][col] && matrix[row][col] !== "W") {
            const groupCells = findConnectedCells(matrix, row, col, visited)

            if (groupCells.length > 0) {
              const rows = groupCells.map((cell) => cell.row)
              const cols = groupCells.map((cell) => cell.col)

              const bounds = {
                minRow: Math.min(...rows),
                maxRow: Math.max(...rows),
                minCol: Math.min(...cols),
                maxCol: Math.max(...cols),
              }

              const group: DetectedGroup = {
                id: groupId++,
                cells: groupCells,
                bounds,
                width: bounds.maxCol - bounds.minCol + 1,
                height: bounds.maxRow - bounds.minRow + 1,
              }

              const groupMatrix = extractGroupMatrix(group, matrix)
              const minimalPattern = findMinimalPattern(groupMatrix, patternThreshold)
              if (minimalPattern) {
                group.minimalPattern = minimalPattern
              }

              groups.push(group)
            }
          }
        }
      }

      return groups.sort((a, b) => a.bounds.minRow - b.bounds.minRow || a.bounds.minCol - b.bounds.minCol)
    },
    [findConnectedCells, extractGroupMatrix, findMinimalPattern],
  )

  const detectGroupsFromRegions = useCallback(
    (matrix: string[][], regions: PatternRegion[], patternThreshold: number) => {
      const groups: DetectedGroup[] = []

      regions.forEach((region, index) => {
        if (!region.isSelected) return

        const groupMatrix = extractRegionMatrix(region, matrix)
        const minimalPattern = findMinimalPattern(groupMatrix, patternThreshold, region.minHeight, region.maxHeight)

        if (minimalPattern) {
          const group: DetectedGroup = {
            id: index + 1,
            cells: extractCellsFromRegion(region, matrix),
            bounds: region.bounds,
            width: region.bounds.maxCol - region.bounds.minCol + 1,
            height: region.bounds.maxRow - region.bounds.minRow + 1,
            minimalPattern,
          }
          groups.push(group)
        }
      })

      return groups
    },
    [extractGroupMatrix, findMinimalPattern],
  )

  const extractRegionMatrix = useCallback((region: PatternRegion, matrix: string[][]) => {
    const width = region.bounds.maxCol - region.bounds.minCol + 1
    const height = region.bounds.maxRow - region.bounds.minRow + 1
    const regionMatrix: string[][] = []

    for (let row = 0; row < height; row++) {
      const matrixRow: string[] = []
      for (let col = 0; col < width; col++) {
        const actualRow = region.bounds.minRow + row
        const actualCol = region.bounds.minCol + col
        if (actualRow < matrix.length && actualCol < matrix[0].length) {
          matrixRow.push(matrix[actualRow][actualCol])
        } else {
          matrixRow.push("W")
        }
      }
      regionMatrix.push(matrixRow)
    }

    return regionMatrix
  }, [])

  const extractCellsFromRegion = useCallback((region: PatternRegion, matrix: string[][]) => {
    const cells: { row: number; col: number; symbol: string }[] = []

    for (let row = region.bounds.minRow; row <= region.bounds.maxRow; row++) {
      for (let col = region.bounds.minCol; col <= region.bounds.maxCol; col++) {
        if (row < matrix.length && col < matrix[0].length) {
          cells.push({ row, col, symbol: matrix[row][col] })
        }
      }
    }

    return cells
  }, [])

  return {
    findClosestColor,
    detectGroups,
    detectGroupsFromRegions,
    extractGroupMatrix,
    extractRegionMatrix,
    findMinimalPattern,
  }
}
