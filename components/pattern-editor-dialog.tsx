"use client"

import type React from "react"
import { useState, useMemo, useCallback } from "react"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Save, Palette, Grid, Eye, RotateCcw, Eraser, Paintbrush, RefreshCw, Download, FileImage } from "lucide-react"
import { WebGLMatrixRenderer } from "./webgl-matrix-renderer"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

type EditorTool = 'paint' | 'erase' | 'fill'

interface PatternEditorDialogProps {
  editingPattern: { groupId: number; pattern: string[][] } | null
  selectedPalette: ColorPalette
  selectedColor: string
  setSelectedColor: (color: string) => void
  patternDimensions: { width: number; height: number }
  setPatternDimensions: React.Dispatch<React.SetStateAction<{ width: number; height: number }>>
  previewRepetitions: { horizontal: number; vertical: number }
  setPreviewRepetitions: React.Dispatch<React.SetStateAction<{ horizontal: number; vertical: number }>>
  showGridLines: boolean
  onClose: () => void
  onSave: () => void
  onPatternChange: (pattern: string[][]) => void
  detectedGroup?: { id: number; cells: { row: number; col: number; symbol: string }[]; bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number } }
  isInLibrary?: boolean
}

interface AnalysisResult {
  isEmpty: boolean
  colorsUsed: string[]
  nonEmptyCells: number
  density: number
  hasHorizontalSymmetry: boolean
  hasVerticalSymmetry: boolean
}

export function PatternEditorDialog({
  editingPattern,
  selectedPalette,
  selectedColor,
  setSelectedColor,
  patternDimensions,
  setPatternDimensions,
  previewRepetitions,
  setPreviewRepetitions,
  showGridLines,
  onClose,
  onSave,
  onPatternChange,
  detectedGroup,
  isInLibrary = false,
}: PatternEditorDialogProps) {
  const [selectedTool, setSelectedTool] = useState<EditorTool>('paint')
  const [isDragging, setIsDragging] = useState(false)
  
  // Convert detected group cells to matrix format
  const fullDetectedPattern = useMemo(() => {
    if (!detectedGroup) return []
    
    const { bounds, cells } = detectedGroup
    const width = bounds.maxCol - bounds.minCol + 1
    const height = bounds.maxRow - bounds.minRow + 1
    
    // Initialize matrix with empty cells
    const matrix: string[][] = Array(height).fill(null).map(() => Array(width).fill('W'))
    
    // Fill matrix with detected pattern cells
    cells.forEach(cell => {
      const relativeRow = cell.row - bounds.minRow
      const relativeCol = cell.col - bounds.minCol
      if (relativeRow >= 0 && relativeRow < height && relativeCol >= 0 && relativeCol < width) {
        matrix[relativeRow][relativeCol] = cell.symbol
      }
    })
    
    return matrix
  }, [detectedGroup])
  
  // Helper functions for symmetry checking
  const checkHorizontalSymmetry = useCallback((pattern: string[][]): boolean => {
    const height = pattern.length
    for (let row = 0; row < Math.floor(height / 2); row++) {
      for (let col = 0; col < pattern[row].length; col++) {
        if (pattern[row][col] !== pattern[height - 1 - row][col]) {
          return false
        }
      }
    }
    return true
  }, [])

  const checkVerticalSymmetry = useCallback((pattern: string[][]): boolean => {
    for (let row = 0; row < pattern.length; row++) {
      const width = pattern[row].length
      for (let col = 0; col < Math.floor(width / 2); col++) {
        if (pattern[row][col] !== pattern[row][width - 1 - col]) {
          return false
        }
      }
    }
    return true
  }, [])
  
  // Pattern analysis
  const analysis = useMemo((): AnalysisResult => {
    if (!editingPattern) {
      return {
        isEmpty: true,
        colorsUsed: [],
        nonEmptyCells: 0,
        density: 0,
        hasHorizontalSymmetry: false,
        hasVerticalSymmetry: false
      }
    }

    const pattern = editingPattern.pattern
    const colorsUsed = new Set<string>()
    let nonEmptyCells = 0

    // Count colors and non-empty cells
    for (let row = 0; row < pattern.length; row++) {
      for (let col = 0; col < pattern[row].length; col++) {
        const symbol = pattern[row][col]
        colorsUsed.add(symbol)
        if (symbol !== 'W') nonEmptyCells++
      }
    }

    const totalCells = pattern.length * (pattern[0]?.length || 0)
    const isEmpty = nonEmptyCells === 0
    const density = totalCells > 0 ? (nonEmptyCells / totalCells) * 100 : 0

    // Check symmetries
    const hasHorizontalSymmetry = checkHorizontalSymmetry(pattern)
    const hasVerticalSymmetry = checkVerticalSymmetry(pattern)

    return {
      isEmpty,
      colorsUsed: Array.from(colorsUsed).sort(),
      nonEmptyCells,
      density,
      hasHorizontalSymmetry,
      hasVerticalSymmetry
    }
  }, [editingPattern, checkHorizontalSymmetry, checkVerticalSymmetry])

  const updatePatternCell = useCallback((row: number, col: number, symbol?: string) => {
    if (!editingPattern) return
    
    let newSymbol = symbol || selectedColor
    
    // Apply tool logic
    switch (selectedTool) {
      case 'paint':
        newSymbol = selectedColor
        break
      case 'erase':
        newSymbol = 'W' // Empty/white
        break
      case 'fill':
        // Flood fill implementation
        const currentSymbol = editingPattern.pattern[row][col]
        if (currentSymbol === selectedColor) return // No change needed
        
        const newPattern = editingPattern.pattern.map(r => [...r])
        floodFill(newPattern, row, col, currentSymbol, selectedColor)
        onPatternChange(newPattern)
        return
    }
    
    if (editingPattern.pattern[row][col] !== newSymbol) {
      const newPattern = [...editingPattern.pattern]
      newPattern[row] = [...newPattern[row]]
      newPattern[row][col] = newSymbol
      onPatternChange(newPattern)
    }
  }, [editingPattern, selectedColor, selectedTool, onPatternChange])

  const floodFill = (pattern: string[][], row: number, col: number, targetColor: string, replacementColor: string) => {
    if (targetColor === replacementColor) return
    if (row < 0 || row >= pattern.length || col < 0 || col >= pattern[0].length) return
    if (pattern[row][col] !== targetColor) return

    pattern[row][col] = replacementColor

    // Recursively fill adjacent cells
    floodFill(pattern, row - 1, col, targetColor, replacementColor)
    floodFill(pattern, row + 1, col, targetColor, replacementColor)
    floodFill(pattern, row, col - 1, targetColor, replacementColor)
    floodFill(pattern, row, col + 1, targetColor, replacementColor)
  }

  const resizePattern = (newWidth: number, newHeight: number) => {
    if (!editingPattern) return
    
    const newPattern = Array(newHeight)
      .fill(null)
      .map((_, row) => {
        const currentRow = editingPattern.pattern[row] || []
        return Array(newWidth)
          .fill(null)
          .map((_, col) => currentRow[col] || "W")
      })
    onPatternChange(newPattern)
  }

  const clearPattern = () => {
    if (!editingPattern) return
    
    const newPattern = Array(editingPattern.pattern.length)
      .fill(null)
      .map(() => Array(editingPattern.pattern[0]?.length || 0).fill('W'))
    onPatternChange(newPattern)
  }

  const handleMouseDown = (row: number, col: number) => {
    setIsDragging(true)
    updatePatternCell(row, col)
  }

  const handleMouseEnter = (row: number, col: number) => {
    if (isDragging && selectedTool !== 'fill') {
      updatePatternCell(row, col)
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  // Calculate cell size for square aspect ratio
  const editorCellSize = Math.min(320 / Math.max(patternDimensions.width, patternDimensions.height), 24)
  const previewCellSize = Math.min(280 / Math.max(
    patternDimensions.width * previewRepetitions.horizontal,
    patternDimensions.height * previewRepetitions.vertical
  ), 8)

  if (!editingPattern) return null

  return (
    <Dialog open={!!editingPattern} onOpenChange={onClose}>
      <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[95vh] overflow-hidden sm:!max-w-[90vw]">
        <DialogHeader className="pb-4">
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Grid className="w-5 h-5" />
              Pattern Editor - Group {editingPattern.groupId}
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-xs">
                {patternDimensions.width}×{patternDimensions.height}
              </Badge>
              {isInLibrary && (
                <Badge variant="default" className="text-xs bg-green-600 hover:bg-green-700">
                  ✓ In Library
                </Badge>
              )}
              <Badge variant="secondary" className="text-xs">
                {selectedTool === 'paint' && `Paint: ${selectedPalette.colors.find(c => c.symbol === selectedColor)?.name}`}
                {selectedTool === 'erase' && 'Erase Mode'}
                {selectedTool === 'fill' && 'Fill Mode'}
              </Badge>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        {/* Full Detected Pattern Display */}
        {fullDetectedPattern.length > 0 && (
          <div className="mb-4">
            <Card className="bg-muted/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <FileImage className="w-4 h-4" />
                    Full Detected Pattern
                    <Badge variant="secondary" className="text-xs">
                      {fullDetectedPattern[0]?.length || 0} × {fullDetectedPattern.length}
                    </Badge>
                  </h4>
                  <div className="text-xs text-muted-foreground">
                    Complete pattern detected from scan - editing a portion below
                  </div>
                </div>
                <div className="max-h-48 overflow-auto border border-border rounded bg-background">
                  <WebGLMatrixRenderer
                    matrix={fullDetectedPattern}
                    selectedPalette={selectedPalette}
                    showGridLines={showGridLines}
                    className="w-full"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}
        
        <div className="grid grid-cols-12 gap-6 h-full min-h-0 overflow-hidden">
          {/* Top Bar - Tools & Status */}
          <div className="col-span-12">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    {/* Tools */}
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-sm flex items-center gap-2">
                        <Palette className="w-4 h-4" />
                        Tools:
                      </h4>
                      <div className="flex gap-2">
                        <Button
                          variant={selectedTool === 'paint' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setSelectedTool('paint')}
                          className="h-8 px-3"
                        >
                          <Palette className="w-3 h-3 mr-1" />
                          Paint
                        </Button>
                        <Button
                          variant={selectedTool === 'erase' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setSelectedTool('erase')}
                          className="h-8 px-3"
                        >
                          <Eraser className="w-3 h-3 mr-1" />
                          Erase
                        </Button>
                        <Button
                          variant={selectedTool === 'fill' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setSelectedTool('fill')}
                          className="h-8 px-3"
                        >
                          <Paintbrush className="w-3 h-3 mr-1" />
                          Fill
                        </Button>
                      </div>
                    </div>

                    {/* Color Palette - Horizontal */}
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-sm">Colors:</h4>
                      <div className="flex gap-2">
                        {selectedPalette.colors.map((color) => (
                          <button
                            key={color.symbol}
                            className={`flex items-center gap-2 px-3 py-1 border rounded-md transition-all hover:shadow-sm ${
                              selectedColor === color.symbol
                                ? "border-primary bg-primary/10 shadow-sm"
                                : "border-border hover:bg-muted/50"
                            }`}
                            onClick={() => setSelectedColor(color.symbol)}
                            title={`${color.name} (${color.symbol})`}
                          >
                            <div 
                              className="w-5 h-5 rounded border border-border/50" 
                              style={{ backgroundColor: color.hex }} 
                            />
                            <span className="font-mono text-xs">{color.symbol}</span>
                            {selectedColor === color.symbol && (
                              <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-2">
                    <Button onClick={clearPattern} variant="outline" size="sm">
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Clear
                    </Button>
                    <Button onClick={onSave} size="sm">
                      <Save className="w-3 h-3 mr-1" />
                      Save
                    </Button>
                    <Button variant="outline" onClick={onClose} size="sm">
                      Cancel
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Left Panel - Controls */}
          <div className="col-span-3 space-y-4 overflow-y-auto">
            {/* Pattern Dimensions */}
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Grid className="w-4 h-4" />
                  Dimensions
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Width</Label>
                    <Input
                      type="number"
                      min="1"
                      max="32"
                      value={patternDimensions.width}
                      onChange={(e) => {
                        const newWidth = Number.parseInt(e.target.value) || 1
                        setPatternDimensions((prev) => ({ ...prev, width: newWidth }))
                        resizePattern(newWidth, patternDimensions.height)
                      }}
                      className="h-8"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Height</Label>
                    <Input
                      type="number"
                      min="1"
                      max="32"
                      value={patternDimensions.height}
                      onChange={(e) => {
                        const newHeight = Number.parseInt(e.target.value) || 1
                        setPatternDimensions((prev) => ({ ...prev, height: newHeight }))
                        resizePattern(patternDimensions.width, newHeight)
                      }}
                      className="h-8"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Preview Settings */}
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Preview Repetitions
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Horizontal</Label>
                    <Input
                      type="number"
                      min="1"
                      max="8"
                      value={previewRepetitions.horizontal}
                      onChange={(e) =>
                        setPreviewRepetitions((prev) => ({
                          ...prev,
                          horizontal: Number.parseInt(e.target.value) || 1,
                        }))
                      }
                      className="h-8"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Vertical</Label>
                    <Input
                      type="number"
                      min="1"
                      max="8"
                      value={previewRepetitions.vertical}
                      onChange={(e) =>
                        setPreviewRepetitions((prev) => ({
                          ...prev,
                          vertical: Number.parseInt(e.target.value) || 1,
                        }))
                      }
                      className="h-8"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Pattern Analysis */}
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium mb-3">Pattern Analysis</h4>
                {analysis.isEmpty ? (
                  <p className="text-sm text-muted-foreground">Empty pattern</p>
                ) : (
                  <div className="space-y-3 text-sm">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Size:</span>
                        <span className="font-mono">{patternDimensions.width}×{patternDimensions.height}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Colors:</span>
                        <span className="font-mono">{analysis.colorsUsed.length}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Filled:</span>
                        <span className="font-mono">{analysis.nonEmptyCells}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Density:</span>
                        <span className="font-mono">{analysis.density.toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {analysis.hasHorizontalSymmetry && (
                        <Badge variant="secondary" className="text-xs">
                          ↔ H-Symmetry
                        </Badge>
                      )}
                      {analysis.hasVerticalSymmetry && (
                        <Badge variant="secondary" className="text-xs">
                          ↕ V-Symmetry
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Center Panel - Pattern Editor (Larger) */}
          <div className="col-span-6 flex flex-col min-h-0">
            <Card className="flex-1 flex flex-col min-h-0">
              <CardContent className="p-6 flex flex-col min-h-0">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <Grid className="w-4 h-4" />
                    Pattern Editor
                  </h4>
                  <div className="text-xs text-muted-foreground">
                    Click and drag to paint • Selected: {selectedPalette.colors.find(c => c.symbol === selectedColor)?.name}
                  </div>
                </div>
                
                <div className="flex-1 flex items-center justify-center border-2 border-border rounded-lg bg-muted/20 p-6 min-h-0">
                  <div
                    className="grid gap-px p-2 bg-border rounded shadow-sm"
                    style={{
                      gridTemplateColumns: `repeat(${editingPattern.pattern[0]?.length || 0}, ${Math.min(480 / Math.max(patternDimensions.width, patternDimensions.height), 32)}px)`,
                      gridTemplateRows: `repeat(${editingPattern.pattern.length}, ${Math.min(480 / Math.max(patternDimensions.width, patternDimensions.height), 32)}px)`,
                    }}
                    onMouseLeave={handleMouseUp}
                  >
                    {editingPattern.pattern.flat().map((symbol, index) => {
                      const row = Math.floor(index / (editingPattern.pattern[0]?.length || 1))
                      const col = index % (editingPattern.pattern[0]?.length || 1)
                      const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                      const cellSize = Math.min(480 / Math.max(patternDimensions.width, patternDimensions.height), 32)

                      return (
                        <button
                          key={index}
                          className="border border-background/50 hover:border-primary/50 transition-all hover:scale-110 cursor-crosshair rounded-sm shadow-sm hover:shadow-md"
                          style={{
                            backgroundColor: color?.hex || "#FFFFFF",
                            width: `${cellSize}px`,
                            height: `${cellSize}px`,
                          }}
                          onMouseDown={() => handleMouseDown(row, col)}
                          onMouseEnter={() => handleMouseEnter(row, col)}
                          onMouseUp={handleMouseUp}
                          title={`${color?.name || "Unknown"} (${symbol}) - Row: ${row}, Col: ${col}`}
                        />
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Preview */}
          <div className="col-span-3 space-y-4 overflow-y-auto">
            <Card>
              <CardContent className="p-4">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-medium flex items-center gap-2">
                    <Eye className="w-4 h-4" />
                    Pattern Preview
                  </h4>
                  <Badge variant="outline" className="text-xs">
                    {previewRepetitions.horizontal}×{previewRepetitions.vertical}
                  </Badge>
                </div>
                <div className="border border-border rounded p-3 bg-background overflow-auto" style={{ maxHeight: "400px" }}>
                  <div
                    className="grid gap-0 mx-auto"
                    style={{
                      gridTemplateColumns: `repeat(${(editingPattern.pattern[0]?.length || 0) * previewRepetitions.horizontal}, ${Math.min(200 / Math.max(
                        patternDimensions.width * previewRepetitions.horizontal,
                        patternDimensions.height * previewRepetitions.vertical
                      ), 12)}px)`,
                      gridTemplateRows: `repeat(${editingPattern.pattern.length * previewRepetitions.vertical}, ${Math.min(200 / Math.max(
                        patternDimensions.width * previewRepetitions.horizontal,
                        patternDimensions.height * previewRepetitions.vertical
                      ), 12)}px)`,
                    }}
                  >
                    {Array.from({ length: previewRepetitions.vertical }, (_, vRep) =>
                      editingPattern.pattern.map((row, rowIndex) =>
                        Array.from({ length: previewRepetitions.horizontal }, (_, hRep) =>
                          row.map((symbol, colIndex) => {
                            const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                            const globalIndex =
                              vRep * previewRepetitions.horizontal * editingPattern.pattern.length * row.length +
                              rowIndex * previewRepetitions.horizontal * row.length +
                              hRep * row.length +
                              colIndex
                            const cellSize = Math.min(200 / Math.max(
                              patternDimensions.width * previewRepetitions.horizontal,
                              patternDimensions.height * previewRepetitions.vertical
                            ), 12)
                            return (
                              <div
                                key={globalIndex}
                                className={showGridLines && cellSize > 4 ? "border-[0.5px] border-border/20" : ""}
                                style={{
                                  backgroundColor: color?.hex || "#FFFFFF",
                                  width: `${cellSize}px`,
                                  height: `${cellSize}px`,
                                }}
                                title={`${color?.name || "Unknown"} (${symbol})`}
                              />
                            )
                          }),
                        ),
                      ),
                    ).flat()}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
