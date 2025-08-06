"use client"

import { useMemo, useCallback, useState, useRef, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react"
import { Slider } from "@/components/ui/slider"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface VirtualizedMatrixProps {
  matrix: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
  className?: string
}

const CELL_SIZE = 4 // Base cell size in pixels
const BUFFER_SIZE = 10 // Number of extra rows/columns to render outside viewport

export function VirtualizedMatrix({ 
  matrix, 
  selectedPalette, 
  showGridLines,
  className 
}: VirtualizedMatrixProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [viewport, setViewport] = useState({ width: 400, height: 300 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  const actualCellSize = CELL_SIZE * zoom
  const matrixWidth = matrix[0]?.length || 0
  const matrixHeight = matrix.length
  const totalWidth = matrixWidth * actualCellSize
  const totalHeight = matrixHeight * actualCellSize

  // Update viewport size on container resize
  useEffect(() => {
    const updateViewport = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setViewport({ width: rect.width, height: rect.height })
      }
    }

    updateViewport()
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])

  // Calculate visible range
  const visibleRange = useMemo(() => {
    const startCol = Math.max(0, Math.floor(-panX / actualCellSize) - BUFFER_SIZE)
    const endCol = Math.min(matrixWidth, Math.ceil((-panX + viewport.width) / actualCellSize) + BUFFER_SIZE)
    const startRow = Math.max(0, Math.floor(-panY / actualCellSize) - BUFFER_SIZE)
    const endRow = Math.min(matrixHeight, Math.ceil((-panY + viewport.height) / actualCellSize) + BUFFER_SIZE)

    return { startCol, endCol, startRow, endRow }
  }, [panX, panY, viewport, actualCellSize, matrixWidth, matrixHeight])

  // Create color cache for performance
  const colorCache = useMemo(() => {
    const cache = new Map<string, string>()
    selectedPalette.colors.forEach(color => {
      cache.set(color.symbol, color.hex)
    })
    return cache
  }, [selectedPalette])

  // Generate visible cells with optimized lookups
  const visibleCells = useMemo(() => {
    const cells = []
    const { startRow, endRow, startCol, endCol } = visibleRange
    
    for (let row = startRow; row < endRow; row++) {
      const matrixRow = matrix[row]
      if (!matrixRow) continue
      
      for (let col = startCol; col < endCol; col++) {
        const symbol = matrixRow[col]
        if (!symbol) continue
        
        const color = colorCache.get(symbol) || "#FFFFFF"
        cells.push({
          row,
          col,
          symbol,
          color,
          x: col * actualCellSize,
          y: row * actualCellSize
        })
      }
    }
    return cells
  }, [matrix, colorCache, visibleRange, actualCellSize])

  // Pan constraints
  const constrainPan = useCallback((newPanX: number, newPanY: number) => {
    const maxPanX = Math.min(0, viewport.width - totalWidth)
    const maxPanY = Math.min(0, viewport.height - totalHeight)
    
    return {
      x: Math.max(maxPanX, Math.min(0, newPanX)),
      y: Math.max(maxPanY, Math.min(0, newPanY))
    }
  }, [viewport, totalWidth, totalHeight])

  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX - panX, y: e.clientY - panY })
  }, [panX, panY])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    
    const newPan = constrainPan(
      e.clientX - dragStart.x,
      e.clientY - dragStart.y
    )
    setPanX(newPan.x)
    setPanY(newPan.y)
  }, [isDragging, dragStart, constrainPan])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Zoom handlers
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev * 1.5, 10))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev / 1.5, 0.1))
  }, [])

  const handleZoomReset = useCallback(() => {
    setZoom(1)
    setPanX(0)
    setPanY(0)
  }, [])

  const handleZoomChange = useCallback((value: number[]) => {
    setZoom(value[0])
  }, [])

  // Wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    setZoom(prev => Math.max(0.1, Math.min(10, prev * delta)))
  }, [])

  if (matrix.length === 0) return null

  return (
    <Card className={`bg-card border-border ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Matrix Preview</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleZoomOut}
              disabled={zoom <= 0.1}
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleZoomReset}
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleZoomIn}
              disabled={zoom >= 10}
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">Zoom:</span>
          <Slider
            value={[zoom]}
            onValueChange={handleZoomChange}
            min={0.1}
            max={5}
            step={0.1}
            className="w-32"
          />
          <span className="text-sm font-mono min-w-[4ch]">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Matrix size: {matrixWidth} × {matrixHeight} ({matrixWidth * matrixHeight} cells)
          </div>

          <div 
            ref={containerRef}
            className="relative border border-border rounded bg-muted/20 overflow-hidden max-w-full h-auto cursor-grab"
            style={{ height: "400px" }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheelCapture={handleWheel}
          >
            {/* Background grid */}
            {showGridLines && zoom > 0.5 && (
              <div 
                className="absolute inset-0 opacity-20"
                style={{
                  transform: `translate(${panX}px, ${panY}px)`,
                  backgroundImage: `
                    linear-gradient(to right, #666 1px, transparent 1px),
                    linear-gradient(to bottom, #666 1px, transparent 1px)
                  `,
                  backgroundSize: `${actualCellSize}px ${actualCellSize}px`,
                  backgroundPosition: '0 0'
                }}
              />
            )}

            {/* Rendered cells */}
            <div 
              className="absolute"
              style={{
                transform: `translate3d(${panX}px, ${panY}px, 0)`,
                width: totalWidth,
                height: totalHeight,
                willChange: isDragging ? 'transform' : 'auto'
              }}
            >
              {visibleCells.map((cell) => {
                const cellStyle = {
                  position: "absolute" as const,
                  left: cell.x,
                  top: cell.y,
                  width: actualCellSize,
                  height: actualCellSize,
                  backgroundColor: cell.color,
                  minWidth: "1px",
                  minHeight: "1px",
                  contain: "layout style paint" as const,
                  ...(showGridLines && zoom > 0.8 && {
                    border: "0.5px solid rgba(0,0,0,0.1)"
                  })
                }
                
                return (
                  <div
                    key={`${cell.row}-${cell.col}`}
                    style={cellStyle}
                    title={`${cell.symbol} (${cell.col}, ${cell.row})`}
                  />
                )
              })}
            </div>

            {/* Cursor indicator */}
            <div 
              className={`absolute inset-0 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              style={{ pointerEvents: isDragging ? 'none' : 'auto' }}
            />

            {/* Performance info */}
            {process.env.NODE_ENV === 'development' && (
              <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                Rendering {visibleCells.length} / {matrixWidth * matrixHeight} cells
              </div>
            )}
          </div>

          {/* Color legend */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
            {selectedPalette.colors.map((color, index) => (
              <div key={index} className="flex items-center gap-1 text-xs">
                <div 
                  className="w-3 h-3 border border-border rounded-sm" 
                  style={{ backgroundColor: color.hex }} 
                />
                <span className="font-mono">{color.symbol}</span>
                <span>{color.name}</span>
              </div>
            ))}
          </div>

          {/* Text export */}
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
              Show Text Matrix
            </summary>
            <Textarea
              value={matrix.map(row => row.join(" ")).join("\n")}
              readOnly
              className="font-mono text-xs h-32 resize-none mt-2 bg-background border-input"
            />
          </details>
        </div>
      </CardContent>
    </Card>
  )
}