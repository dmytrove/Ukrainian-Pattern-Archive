"use client"

import type React from "react"
import { useState, useRef, useCallback, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Edit3,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Import,
  ChevronUp,
  ChevronDown,
} from "lucide-react"
import { WebGLMatrixRenderer } from "./webgl-matrix-renderer"
import type { PatternRegion, RegionEditMode, CanvasState, DetectedGroup } from "@/types"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface PatternRegionsEditorProps {
  image?: HTMLImageElement | null
  matrix: string[][]
  regions: PatternRegion[]
  gridSize: { width: number; height: number }
  onRegionsChange: (regions: PatternRegion[]) => void
  showGridLines: boolean
  detectedGroups?: DetectedGroup[]
  selectedPalette: ColorPalette
}

const REGION_COLORS = [
  "#FF6B6B",
  "#4ECDC4", 
  "#45B7D1",
  "#96CEB4",
  "#FFEAA7",
  "#DDA0DD",
  "#98D8C8",
  "#F7DC6F",
  "#BB8FCE",
  "#85C1E9",
]

export function PatternRegionsEditorEnhanced({
  image,
  matrix,
  regions,
  gridSize,
  onRegionsChange,
  showGridLines,
  detectedGroups = [],
  selectedPalette,
}: PatternRegionsEditorProps) {
  // Use actual matrix dimensions instead of gridSize prop for consistency
  const actualGridSize = {
    width: matrix[0]?.length || actualGridSize.width,
    height: matrix.length || actualGridSize.height
  }
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [editMode, setEditMode] = useState<RegionEditMode>({
    isActive: false,
    selectedRegion: null,
    dragStart: null,
    resizeHandle: null,
  })

  const [newRegionName, setNewRegionName] = useState("")
  const [focusedRegionIndex, setFocusedRegionIndex] = useState(0)
  const [webglTransform, setWebglTransform] = useState({ zoom: 1, panX: 0, panY: 0 })

  // Transform screen coordinates to matrix coordinates
  const screenToMatrix = useCallback(
    (screenX: number, screenY: number) => {
      const container = containerRef.current
      if (!container) return { row: 0, col: 0 }

      const rect = container.getBoundingClientRect()
      let x = screenX - rect.left
      let y = screenY - rect.top

      // Apply inverse transform to account for WebGL zoom and pan
      // WebGL applies: (position * scale + translation), so inverse is: (position - translation) / scale
      x = (x - webglTransform.panX) / webglTransform.zoom
      y = (y - webglTransform.panY) / webglTransform.zoom

      // Convert to matrix coordinates using square cells
      const availableWidth = rect.width
      const availableHeight = rect.height
      const cellSizeW = availableWidth / actualGridSize.width
      const cellSizeH = availableHeight / actualGridSize.height
      const cellSize = Math.min(cellSizeW, cellSizeH)
      
      const col = Math.floor(x / cellSize)
      const row = Math.floor(y / cellSize)

      return {
        row: Math.max(0, Math.min(actualGridSize.height - 1, row)),
        col: Math.max(0, Math.min(actualGridSize.width - 1, col)),
      }
    },
    [actualGridSize, webglTransform],
  )

  // Draw overlay canvas with regions
  const drawOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Match container size
    const rect = container.getBoundingClientRect()
    canvas.width = rect.width
    canvas.height = rect.height

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Save context for transforms
    ctx.save()

    // Apply WebGL transform to match the matrix renderer
    // WebGL applies: (position * scale + translation), so we need to match that
    ctx.scale(webglTransform.zoom, webglTransform.zoom)
    ctx.translate(webglTransform.panX / webglTransform.zoom, webglTransform.panY / webglTransform.zoom)

    // Calculate square cell dimensions (base size) - match WebGL renderer logic
    const availableWidth = canvas.width
    const availableHeight = canvas.height
    const cellSizeW = availableWidth / actualGridSize.width
    const cellSizeH = availableHeight / actualGridSize.height
    const cellSize = Math.min(cellSizeW, cellSizeH)
    
    const baseCellWidth = cellSize
    const baseCellHeight = cellSize

    // Draw regions
    regions.forEach((region, index) => {
      if (!region.isSelected) return

      const x = region.bounds.minCol * baseCellWidth
      const y = region.bounds.minRow * baseCellHeight
      const width = (region.bounds.maxCol - region.bounds.minCol + 1) * baseCellWidth
      const height = (region.bounds.maxRow - region.bounds.minRow + 1) * baseCellHeight

      const isFocused = index === focusedRegionIndex
      const isSelected = editMode.selectedRegion === region.id

      // Draw filled region background
      ctx.fillStyle = region.color + (isFocused ? '60' : '30')
      ctx.fillRect(x, y, width, height)

      // Draw region border (adjust line width for zoom)
      ctx.strokeStyle = region.color
      ctx.lineWidth = (isSelected ? 4 : isFocused ? 3 : 2) / webglTransform.zoom
      ctx.strokeRect(x, y, width, height)

      // Draw region info (adjust font size for zoom)
      ctx.fillStyle = "#FFFFFF"
      ctx.strokeStyle = "#000000"
      ctx.lineWidth = 1 / webglTransform.zoom
      ctx.font = `bold ${14 / webglTransform.zoom}px sans-serif`

      const text = region.name
      const textMetrics = ctx.measureText(text)
      const textHeight = 16 / webglTransform.zoom

      // Background for text
      ctx.fillStyle = region.color + "CC"
      ctx.fillRect(x + 2 / webglTransform.zoom, y + 2 / webglTransform.zoom, textMetrics.width + 8 / webglTransform.zoom, textHeight + 4 / webglTransform.zoom)

      // Text
      ctx.fillStyle = "#FFFFFF"
      ctx.fillText(text, x + 6 / webglTransform.zoom, y + textHeight)

      // Size info
      const sizeText = `${region.bounds.maxCol - region.bounds.minCol + 1}×${region.bounds.maxRow - region.bounds.minRow + 1}`
      ctx.font = `${10 / webglTransform.zoom}px sans-serif`
      ctx.fillText(sizeText, x + 6 / webglTransform.zoom, y + textHeight + 12 / webglTransform.zoom)

      // Auto-detection indicator
      if (region.conversion?.fromAutoDetected) {
        ctx.fillStyle = "#FFA500"
        ctx.fillRect(x + width - 40 / webglTransform.zoom, y + 2 / webglTransform.zoom, 36 / webglTransform.zoom, 14 / webglTransform.zoom)
        ctx.fillStyle = "#FFFFFF"
        ctx.font = `bold ${8 / webglTransform.zoom}px sans-serif`
        ctx.fillText("AUTO", x + width - 38 / webglTransform.zoom, y + 12 / webglTransform.zoom)
      }

      // Draw resize handles if selected
      if (editMode.selectedRegion === region.id) {
        const handleSize = 10 / webglTransform.zoom
        ctx.fillStyle = "#FFFFFF"
        ctx.strokeStyle = region.color
        ctx.lineWidth = 2 / webglTransform.zoom

        const handles = [
          { x: x - handleSize / 2, y: y - handleSize / 2 },
          { x: x + width - handleSize / 2, y: y - handleSize / 2 },
          { x: x - handleSize / 2, y: y + height - handleSize / 2 },
          { x: x + width - handleSize / 2, y: y + height - handleSize / 2 },
          { x: x + width / 2 - handleSize / 2, y: y - handleSize / 2 },
          { x: x + width / 2 - handleSize / 2, y: y + height - handleSize / 2 },
          { x: x - handleSize / 2, y: y + height / 2 - handleSize / 2 },
          { x: x + width - handleSize / 2, y: y + height / 2 - handleSize / 2 },
        ]

        handles.forEach((handle) => {
          ctx.fillRect(handle.x, handle.y, handleSize, handleSize)
          ctx.strokeRect(handle.x, handle.y, handleSize, handleSize)
        })
      }
    })

    // Restore context
    ctx.restore()
  }, [regions, actualGridSize, editMode.selectedRegion, focusedRegionIndex, webglTransform])

  // Redraw overlay when regions change
  useEffect(() => {
    drawOverlay()
  }, [drawOverlay])

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      drawOverlay()
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [drawOverlay])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editMode.isActive) return

      switch (e.key) {
        case "PageUp":
          e.preventDefault()
          setFocusedRegionIndex((prev) => Math.max(0, prev - 1))
          if (regions.length > 0) {
            setEditMode((prev) => ({
              ...prev,
              selectedRegion: regions[Math.max(0, focusedRegionIndex - 1)]?.id || null,
            }))
          }
          break
        case "PageDown":
          e.preventDefault()
          setFocusedRegionIndex((prev) => Math.min(regions.length - 1, prev + 1))
          if (regions.length > 0) {
            setEditMode((prev) => ({
              ...prev,
              selectedRegion: regions[Math.min(regions.length - 1, focusedRegionIndex + 1)]?.id || null,
            }))
          }
          break
        case "Escape":
          setEditMode((prev) => ({ ...prev, selectedRegion: null }))
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [editMode.isActive, regions, focusedRegionIndex])

  const getRegionAtPoint = (row: number, col: number): PatternRegion | null => {
    for (const region of regions) {
      if (!region.isSelected) continue

      if (
        row >= region.bounds.minRow &&
        row <= region.bounds.maxRow &&
        col >= region.bounds.minCol &&
        col <= region.bounds.maxCol
      ) {
        return region
      }
    }
    return null
  }

  const getResizeHandle = (screenX: number, screenY: number, region: PatternRegion): string | null => {
    const container = containerRef.current
    if (!container) return null

    const rect = container.getBoundingClientRect()
    let x = screenX - rect.left
    let y = screenY - rect.top

    // Apply inverse WebGL transform
    x = (x - webglTransform.panX) / webglTransform.zoom
    y = (y - webglTransform.panY) / webglTransform.zoom

    const baseCellWidth = rect.width / actualGridSize.width
    const baseCellHeight = rect.height / actualGridSize.height
    const handleSize = 8 / webglTransform.zoom

    const regionX = region.bounds.minCol * baseCellWidth
    const regionY = region.bounds.minRow * baseCellHeight
    const regionWidth = (region.bounds.maxCol - region.bounds.minCol + 1) * baseCellWidth
    const regionHeight = (region.bounds.maxRow - region.bounds.minRow + 1) * baseCellHeight

    const handles = [
      { x: regionX, y: regionY, handle: "nw" },
      { x: regionX + regionWidth, y: regionY, handle: "ne" },
      { x: regionX, y: regionY + regionHeight, handle: "sw" },
      { x: regionX + regionWidth, y: regionY + regionHeight, handle: "se" },
      { x: regionX + regionWidth / 2, y: regionY, handle: "n" },
      { x: regionX + regionWidth / 2, y: regionY + regionHeight, handle: "s" },
      { x: regionX, y: regionY + regionHeight / 2, handle: "w" },
      { x: regionX + regionWidth, y: regionY + regionHeight / 2, handle: "e" },
    ]

    for (const h of handles) {
      if (Math.abs(x - h.x) <= handleSize && Math.abs(y - h.y) <= handleSize) {
        return h.handle
      }
    }
    return null
  }

  const handleOverlayMouseDown = (e: React.MouseEvent) => {
    if (!editMode.isActive) return

    const { row, col } = screenToMatrix(e.clientX, e.clientY)

    const selectedRegion = regions.find((r) => r.id === editMode.selectedRegion)
    if (selectedRegion) {
      const handle = getResizeHandle(e.clientX, e.clientY, selectedRegion)
      if (handle) {
        setEditMode((prev) => ({ 
          ...prev, 
          resizeHandle: handle, 
          dragStart: { x: e.clientX, y: e.clientY } 
        }))
        return
      }
    }

    const region = getRegionAtPoint(row, col)
    if (region) {
      const regionIndex = regions.findIndex((r) => r.id === region.id)
      setFocusedRegionIndex(regionIndex)
      setEditMode((prev) => ({ 
        ...prev, 
        selectedRegion: region.id, 
        dragStart: { x: e.clientX, y: e.clientY } 
      }))
    } else {
      setEditMode((prev) => ({ ...prev, selectedRegion: null }))
    }
  }

  const handleOverlayMouseMove = (e: React.MouseEvent) => {
    if (!editMode.isActive || !editMode.dragStart) return

    const { row: currentRow, col: currentCol } = screenToMatrix(e.clientX, e.clientY)
    const { row: startRow, col: startCol } = screenToMatrix(editMode.dragStart.x, editMode.dragStart.y)

    const deltaRows = currentRow - startRow
    const deltaCols = currentCol - startCol

    if (editMode.selectedRegion && (deltaCols !== 0 || deltaRows !== 0)) {
      const updatedRegions = regions.map((region) => {
        if (region.id !== editMode.selectedRegion) return region

        const newBounds = { ...region.bounds }

        if (editMode.resizeHandle) {
          // Resize region
          switch (editMode.resizeHandle) {
            case "nw":
              newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
              newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
              break
            case "ne":
              newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
              newBounds.maxCol = Math.min(actualGridSize.width - 1, region.bounds.maxCol + deltaCols)
              break
            case "sw":
              newBounds.maxRow = Math.min(actualGridSize.height - 1, region.bounds.maxRow + deltaRows)
              newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
              break
            case "se":
              newBounds.maxRow = Math.min(actualGridSize.height - 1, region.bounds.maxRow + deltaRows)
              newBounds.maxCol = Math.min(actualGridSize.width - 1, region.bounds.maxCol + deltaCols)
              break
            case "n":
              newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
              break
            case "s":
              newBounds.maxRow = Math.min(actualGridSize.height - 1, region.bounds.maxRow + deltaRows)
              break
            case "w":
              newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
              break
            case "e":
              newBounds.maxCol = Math.min(actualGridSize.width - 1, region.bounds.maxCol + deltaCols)
              break
          }
        } else {
          // Move region
          const width = region.bounds.maxCol - region.bounds.minCol
          const height = region.bounds.maxRow - region.bounds.minRow

          newBounds.minCol = Math.max(0, Math.min(actualGridSize.width - 1 - width, region.bounds.minCol + deltaCols))
          newBounds.maxCol = newBounds.minCol + width
          newBounds.minRow = Math.max(0, Math.min(actualGridSize.height - 1 - height, region.bounds.minRow + deltaRows))
          newBounds.maxRow = newBounds.minRow + height
        }

        // Ensure bounds are valid
        if (newBounds.minRow <= newBounds.maxRow && newBounds.minCol <= newBounds.maxCol) {
          return { ...region, bounds: newBounds }
        }
        return region
      })

      onRegionsChange(updatedRegions)
      setEditMode((prev) => ({ ...prev, dragStart: { x: e.clientX, y: e.clientY } }))
    }
  }

  const handleOverlayMouseUp = () => {
    setEditMode((prev) => ({ ...prev, dragStart: null, resizeHandle: null }))
  }

  const importAutoDetectedRegions = () => {
    const newRegions: PatternRegion[] = detectedGroups.map((group, index) => ({
      id: `auto-${group.id}`,
      name: `Auto Region ${group.id}`,
      bounds: group.customBounds || group.bounds,
      isSelected: true,
      color: REGION_COLORS[index % REGION_COLORS.length],
      conversion: {
        fromAutoDetected: true,
        originalGroupId: group.id,
      },
    }))

    onRegionsChange([...regions, ...newRegions])
  }

  const addNewRegion = () => {
    if (!newRegionName.trim()) return

    const newRegion: PatternRegion = {
      id: Date.now().toString(),
      name: newRegionName.trim(),
      bounds: {
        minRow: Math.floor(actualGridSize.height * 0.2),
        maxRow: Math.floor(actualGridSize.height * 0.8),
        minCol: Math.floor(actualGridSize.width * 0.2),
        maxCol: Math.floor(actualGridSize.width * 0.8),
      },
      isSelected: true,
      color: REGION_COLORS[regions.length % REGION_COLORS.length],
    }

    onRegionsChange([...regions, newRegion])
    setNewRegionName("")
    setFocusedRegionIndex(regions.length)
  }

  const deleteRegion = (regionId: string) => {
    const regionIndex = regions.findIndex((r) => r.id === regionId)
    onRegionsChange(regions.filter((r) => r.id !== regionId))

    if (editMode.selectedRegion === regionId) {
      setEditMode((prev) => ({ ...prev, selectedRegion: null }))
    }

    if (regionIndex === focusedRegionIndex && regions.length > 1) {
      setFocusedRegionIndex(Math.max(0, regionIndex - 1))
    }
  }

  const toggleRegionVisibility = (regionId: string) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, isSelected: !r.isSelected } : r)))
  }

  const updateRegionBounds = (regionId: string, bounds: PatternRegion["bounds"]) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, bounds } : r)))
  }

  const updateRegionHeightConstraints = (regionId: string, minHeight?: number, maxHeight?: number) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, minHeight, maxHeight } : r)))
  }

  const navigateRegion = (direction: "up" | "down") => {
    if (regions.length === 0) return

    const newIndex =
      direction === "up" ? Math.max(0, focusedRegionIndex - 1) : Math.min(regions.length - 1, focusedRegionIndex + 1)

    setFocusedRegionIndex(newIndex)
    if (editMode.isActive) {
      setEditMode((prev) => ({ ...prev, selectedRegion: regions[newIndex]?.id || null }))
    }
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* Canvas */}
      <div className="lg:col-span-2">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex justify-between items-center">
              <span>Pattern Regions Editor (Enhanced)</span>
              <div className="flex gap-2">
                <Button
                  variant={editMode.isActive ? "default" : "outline"}
                  size="sm"
                  onClick={() => setEditMode((prev) => ({ ...prev, isActive: !prev.isActive }))}
                >
                  <Edit3 className="w-4 h-4 mr-2" />
                  {editMode.isActive ? "Exit Edit" : "Edit Regions"}
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div ref={containerRef} className="relative w-full">
              {/* WebGL Matrix Renderer */}
              <WebGLMatrixRenderer
                matrix={matrix}
                selectedPalette={selectedPalette}
                showGridLines={showGridLines}
                className="w-full"
                onTransformChange={setWebglTransform}
              />
              
              {/* Overlay Canvas for Regions */}
              <canvas
                ref={overlayCanvasRef}
                className={`absolute inset-0 w-full h-full pointer-events-${editMode.isActive ? 'auto' : 'none'} ${
                  editMode.isActive ? "cursor-crosshair z-10" : ""
                }`}
                style={{ touchAction: "none" }}
                onMouseDown={handleOverlayMouseDown}
                onMouseMove={handleOverlayMouseMove}
                onMouseUp={handleOverlayMouseUp}
              />
            </div>
            
            <div className="flex justify-between items-center mt-2 text-xs text-muted-foreground">
              <div>WebGL Matrix Renderer with Pattern Regions Overlay</div>
              <div>
                {editMode.isActive
                  ? "Edit Mode: Drag regions, use handles to resize"
                  : "View Mode: Click 'Edit Regions' to modify"}
              </div>
            </div>
            {editMode.isActive && regions.length > 0 && (
              <div className="mt-2 text-xs text-muted-foreground">
                Navigation: PageUp/PageDown to switch regions | Escape to deselect | Focused:{" "}
                {regions[focusedRegionIndex]?.name}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="space-y-4">
        {detectedGroups.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Import className="w-5 h-5" />
                Auto-Detected Regions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{detectedGroups.length} regions detected automatically</p>
                <Button onClick={importAutoDetectedRegions} className="w-full">
                  Import Auto-Detected Regions
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add Region
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <Label>Region Name</Label>
                <Input
                  value={newRegionName}
                  onChange={(e) => setNewRegionName(e.target.value)}
                  placeholder="Enter region name"
                  onKeyDown={(e) => e.key === "Enter" && addNewRegion()}
                />
              </div>
              <Button onClick={addNewRegion} disabled={!newRegionName.trim()} className="w-full">
                Add Region
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex justify-between items-center">
              <span>Regions ({regions.length})</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => navigateRegion("up")}>
                  <ChevronUp className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => navigateRegion("down")}>
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {regions.map((region, index) => (
                <div
                  key={region.id}
                  className={`border rounded p-3 space-y-3 transition-colors ${
                    index === focusedRegionIndex ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded border" style={{ backgroundColor: region.color }} />
                      <span className="font-medium">{region.name}</span>
                      <Badge variant="secondary">
                        {region.bounds.maxCol - region.bounds.minCol + 1}×
                        {region.bounds.maxRow - region.bounds.minRow + 1}
                      </Badge>
                      {region.conversion?.fromAutoDetected && (
                        <Badge variant="outline" className="text-xs">
                          AUTO
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggleRegionVisibility(region.id)}>
                        {region.isSelected ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteRegion(region.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Bounds Controls */}
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <Label className="text-xs">Min Row</Label>
                      <Input
                        type="number"
                        value={region.bounds.minRow}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            minRow: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Row</Label>
                      <Input
                        type="number"
                        value={region.bounds.maxRow}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            maxRow: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Min Col</Label>
                      <Input
                        type="number"
                        value={region.bounds.minCol}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            minCol: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Col</Label>
                      <Input
                        type="number"
                        value={region.bounds.maxCol}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            maxCol: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                  </div>

                  {/* Height Constraints */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Min Height</Label>
                      <Input
                        type="number"
                        value={region.minHeight || ""}
                        onChange={(e) =>
                          updateRegionHeightConstraints(
                            region.id,
                            e.target.value ? Number.parseInt(e.target.value) : undefined,
                            region.maxHeight,
                          )
                        }
                        placeholder="Auto"
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Height</Label>
                      <Input
                        type="number"
                        value={region.maxHeight || ""}
                        onChange={(e) =>
                          updateRegionHeightConstraints(
                            region.id,
                            region.minHeight,
                            e.target.value ? Number.parseInt(e.target.value) : undefined,
                          )
                        }
                        placeholder="Auto"
                        className="h-7"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}