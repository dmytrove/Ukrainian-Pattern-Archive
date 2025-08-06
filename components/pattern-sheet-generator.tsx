"use client"

import { useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Download, FileImage } from "lucide-react"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface PatternSheetGeneratorProps {
  pattern: string[][]
  patternName: string
  palette: ColorPalette
  width: number
  height: number
}

export function PatternSheetGenerator({
  pattern,
  patternName,
  palette,
  width,
  height
}: PatternSheetGeneratorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    generatePatternSheet()
  }, [pattern, palette])

  const generatePatternSheet = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Configuration
    const cellSize = 10 // Size of each pattern cell
    const gridLineWidth = 0.5
    const padding = 40
    const spacing = 30
    const headerHeight = 60
    const targetCellsWidth = 110 // Target ~110 cells width for the tiled pattern
    
    // Calculate dimensions
    const basicPatternWidth = width * cellSize
    const basicPatternHeight = height * cellSize
    
    // Calculate how many times to repeat the pattern horizontally
    const tilesX = Math.ceil(targetCellsWidth / width)
    const tilesY = 1 // Only one row for horizontal repetition
    const tiledCellsWidth = tilesX * width // Actual cells width
    const tiledWidth = tiledCellsWidth * cellSize
    const tiledHeight = height * cellSize
    
    // Set canvas size
    const canvasWidth = Math.max(basicPatternWidth, tiledWidth) + padding * 2
    const canvasHeight = headerHeight + basicPatternHeight + spacing + tiledHeight + padding * 2
    
    canvas.width = canvasWidth
    canvas.height = canvasHeight
    
    // Clear canvas with white background
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)
    
    // Draw header
    ctx.fillStyle = "#000000"
    ctx.font = "bold 20px Arial"
    ctx.textAlign = "center"
    ctx.fillText(patternName, canvasWidth / 2, 30)
    
    ctx.font = "14px Arial"
    ctx.fillStyle = "#666666"
    ctx.fillText(`${width} × ${height}`, canvasWidth / 2, 50)
    
    // Function to draw a single pattern unit
    const drawPatternUnit = (startX: number, startY: number, scale: number = cellSize) => {
      pattern.forEach((row, rowIndex) => {
        row.forEach((symbol, colIndex) => {
          const color = palette.colors.find(c => c.symbol === symbol)
          const x = startX + colIndex * scale
          const y = startY + rowIndex * scale
          
          ctx.fillStyle = color?.hex || "#FFFFFF"
          ctx.fillRect(x, y, scale, scale)
        })
      })
    }
    
    // Draw basic pattern with grid
    const basicX = (canvasWidth - basicPatternWidth) / 2
    const basicY = headerHeight + padding
    
    // Label for basic pattern
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.textAlign = "left"
    ctx.fillText("Basic Pattern:", basicX, basicY - 10)
    
    // Draw basic pattern
    drawPatternUnit(basicX, basicY)
    
    // Draw grid lines for basic pattern
    ctx.strokeStyle = "#cccccc"
    ctx.lineWidth = gridLineWidth
    ctx.beginPath()
    
    // Vertical lines
    for (let i = 0; i <= width; i++) {
      ctx.moveTo(basicX + i * cellSize, basicY)
      ctx.lineTo(basicX + i * cellSize, basicY + basicPatternHeight)
    }
    
    // Horizontal lines
    for (let i = 0; i <= height; i++) {
      ctx.moveTo(basicX, basicY + i * cellSize)
      ctx.lineTo(basicX + basicPatternWidth, basicY + i * cellSize)
    }
    
    ctx.stroke()
    
    // Draw tiled pattern
    const tiledX = (canvasWidth - tiledWidth) / 2
    const tiledY = basicY + basicPatternHeight + spacing
    
    // Label for tiled pattern
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.fillText(`Tiled Pattern (${tiledCellsWidth} cells wide):`, tiledX, tiledY - 10)
    
    // Draw tiled pattern
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        drawPatternUnit(
          tiledX + tx * width * cellSize,
          tiledY + ty * height * cellSize
        )
      }
    }
    
    // Draw border around tiled pattern
    ctx.strokeStyle = "#999999"
    ctx.lineWidth = 1
    ctx.strokeRect(tiledX, tiledY, tiledWidth, tiledHeight)
    
    // Add color legend at bottom
    const legendY = tiledY + tiledHeight + 20
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.textAlign = "center"
    ctx.fillText("Colors:", canvasWidth / 2, legendY)
    
    const legendItemWidth = 80
    const legendStartX = (canvasWidth - palette.colors.length * legendItemWidth) / 2
    
    palette.colors.forEach((color, index) => {
      const x = legendStartX + index * legendItemWidth
      
      // Color square
      ctx.fillStyle = color.hex
      ctx.fillRect(x, legendY + 10, 15, 15)
      ctx.strokeStyle = "#000000"
      ctx.lineWidth = 0.5
      ctx.strokeRect(x, legendY + 10, 15, 15)
      
      // Color name
      ctx.fillStyle = "#000000"
      ctx.font = "11px Arial"
      ctx.textAlign = "left"
      ctx.fillText(`${color.symbol}: ${color.name}`, x + 20, legendY + 20)
    })
  }

  const downloadPatternSheet = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    canvas.toBlob((blob) => {
      if (!blob) return
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${patternName}-sheet.png`
      a.click()
      URL.revokeObjectURL(url)
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-medium flex items-center gap-2">
          <FileImage className="w-4 h-4" />
          Pattern Sheet
        </h3>
        <Button
          size="sm"
          variant="outline"
          onClick={downloadPatternSheet}
        >
          <Download className="w-4 h-4 mr-1" />
          Download Sheet
        </Button>
      </div>
      <div className="border border-border rounded-lg p-4 bg-background">
        <canvas
          ref={canvasRef}
          className="max-w-full h-auto mx-auto"
          style={{ imageRendering: "pixelated" }}
        />
      </div>
    </div>
  )
}