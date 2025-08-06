"use client"

import { useRef, useEffect, useCallback, useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { ZoomIn, ZoomOut, RotateCcw, Download, Maximize2 } from "lucide-react"
import { usePerformanceMonitor } from "@/hooks/use-performance"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface CanvasMatrixRendererProps {
  matrix: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
  className?: string
}

const RENDER_MODES = {
  CANVAS_2D: 'canvas2d',
  OFFSCREEN: 'offscreen',
  WEBGL: 'webgl'
} as const

type RenderMode = typeof RENDER_MODES[keyof typeof RENDER_MODES]

export function CanvasMatrixRenderer({
  matrix,
  selectedPalette,
  showGridLines,
  className
}: CanvasMatrixRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const offscreenCanvasRef = useRef<OffscreenCanvas | null>(null)
  const animationFrameRef = useRef<number>()
  const { startOperation } = usePerformanceMonitor()
  
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [renderMode, setRenderMode] = useState<RenderMode>(RENDER_MODES.CANVAS_2D)
  const [cellSize, setCellSize] = useState(4)
  const [showPerformanceStats, setShowPerformanceStats] = useState(false)
  const [lastRenderTime, setLastRenderTime] = useState(0)
  const [fps, setFps] = useState(60)

  const matrixWidth = matrix[0]?.length || 0
  const matrixHeight = matrix.length

  // Create color cache for performance
  const colorCache = useMemo(() => {
    const cache = new Map<string, string>()
    selectedPalette.colors.forEach(color => {
      cache.set(color.symbol, color.hex)
    })
    return cache
  }, [selectedPalette])

  // Pre-calculate scaled values
  const scaledCellSize = cellSize * zoom
  const canvasWidth = matrixWidth * scaledCellSize
  const canvasHeight = matrixHeight * scaledCellSize

  // Initialize offscreen canvas
  useEffect(() => {
    if (typeof OffscreenCanvas !== 'undefined' && renderMode === RENDER_MODES.OFFSCREEN) {
      offscreenCanvasRef.current = new OffscreenCanvas(canvasWidth, canvasHeight)
    }
  }, [canvasWidth, canvasHeight, renderMode])

  // Optimized render function
  const renderMatrix = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const renderOp = startOperation('matrix-render')
    const startTime = performance.now()

    const ctx = canvas.getContext('2d', { 
      alpha: false,
      desynchronized: true,
      willReadFrequently: false
    })
    if (!ctx) return

    // Clear canvas
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Save context state
    ctx.save()
    
    // Apply transformations
    ctx.translate(panX, panY)

    // Calculate visible area
    const startCol = Math.max(0, Math.floor(-panX / scaledCellSize))
    const endCol = Math.min(matrixWidth, Math.ceil((canvas.width - panX) / scaledCellSize))
    const startRow = Math.max(0, Math.floor(-panY / scaledCellSize))
    const endRow = Math.min(matrixHeight, Math.ceil((canvas.height - panY) / scaledCellSize))

    // Batch render by color to minimize state changes
    const colorBatches = new Map<string, Array<{x: number, y: number}>>()
    
    for (let row = startRow; row < endRow; row++) {
      const matrixRow = matrix[row]
      if (!matrixRow) continue
      
      for (let col = startCol; col < endCol; col++) {
        const symbol = matrixRow[col]
        if (!symbol) continue
        
        const color = colorCache.get(symbol) || '#ffffff'
        if (!colorBatches.has(color)) {
          colorBatches.set(color, [])
        }
        colorBatches.get(color)!.push({
          x: col * scaledCellSize,
          y: row * scaledCellSize
        })
      }
    }

    // Optimized batch rendering with Path2D for better performance
    colorBatches.forEach((cells, color) => {
      if (cells.length === 0) return
      
      ctx.fillStyle = color
      
      // Use Path2D for better performance with many rectangles
      if (cells.length > 100 && typeof Path2D !== 'undefined') {
        const path = new Path2D()
        cells.forEach(({x, y}) => {
          path.rect(x, y, scaledCellSize, scaledCellSize)
        })
        ctx.fill(path)
      } else {
        cells.forEach(({x, y}) => {
          ctx.fillRect(x, y, scaledCellSize, scaledCellSize)
        })
      }
    })

    // Render grid lines if enabled
    if (showGridLines && zoom > 0.5) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)'
      ctx.lineWidth = 0.5

      // Vertical lines
      for (let col = startCol; col <= endCol; col++) {
        const x = col * scaledCellSize
        ctx.beginPath()
        ctx.moveTo(x, startRow * scaledCellSize)
        ctx.lineTo(x, endRow * scaledCellSize)
        ctx.stroke()
      }

      // Horizontal lines
      for (let row = startRow; row <= endRow; row++) {
        const y = row * scaledCellSize
        ctx.beginPath()
        ctx.moveTo(startCol * scaledCellSize, y)
        ctx.lineTo(endCol * scaledCellSize, y)
        ctx.stroke()
      }
    }

    // Restore context
    ctx.restore()

    // Update performance stats
    const renderTime = performance.now() - startTime
    setLastRenderTime(renderTime)
    renderOp.end()

    // Update FPS
    if (animationFrameRef.current) {
      const currentFps = Math.round(1000 / renderTime)
      setFps(prev => Math.round((prev + currentFps) / 2))
    }
  }, [matrix, matrixWidth, matrixHeight, scaledCellSize, panX, panY, showGridLines, zoom, colorCache, startOperation])

  // Optimized rendering with throttling
  useEffect(() => {
    let lastRenderTime = 0
    const targetFPS = 60
    const frameInterval = 1000 / targetFPS
    
    const animate = (currentTime: number) => {
      if (currentTime - lastRenderTime >= frameInterval) {
        renderMatrix()
        lastRenderTime = currentTime
      }
      animationFrameRef.current = requestAnimationFrame(animate)
    }
    
    animationFrameRef.current = requestAnimationFrame(animate)
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [renderMatrix])

  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX - panX, y: e.clientY - panY })
  }, [panX, panY])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    
    setPanX(e.clientX - dragStart.x)
    setPanY(e.clientY - dragStart.y)
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Add wheel event listener with passive: false
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top

      const delta = e.deltaY > 0 ? 0.9 : 1.1
      const newZoom = Math.max(0.1, Math.min(10, zoom * delta))
      
      // Adjust pan to zoom at mouse position
      const scaleFactor = newZoom / zoom
      setPanX(x - (x - panX) * scaleFactor)
      setPanY(y - (y - panY) * scaleFactor)
      setZoom(newZoom)
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [zoom, panX, panY])

  // Export to image
  const handleExportImage = useCallback(() => {
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = matrixWidth * cellSize
    tempCanvas.height = matrixHeight * cellSize
    const ctx = tempCanvas.getContext('2d')
    if (!ctx) return

    // Render full matrix at original size
    matrix.forEach((row, rowIndex) => {
      row.forEach((symbol, colIndex) => {
        const color = colorCache.get(symbol) || '#ffffff'
        ctx.fillStyle = color
        ctx.fillRect(colIndex * cellSize, rowIndex * cellSize, cellSize, cellSize)
      })
    })

    // Download
    tempCanvas.toBlob(blob => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'pattern-matrix.png'
      a.click()
      URL.revokeObjectURL(url)
    })
  }, [matrix, matrixWidth, matrixHeight, cellSize, colorCache])

  const handleZoomReset = useCallback(() => {
    setZoom(1)
    setPanX(0)
    setPanY(0)
  }, [])

  if (matrix.length === 0) return null

  return (
    <Card className={`bg-card border-border ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>High-Performance Matrix Renderer</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setZoom(prev => Math.max(0.1, prev / 1.5))}>
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={handleZoomReset}>
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setZoom(prev => Math.min(10, prev * 1.5))}>
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportImage}>
              <Download className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="space-y-2">
            <Label>Zoom: {Math.round(zoom * 100)}%</Label>
            <Slider
              value={[zoom]}
              onValueChange={([v]) => setZoom(v)}
              min={0.1}
              max={5}
              step={0.1}
              className="w-full"
            />
          </div>
          
          <div className="space-y-2">
            <Label>Cell Size: {cellSize}px</Label>
            <Slider
              value={[cellSize]}
              onValueChange={([v]) => setCellSize(v)}
              min={1}
              max={20}
              step={1}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={showPerformanceStats}
                onCheckedChange={setShowPerformanceStats}
              />
              <Label>Show Stats</Label>
            </div>
          </div>
          
          {showPerformanceStats && (
            <div className="text-xs text-muted-foreground space-x-4">
              <span>Matrix: {matrixWidth}×{matrixHeight}</span>
              <span>FPS: {fps}</span>
              <span>Render: {lastRenderTime.toFixed(1)}ms</span>
              <span>Cells: {(endCol - startCol) * (endRow - startRow)}</span>
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Matrix size: {matrixWidth} × {matrixHeight} ({matrixWidth * matrixHeight} cells)
          </div>

          <div className="relative border border-border rounded bg-muted/20 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={800}
              height={600}
              className={`max-w-full h-auto ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              style={{ imageRendering: zoom > 2 ? 'pixelated' : 'auto' }}
            />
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
        </div>
      </CardContent>
    </Card>
  )
}