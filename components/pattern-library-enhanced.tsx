"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Library, Trash2, Search, Grid, List, Download, FileImage, Calendar, ArrowUpDown, ArrowUp, ArrowDown, Edit2, Check, X, AlertTriangle, FileJson, Image, Sparkles, Info, Settings, Tag } from "lucide-react"
import { getDatabase } from "@/lib/database"
import { PatternSheetGenerator } from "./pattern-sheet-generator"
import { PatternDetailModal } from "./pattern-detail-modal"
import { AiNameSelectionDialog } from "./ai-name-selection-dialog"
import { AiNamingModal } from "./ai-naming-modal"
import { PatternMetadataEditor } from "./pattern-metadata-editor"
import { UkrainianNotationDisplay } from "./ukrainian-notation-display"
import { getSettings } from "./settings-tab"
import { patternNotationService } from "@/lib/pattern-notation-service"

type SortField = 'name' | 'height' | 'width' | 'size' | 'created' | 'page' | 'colors' | 'complexity'
type SortDirection = 'asc' | 'desc'
type GroupBy = 'none' | 'height' | 'width' | 'size' | 'page' | 'colors' | 'complexity' | 'symmetry' | 'motif'
type ViewMode = 'cards' | 'table'

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface PatternLibraryItem {
  id: string
  name: string
  pattern: string[][]
  width: number
  height: number
  tags: string[]
  createdAt: Date
  alternativeNames?: string[]
  aiGenerated?: boolean
}

interface PatternLibraryEnhancedProps {
  patternLibrary: PatternLibraryItem[]
  selectedPalette: ColorPalette
  onRemovePattern: (id: string) => void
  onUpdatePatternName?: (patternId: string, newName: string) => boolean
  onUpdatePatternMetadata?: (patternId: string, metadata: Partial<PatternLibraryItem>) => boolean
}

export function PatternLibraryEnhanced({
  patternLibrary,
  selectedPalette,
  onRemovePattern,
  onUpdatePatternName,
  onUpdatePatternMetadata,
}: PatternLibraryEnhancedProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [viewMode, setViewMode] = useState<ViewMode>("cards")
  const [sortField, setSortField] = useState<SortField>('created')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [groupBy, setGroupBy] = useState<GroupBy>('none')
  const [editingPatternId, setEditingPatternId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState("")
  const [patternSourceInfo, setPatternSourceInfo] = useState<Record<string, { pageId: string; groupId: number; scanTimestamp: string; pageName?: string }>>({})
  const [showPatternSheet, setShowPatternSheet] = useState<string | null>(null)
  const [aiNamingInProgress, setAiNamingInProgress] = useState<string | null>(null)
  const [selectedPattern, setSelectedPattern] = useState<PatternLibraryItem | null>(null)
  const [aiSuggestions, setAiSuggestions] = useState<{primary: string, alternatives: string[]} | null>(null)
  const [currentPatternForNaming, setCurrentPatternForNaming] = useState<PatternLibraryItem | null>(null)
  const [editingMetadata, setEditingMetadata] = useState<PatternLibraryItem | null>(null)
  const [aiNamingPattern, setAiNamingPattern] = useState<PatternLibraryItem | null>(null)
  const [generatingNotation, setGeneratingNotation] = useState<string | null>(null)
  const [notationGenerated, setNotationGenerated] = useState<Set<string>>(new Set())
  // Ukrainian notation filters
  const [symmetryGroupFilter, setSymmetryGroupFilter] = useState<string>("all")
  const [regionFilter, setRegionFilter] = useState<string>("all")
  const [motifFilter, setMotifFilter] = useState<string>("all")
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  
  // Additional filters
  const [colorCountFilter, setColorCountFilter] = useState<string>("all")
  const [sizeFilter, setSizeFilter] = useState<string>("all")
  const [shapeFilter, setShapeFilter] = useState<string>("all")
  
  // Bulk edit functionality
  const [selectedPatterns, setSelectedPatterns] = useState<Set<string>>(new Set())
  const [showBulkEdit, setShowBulkEdit] = useState(false)
  const [bulkEditType, setBulkEditType] = useState<'notation' | 'names' | 'tags'>('notation')
  const [bulkProcessing, setBulkProcessing] = useState(false)

  // Helper function to get unique colors from pattern
  const getPatternColors = (pattern: string[][], includeWhite: boolean = false): string[] => {
    const uniqueSymbols = [...new Set(pattern.flat())]
    const colors = uniqueSymbols.map(symbol => {
      const color = selectedPalette.colors.find(c => c.symbol === symbol)
      return { hex: color?.hex || "#FFFFFF", symbol }
    })
    
    if (includeWhite) {
      // Include white but put it last
      return colors
        .sort((a, b) => a.hex === "#FFFFFF" ? 1 : b.hex === "#FFFFFF" ? -1 : 0)
        .map(c => c.hex)
    } else {
      // Filter out white/background
      return colors.filter(c => c.hex !== "#FFFFFF").map(c => c.hex)
    }
  }

  // Helper function to create tiled pattern up to maxCells - horizontal tiling only
  const createTiledPattern = (pattern: string[][], maxCells: number = 50): { pattern: string[][], width: number, height: number } => {
    const originalWidth = pattern[0]?.length || 1
    const originalHeight = pattern.length
    const originalCells = originalWidth * originalHeight
    
    if (originalCells >= maxCells) {
      return { pattern, width: originalWidth, height: originalHeight }
    }
    
    // Calculate how many times we can tile horizontally
    const maxHorizontalTiles = Math.floor(maxCells / originalCells)
    
    // For horizontal tiling, we keep the same height and repeat width
    const tilesX = Math.min(maxHorizontalTiles, 5) // Limit to 5 horizontal repetitions for visual clarity
    
    // Create horizontally tiled pattern
    const tiledPattern: string[][] = []
    for (let row = 0; row < originalHeight; row++) {
      const newRow: string[] = []
      for (let tileX = 0; tileX < tilesX; tileX++) {
        newRow.push(...pattern[row])
      }
      tiledPattern.push(newRow)
    }
    
    return { 
      pattern: tiledPattern, 
      width: originalWidth * tilesX, 
      height: originalHeight 
    }
  }

  // Load source information for all patterns
  useEffect(() => {
    const db = getDatabase()
    const sourceInfo: Record<string, { pageId: string; groupId: number; scanTimestamp: string; pageName?: string }> = {}
    
    patternLibrary.forEach(pattern => {
      const info = db.getPatternSourceInfo(pattern.id)
      if (info) {
        const page = db.getPage(info.pageId)
        sourceInfo[pattern.id] = {
          ...info,
          pageName: page?.name || 'Unknown Page'
        }
      }
    })
    
    setPatternSourceInfo(sourceInfo)
  }, [patternLibrary])

  // Filtering and sorting logic
  const filteredAndSortedPatterns = patternLibrary
    .filter((item) => {
      // Basic text search
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.tags.some((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase())) ||
        patternSourceInfo[item.id]?.pageName?.toLowerCase().includes(searchTerm.toLowerCase())
      
      if (!matchesSearch) return false
      
      // Ukrainian notation filters
      if (symmetryGroupFilter !== "all" && (!item.ukrainianNotation || item.ukrainianNotation.crystallographic.symmetryGroup !== symmetryGroupFilter)) {
        return false
      }
      
      if (regionFilter !== "all" && (!item.ukrainianNotation || item.ukrainianNotation.cultural.region !== regionFilter)) {
        return false
      }
      
      if (motifFilter !== "all" && (!item.ukrainianNotation || item.ukrainianNotation.semantic.primaryMotif !== motifFilter)) {
        return false
      }
      
      // Additional filters
      if (colorCountFilter !== "all") {
        const colorCount = getPatternColors(item.pattern).length
        if (colorCountFilter === "4") {
          if (colorCount < 4) return false
        } else {
          const filterColorCount = parseInt(colorCountFilter)
          if (colorCount !== filterColorCount) return false
        }
      }
      
      if (sizeFilter !== "all") {
        const size = item.width * item.height
        switch (sizeFilter) {
          case "small":
            if (size > 25) return false
            break
          case "medium":
            if (size <= 25 || size > 100) return false
            break
          case "large":
            if (size <= 100) return false
            break
        }
      }
      
      if (shapeFilter !== "all") {
        const aspectRatio = item.width / item.height
        switch (shapeFilter) {
          case "square":
            if (Math.abs(aspectRatio - 1) > 0.2) return false
            break
          case "horizontal":
            if (aspectRatio < 1.5) return false
            break
          case "vertical":
            if (aspectRatio > 0.67) return false
            break
        }
      }
      
      return true
    })
    .sort((a, b) => {
      let comparison = 0
      
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name)
          break
        case 'height':
          comparison = a.height - b.height
          break
        case 'width':
          comparison = a.width - b.width
          break
        case 'size':
          comparison = (a.width * a.height) - (b.width * b.height)
          break
        case 'created':
          comparison = a.createdAt.getTime() - b.createdAt.getTime()
          break
        case 'page':
          const pageA = patternSourceInfo[a.id]?.pageName || ''
          const pageB = patternSourceInfo[b.id]?.pageName || ''
          comparison = pageA.localeCompare(pageB)
          break
        case 'colors':
          const colorsA = getPatternColors(a.pattern).length
          const colorsB = getPatternColors(b.pattern).length
          comparison = colorsA - colorsB
          break
        case 'complexity':
          // Simple complexity metric: unique colors + size factor
          const complexityA = getPatternColors(a.pattern).length + (a.width * a.height) / 10
          const complexityB = getPatternColors(b.pattern).length + (b.width * b.height) / 10
          comparison = complexityA - complexityB
          break
      }
      
      return sortDirection === 'asc' ? comparison : -comparison
    })

  // Grouping logic
  const groupedPatterns = groupBy === 'none' 
    ? [{ key: 'all', title: '', patterns: filteredAndSortedPatterns }]
    : Object.entries(
        filteredAndSortedPatterns.reduce((groups, pattern) => {
          let groupKey = ''
          let groupTitle = ''
          
          switch (groupBy) {
            case 'height':
              groupKey = `height-${pattern.height}`
              groupTitle = `Height: ${pattern.height}`
              break
            case 'width':
              groupKey = `width-${pattern.width}`
              groupTitle = `Width: ${pattern.width}`
              break
            case 'size':
              const size = pattern.width * pattern.height
              const sizeCategory = size <= 25 ? 'Small' : size <= 100 ? 'Medium' : 'Large'
              groupKey = `size-${sizeCategory}`
              groupTitle = `${sizeCategory} (${size <= 25 ? '≤25' : size <= 100 ? '26-100' : '>100'} cells)`
              break
            case 'page':
              const pageName = patternSourceInfo[pattern.id]?.pageName || 'Unknown Page'
              groupKey = `page-${patternSourceInfo[pattern.id]?.pageId || 'unknown'}`
              groupTitle = pageName
              break
            case 'colors':
              const colorCount = getPatternColors(pattern.pattern).length
              groupKey = `colors-${colorCount}`
              groupTitle = `${colorCount} Color${colorCount !== 1 ? 's' : ''}`
              break
            case 'complexity':
              const complexity = getPatternColors(pattern.pattern).length + (pattern.width * pattern.height) / 10
              const complexityLevel = complexity <= 5 ? 'Simple' : complexity <= 15 ? 'Moderate' : 'Complex'
              groupKey = `complexity-${complexityLevel}`
              groupTitle = `${complexityLevel} Patterns`
              break
            case 'symmetry':
              const symmetry = pattern.ukrainianNotation?.crystallographic.symmetryGroup || 'Unknown'
              groupKey = `symmetry-${symmetry}`
              groupTitle = `Symmetry: ${symmetry}`
              break
            case 'motif':
              const motif = pattern.ukrainianNotation?.semantic.primaryMotif || 'Unknown'
              groupKey = `motif-${motif}`
              groupTitle = `Motif: ${motif.replace('_', ' ')}`
              break
          }
          
          if (!groups[groupKey]) {
            groups[groupKey] = []
          }
          groups[groupKey].push(pattern)
          return groups
        }, {} as Record<string, PatternLibraryItem[]>)
      ).map(([key, patterns]) => ({
        key,
        title: key.split('-').slice(1).join('-'),
        patterns
      }))

  const totalPatterns = filteredAndSortedPatterns.length

  const exportPattern = (pattern: PatternLibraryItem) => {
    const csvContent = pattern.pattern.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${pattern.name}-pattern.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportLibraryToJSON = (exportFiltered: boolean = false) => {
    const patternsToExport = exportFiltered ? filteredAndSortedPatterns : patternLibrary
    
    const exportData = {
      exportDate: new Date().toISOString(),
      totalPatterns: patternsToExport.length,
      palette: selectedPalette,
      patterns: patternsToExport.map(pattern => ({
        id: pattern.id,
        name: pattern.name,
        width: pattern.width,
        height: pattern.height,
        pattern: pattern.pattern,
        tags: pattern.tags,
        createdAt: pattern.createdAt.toISOString(),
        sourceInfo: patternSourceInfo[pattern.id] || null,
        alternativeNames: pattern.alternativeNames || [],
        aiGenerated: pattern.aiGenerated || false
      }))
    }
    
    const jsonContent = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonContent], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    const filename = exportFiltered 
      ? `pattern-library-filtered-${new Date().toISOString().split('T')[0]}.json`
      : `pattern-library-${new Date().toISOString().split('T')[0]}.json`
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const generatePatternSheetForItem = (item: PatternLibraryItem) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Get settings
    const settings = getSettings()

    // Configuration
    const cellSize = 10
    const gridLineWidth = 0.5
    const padding = 40
    const spacing = 30
    const headerHeight = 60
    const targetCellsWidth = settings.patternSheetCellWidth || 110
    
    // Calculate dimensions
    const basicPatternWidth = item.width * cellSize
    const basicPatternHeight = item.height * cellSize
    
    // Calculate repetitions to achieve ~110 cells width
    const tilesX = Math.ceil(targetCellsWidth / item.width)
    const tilesY = 1 // Only one row for horizontal repetition
    const tiledCellsWidth = tilesX * item.width // Actual cells width
    const tiledWidth = tiledCellsWidth * cellSize
    const tiledHeight = item.height * cellSize
    
    // Set canvas size
    const canvasWidth = Math.max(basicPatternWidth, tiledWidth) + padding * 2
    const canvasHeight = headerHeight + basicPatternHeight + spacing + tiledHeight + padding * 2
    
    canvas.width = canvasWidth
    canvas.height = canvasHeight
    
    // Clear canvas
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)
    
    // Draw header
    ctx.fillStyle = "#000000"
    ctx.font = "bold 20px Arial"
    ctx.textAlign = "center"
    ctx.fillText(item.name, canvasWidth / 2, 30)
    
    ctx.font = "14px Arial"
    ctx.fillStyle = "#666666"
    ctx.fillText(`${item.width} × ${item.height}`, canvasWidth / 2, 50)
    
    // Function to draw pattern unit
    const drawPatternUnit = (startX: number, startY: number, scale: number = cellSize) => {
      item.pattern.forEach((row, rowIndex) => {
        row.forEach((symbol, colIndex) => {
          const color = selectedPalette.colors.find(c => c.symbol === symbol)
          const x = startX + colIndex * scale
          const y = startY + rowIndex * scale
          
          ctx.fillStyle = color?.hex || "#FFFFFF"
          ctx.fillRect(x, y, scale, scale)
        })
      })
    }
    
    // Draw basic pattern
    const basicX = (canvasWidth - basicPatternWidth) / 2
    const basicY = headerHeight + padding
    
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.textAlign = "left"
    ctx.fillText("Basic Pattern:", basicX, basicY - 10)
    
    drawPatternUnit(basicX, basicY)
    
    // Draw grid
    ctx.strokeStyle = "#cccccc"
    ctx.lineWidth = gridLineWidth
    ctx.beginPath()
    
    for (let i = 0; i <= item.width; i++) {
      ctx.moveTo(basicX + i * cellSize, basicY)
      ctx.lineTo(basicX + i * cellSize, basicY + basicPatternHeight)
    }
    
    for (let i = 0; i <= item.height; i++) {
      ctx.moveTo(basicX, basicY + i * cellSize)
      ctx.lineTo(basicX + basicPatternWidth, basicY + i * cellSize)
    }
    
    ctx.stroke()
    
    // Draw tiled pattern
    const tiledX = (canvasWidth - tiledWidth) / 2
    const tiledY = basicY + basicPatternHeight + spacing
    
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.fillText(`Tiled Pattern (${tiledCellsWidth} cells wide):`, tiledX, tiledY - 10)
    
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        drawPatternUnit(
          tiledX + tx * item.width * cellSize,
          tiledY + ty * item.height * cellSize
        )
      }
    }
    
    // Border around tiled pattern
    ctx.strokeStyle = "#999999"
    ctx.lineWidth = 1
    ctx.strokeRect(tiledX, tiledY, tiledWidth, tiledHeight)
    
    // Color legend
    const legendY = tiledY + tiledHeight + 20
    ctx.fillStyle = "#000000"
    ctx.font = "12px Arial"
    ctx.textAlign = "center"
    ctx.fillText("Colors:", canvasWidth / 2, legendY)
    
    const legendItemWidth = 80
    const legendStartX = (canvasWidth - selectedPalette.colors.length * legendItemWidth) / 2
    
    selectedPalette.colors.forEach((color, index) => {
      const x = legendStartX + index * legendItemWidth
      
      ctx.fillStyle = color.hex
      ctx.fillRect(x, legendY + 10, 15, 15)
      ctx.strokeStyle = "#000000"
      ctx.lineWidth = 0.5
      ctx.strokeRect(x, legendY + 10, 15, 15)
      
      ctx.fillStyle = "#000000"
      ctx.font = "11px Arial"
      ctx.textAlign = "left"
      ctx.fillText(`${color.symbol}: ${color.name}`, x + 20, legendY + 20)
    })

    // Download the image
    canvas.toBlob((blob) => {
      if (!blob) return
      
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${item.name}-sheet.png`
      a.click()
      URL.revokeObjectURL(url)
    })
  }

  const startEditingName = (patternId: string, currentName: string) => {
    setEditingPatternId(patternId)
    setEditingName(currentName)
  }

  const saveEditingName = () => {
    if (editingPatternId && onUpdatePatternName) {
      const success = onUpdatePatternName(editingPatternId, editingName)
      if (success) {
        setEditingPatternId(null)
        setEditingName("")
      }
    }
  }

  const cancelEditingName = () => {
    setEditingPatternId(null)
    setEditingName("")
  }

  const generatePatternSheetBlob = async (item: PatternLibraryItem): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(null)
        return
      }

      // Get settings
      const settings = getSettings()

      // Same configuration as generatePatternSheetForItem
      const cellSize = 10
      const gridLineWidth = 0.5
      const padding = 40
      const spacing = 30
      const headerHeight = 60
      const targetCellsWidth = settings.patternSheetCellWidth || 110
      
      const basicPatternWidth = item.width * cellSize
      const basicPatternHeight = item.height * cellSize
      
      const tilesX = Math.ceil(targetCellsWidth / item.width)
      const tilesY = 1
      const tiledCellsWidth = tilesX * item.width
      const tiledWidth = tiledCellsWidth * cellSize
      const tiledHeight = item.height * cellSize
      
      const canvasWidth = Math.max(basicPatternWidth, tiledWidth) + padding * 2
      const canvasHeight = headerHeight + basicPatternHeight + spacing + tiledHeight + padding * 2
      
      canvas.width = canvasWidth
      canvas.height = canvasHeight
      
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, canvasWidth, canvasHeight)
      
      ctx.fillStyle = "#000000"
      ctx.font = "bold 20px Arial"
      ctx.textAlign = "center"
      ctx.fillText(item.name, canvasWidth / 2, 30)
      
      ctx.font = "14px Arial"
      ctx.fillStyle = "#666666"
      ctx.fillText(`${item.width} × ${item.height}`, canvasWidth / 2, 50)
      
      const drawPatternUnit = (startX: number, startY: number, scale: number = cellSize) => {
        item.pattern.forEach((row, rowIndex) => {
          row.forEach((symbol, colIndex) => {
            const color = selectedPalette.colors.find(c => c.symbol === symbol)
            const x = startX + colIndex * scale
            const y = startY + rowIndex * scale
            
            ctx.fillStyle = color?.hex || "#FFFFFF"
            ctx.fillRect(x, y, scale, scale)
          })
        })
      }
      
      const basicX = (canvasWidth - basicPatternWidth) / 2
      const basicY = headerHeight + padding
      
      ctx.fillStyle = "#000000"
      ctx.font = "12px Arial"
      ctx.textAlign = "left"
      ctx.fillText("Basic Pattern:", basicX, basicY - 10)
      
      drawPatternUnit(basicX, basicY)
      
      ctx.strokeStyle = "#cccccc"
      ctx.lineWidth = gridLineWidth
      ctx.beginPath()
      
      for (let i = 0; i <= item.width; i++) {
        ctx.moveTo(basicX + i * cellSize, basicY)
        ctx.lineTo(basicX + i * cellSize, basicY + basicPatternHeight)
      }
      
      for (let i = 0; i <= item.height; i++) {
        ctx.moveTo(basicX, basicY + i * cellSize)
        ctx.lineTo(basicX + basicPatternWidth, basicY + i * cellSize)
      }
      
      ctx.stroke()
      
      const tiledX = (canvasWidth - tiledWidth) / 2
      const tiledY = basicY + basicPatternHeight + spacing
      
      ctx.fillStyle = "#000000"
      ctx.font = "12px Arial"
      ctx.fillText(`Tiled Pattern (${tiledCellsWidth} cells wide):`, tiledX, tiledY - 10)
      
      for (let ty = 0; ty < tilesY; ty++) {
        for (let tx = 0; tx < tilesX; tx++) {
          drawPatternUnit(
            tiledX + tx * item.width * cellSize,
            tiledY + ty * item.height * cellSize
          )
        }
      }
      
      ctx.strokeStyle = "#999999"
      ctx.lineWidth = 1
      ctx.strokeRect(tiledX, tiledY, tiledWidth, tiledHeight)
      
      const legendY = tiledY + tiledHeight + 20
      ctx.fillStyle = "#000000"
      ctx.font = "12px Arial"
      ctx.textAlign = "center"
      ctx.fillText("Colors:", canvasWidth / 2, legendY)
      
      const legendItemWidth = 80
      const legendStartX = (canvasWidth - selectedPalette.colors.length * legendItemWidth) / 2
      
      selectedPalette.colors.forEach((color, index) => {
        const x = legendStartX + index * legendItemWidth
        
        ctx.fillStyle = color.hex
        ctx.fillRect(x, legendY + 10, 15, 15)
        ctx.strokeStyle = "#000000"
        ctx.lineWidth = 0.5
        ctx.strokeRect(x, legendY + 10, 15, 15)
        
        ctx.fillStyle = "#000000"
        ctx.font = "11px Arial"
        ctx.textAlign = "left"
        ctx.fillText(`${color.symbol}: ${color.name}`, x + 20, legendY + 20)
      })

      canvas.toBlob((blob) => {
        resolve(blob)
      })
    })
  }

  const getAISuggestedName = async (item: PatternLibraryItem) => {
    try {
      setAiNamingInProgress(item.id)
      
      // Get settings
      const settings = getSettings()
      
      if (!settings.enableAiNaming) {
        alert('AI naming is disabled in settings')
        return
      }

      // Generate pattern sheet blob
      const blob = await generatePatternSheetBlob(item)
      if (!blob) {
        throw new Error('Failed to generate pattern image')
      }

      // Create form data
      const formData = new FormData()
      formData.append('image', blob, 'pattern.png')
      formData.append('currentName', item.name)
      formData.append('dimensions', `${item.width}x${item.height}`)
      
      // Add custom prompt if available
      if (settings.aiPromptTemplate) {
        const customPrompt = settings.aiPromptTemplate
          .replace('{currentName}', item.name)
          .replace('{dimensions}', `${item.width}x${item.height}`)
        formData.append('customPrompt', customPrompt)
      }

      // Add API key if available
      if (settings.openaiApiKey) {
        formData.append('apiKey', settings.openaiApiKey)
      }

      // Call AI API
      const response = await fetch('/api/ai-pattern-name', {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error('Failed to get AI suggestions')
      }

      const data = await response.json()
      
      // Get the primary name and alternatives
      const primaryName = data.primary
      const alternatives = data.alternatives || []
      
      if (settings.autoApplyAiNames) {
        // Auto-apply mode
        if (primaryName && onUpdatePatternName) {
          const success = onUpdatePatternName(item.id, primaryName)
          
          if (success && onUpdatePatternMetadata) {
            onUpdatePatternMetadata(item.id, {
              alternativeNames: alternatives,
              aiGenerated: true
            })
          }
        }
      } else {
        // Show selection dialog
        setAiSuggestions({ primary: primaryName, alternatives })
        setCurrentPatternForNaming(item)
      }

    } catch (error) {
      console.error('AI naming error:', error)
      alert('Failed to get AI suggestions. Please try again.')
    } finally {
      setAiNamingInProgress(null)
    }
  }

  const handleNameSelection = (selectedName: string) => {
    if (currentPatternForNaming && onUpdatePatternName) {
      const success = onUpdatePatternName(currentPatternForNaming.id, selectedName)
      
      if (success && onUpdatePatternMetadata && aiSuggestions) {
        // Store all suggestions as alternatives
        const allSuggestions = [aiSuggestions.primary, ...aiSuggestions.alternatives]
        const alternatives = allSuggestions.filter(name => name !== selectedName)
        
        onUpdatePatternMetadata(currentPatternForNaming.id, {
          alternativeNames: alternatives,
          aiGenerated: true
        })
      }
    }
    
    // Reset states
    setAiSuggestions(null)
    setCurrentPatternForNaming(null)
  }

  const handleCloseNameDialog = () => {
    setAiSuggestions(null)
    setCurrentPatternForNaming(null)
  }

  const handleSaveMetadata = (metadata: {
    name: string
    tags: string[]
    alternativeNames: string[]
  }) => {
    if (!editingMetadata || !onUpdatePatternName || !onUpdatePatternMetadata) return

    // Update name if changed
    if (metadata.name !== editingMetadata.name) {
      onUpdatePatternName(editingMetadata.id, metadata.name)
    }

    // Update other metadata
    onUpdatePatternMetadata(editingMetadata.id, {
      tags: metadata.tags,
      alternativeNames: metadata.alternativeNames
    })

    setEditingMetadata(null)
  }

  const handleAiNamingResult = async (pattern: PatternLibraryItem): Promise<{primary: string, alternatives: string[]} | null> => {
    // Use the existing AI naming function but return the result instead of applying it
    try {
      const settings = getSettings()
      
      if (!settings.enableAiNaming) {
        throw new Error('AI naming is disabled in settings')
      }

      const blob = await generatePatternSheetBlob(pattern)
      if (!blob) {
        throw new Error('Failed to generate pattern image')
      }

      // Generate pattern data string and color legend
      const patternData = pattern.pattern.map(row => row.join(' ')).join('\n')
      const colorLegend = selectedPalette.colors.map(color => 
        `${color.symbol} = ${color.name} (${color.hex})`
      ).join(', ')

      const formData = new FormData()
      formData.append('image', blob, 'pattern.png')
      formData.append('currentName', pattern.name)
      formData.append('dimensions', `${pattern.width}x${pattern.height}`)
      formData.append('patternData', patternData)
      formData.append('colorLegend', colorLegend)
      
      if (settings.aiPromptTemplate) {
        const customPrompt = settings.aiPromptTemplate
          .replace('{currentName}', pattern.name)
          .replace('{dimensions}', `${pattern.width}x${pattern.height}`)
        formData.append('customPrompt', customPrompt)
      }

      if (settings.openaiApiKey) {
        formData.append('apiKey', settings.openaiApiKey)
      }

      const response = await fetch('/api/ai-pattern-name', {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error('Failed to get AI suggestions')
      }

      const data = await response.json()
      return {
        primary: data.primary,
        alternatives: data.alternatives || []
      }
    } catch (error) {
      console.error('AI naming error:', error)
      throw error
    }
  }

  const handleApplyAiName = (name: string, alternatives: string[]) => {
    if (!aiNamingPattern || !onUpdatePatternName || !onUpdatePatternMetadata) return

    // Update name
    const success = onUpdatePatternName(aiNamingPattern.id, name)
    
    if (success) {
      // Update metadata with alternatives
      onUpdatePatternMetadata(aiNamingPattern.id, {
        alternativeNames: alternatives,
        aiGenerated: true
      })
    }

    setAiNamingPattern(null)
  }

  const handleGeneratePreview = async (pattern: PatternLibraryItem): Promise<{
    prompt: string
    imageUrl: string
    patternData: string
    colorLegend: string
  } | null> => {
    try {
      const settings = getSettings()
      
      // Generate pattern sheet blob for image
      const blob = await generatePatternSheetBlob(pattern)
      if (!blob) {
        throw new Error('Failed to generate pattern image')
      }

      // Create image URL for preview
      const imageUrl = URL.createObjectURL(blob)

      // Generate pattern data string and color legend
      const patternData = pattern.pattern.map(row => row.join(' ')).join('\n')
      const colorLegend = selectedPalette.colors.map(color => 
        `${color.symbol} = ${color.name} (${color.hex})`
      ).join(', ')

      // Get the prompt (custom or default)
      const defaultPrompt = `You are an expert in Ukrainian folk art and traditional embroidery (vyshyvanka). Analyze this embroidery pattern image and the provided pattern data to suggest meaningful Ukrainian names.

IMPORTANT: Respond ONLY with valid JSON, no additional text.

ATTACHED IMAGE: Pattern sheet showing the embroidery design with basic pattern, tiled repetition, and color legend.

PATTERN DATA (symbols represent colors):
${patternData}

COLOR LEGEND:
${colorLegend}

Context:
- Traditional Ukrainian embroidery pattern from historical sources
- Pattern dimensions: ${pattern.width}x${pattern.height}
- Analyze both the visual image and the symbolic pattern data above

Consider:
- Traditional pattern names (Берегиня, Дерево життя, Ружа, Зірка, Хрест, Калина, Соняшник, Віночок, Барвінок, Мальва)
- Regional styles (Hutsul, Podillya, Poltava, Bukovyna, Volyn, Polissya, Chernihiv, Kyiv)
- Visual motifs you can see in the image and pattern data (geometric, floral, crosses, diamonds, stars, birds, trees, waves)
- Symbolic meanings in Ukrainian culture (protection, fertility, prosperity, family, nature)
- DO NOT use generic terms like "Візерунок" or "Узор" as primary suggestions

Provide specific, culturally meaningful names based on the visual elements you see in the image and pattern structure.

Respond with EXACTLY this JSON format:
{
  "primary": "Подільська зірка",
  "alternatives": [
    "Гуцульська ружа",
    "Карпатський хрест",
    "Берегиня-охоронниця",
    "Дерево роду"
  ]
}`

      let prompt = defaultPrompt
      if (settings.aiPromptTemplate) {
        prompt = settings.aiPromptTemplate
          .replace('{currentName}', pattern.name)
          .replace('{dimensions}', `${pattern.width}x${pattern.height}`)
          .replace('{patternData}', patternData)
          .replace('{colorLegend}', colorLegend)
      }

      return {
        prompt,
        imageUrl,
        patternData,
        colorLegend
      }
    } catch (error) {
      console.error('Preview generation error:', error)
      return null
    }
  }

  // Ukrainian Notation Functions
  const generateUkrainianNotation = async (pattern: PatternLibraryItem) => {
    if (generatingNotation === pattern.id) return
    
    console.log('Starting Ukrainian notation generation for pattern:', pattern.id, pattern.name)
    setGeneratingNotation(pattern.id)
    
    try {
      const settings = getSettings()
      console.log('Settings loaded:', settings)
      
      const notatedPattern = await patternNotationService.addNotation(pattern, {
        autoClassify: true,
        region: 'Poltava' // Default region, could be made configurable
      })
      
      console.log('Notation generated:', notatedPattern.ukrainianNotation ? 'Success' : 'Failed')
      
      // Update the pattern in the library through the parent component
      if (onUpdatePatternMetadata && notatedPattern.ukrainianNotation) {
        const success = onUpdatePatternMetadata(pattern.id, {
          ukrainianNotation: notatedPattern.ukrainianNotation
        })
        console.log('Pattern metadata updated:', success)
        
        // Track that notation was generated for this pattern
        setNotationGenerated(prev => new Set([...prev, pattern.id]))
      } else {
        console.warn('Failed to update pattern metadata:', {
          hasUpdateFunction: !!onUpdatePatternMetadata,
          hasNotation: !!notatedPattern.ukrainianNotation
        })
      }
    } catch (error) {
      console.error('Failed to generate Ukrainian notation:', error)
    } finally {
      setGeneratingNotation(null)
    }
  }

  const regenerateNotation = async (pattern: PatternLibraryItem) => {
    // Remove from generated set to allow regeneration
    setNotationGenerated(prev => {
      const newSet = new Set(prev)
      newSet.delete(pattern.id)
      return newSet
    })
    
    await generateUkrainianNotation(pattern)
  }

  const bulkGenerateNotation = async () => {
    const patternsWithoutNotation = patternLibrary.filter(p => !p.ukrainianNotation)
    
    for (const pattern of patternsWithoutNotation) {
      await generateUkrainianNotation(pattern)
      // Small delay to prevent overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }

  // Auto-assign tags based on pattern characteristics
  const autoAssignTags = (pattern: PatternLibraryItem): string[] => {
    const tags: string[] = []
    const colors = getPatternColors(pattern.pattern)
    const size = pattern.width * pattern.height
    
    // Size-based tags
    if (size <= 25) tags.push('small')
    else if (size <= 100) tags.push('medium')
    else tags.push('large')
    
    // Color-based tags
    if (colors.length === 1) tags.push('monochrome')
    else if (colors.length === 2) tags.push('two-color')
    else if (colors.length >= 3) tags.push('multicolor')
    
    // Complexity tags
    const complexity = colors.length + (size / 10)
    if (complexity <= 5) tags.push('simple')
    else if (complexity <= 15) tags.push('moderate')
    else tags.push('complex')
    
    // Dimension-based tags
    if (pattern.width === pattern.height) tags.push('square')
    else if (pattern.width > pattern.height * 1.5) tags.push('wide')
    else if (pattern.height > pattern.width * 1.5) tags.push('tall')
    else tags.push('rectangular')
    
    // Ukrainian notation-based tags
    if (pattern.ukrainianNotation) {
      const notation = pattern.ukrainianNotation
      tags.push(`symmetry-${notation.crystallographic.symmetryGroup}`)
      tags.push(`motif-${notation.semantic.primaryMotif.toLowerCase()}`)
      tags.push(`region-${notation.cultural.region.toLowerCase()}`)
      
      // Add meaning-based tags
      notation.semantic.meanings.forEach(meaning => {
        tags.push(`meaning-${meaning.toLowerCase().replace('_', '-')}`)
      })
    }
    
    return tags
  }

  // Bulk edit handlers
  const handleSelectPattern = (patternId: string, selected: boolean) => {
    const newSelected = new Set(selectedPatterns)
    if (selected) {
      newSelected.add(patternId)
    } else {
      newSelected.delete(patternId)
    }
    setSelectedPatterns(newSelected)
  }

  const handleSelectAll = (patterns: PatternLibraryItem[]) => {
    const allIds = new Set(patterns.map(p => p.id))
    setSelectedPatterns(allIds)
  }

  const handleDeselectAll = () => {
    setSelectedPatterns(new Set())
  }

  const handleBulkGenerate = async (type: 'notation' | 'names' | 'tags') => {
    setBulkProcessing(true)
    const selectedPatternItems = patternLibrary.filter(p => selectedPatterns.has(p.id))
    
    try {
      for (const pattern of selectedPatternItems) {
        switch (type) {
          case 'notation':
            await generateUkrainianNotation(pattern)
            break
          case 'names':
            // Generate AI name for pattern
            const aiResult = await handleAiNamingResult(pattern)
            if (aiResult) {
              // Apply the primary suggested name
              await onUpdatePatternName(pattern.id, aiResult.primary)
              // Store alternative names in metadata
              await onUpdatePatternMetadata(pattern.id, { 
                alternativeNames: aiResult.alternatives,
                aiGenerated: true 
              })
            }
            break
          case 'tags':
            const autoTags = autoAssignTags(pattern)
            const existingTags = pattern.tags || []
            const newTags = [...new Set([...existingTags, ...autoTags])]
            await onUpdatePatternMetadata(pattern.id, { tags: newTags })
            break
        }
        // Small delay to prevent overwhelming
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    } finally {
      setBulkProcessing(false)
      setShowBulkEdit(false)
      setSelectedPatterns(new Set())
    }
  }


  const GridView = ({ patterns }: { patterns: PatternLibraryItem[] }) => (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {patterns.map((item) => {
        const patternColors = getPatternColors(item.pattern, true) // Include white for display
        const tiledData = createTiledPattern(item.pattern, 50)
        
        return (
        <Card key={item.id} className="bg-muted/10 border-border">
          <CardHeader className="pb-3">
            {/* Pattern Name Section */}
            <div className="flex items-center justify-between mb-2">
              {/* Selection Checkbox */}
              <input
                type="checkbox"
                checked={selectedPatterns.has(item.id)}
                onChange={(e) => handleSelectPattern(item.id, e.target.checked)}
                className="mr-2 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <div className="flex-1 min-w-0 mr-2">
                {editingPatternId === item.id ? (
                  <div className="flex items-center gap-1">
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="h-7 text-sm border-border"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEditingName()
                        if (e.key === 'Escape') cancelEditingName()
                      }}
                      autoFocus
                    />
                    <Button size="sm" variant="ghost" onClick={saveEditingName} className="h-7 w-7 p-0">
                      <Check className="w-3 h-3" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={cancelEditingName} className="h-7 w-7 p-0">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 group">
                    <h3 className="font-medium text-sm truncate" title={item.alternativeNames?.length ? `Alternative names: ${item.alternativeNames.join(', ')}` : item.name}>
                      {item.name}
                    </h3>
                    {item.aiGenerated && (
                      <Sparkles className="w-3 h-3 text-purple-500 flex-shrink-0" title="AI-generated name" />
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => startEditingName(item.id, item.name)}
                      className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                      title="Edit name"
                    >
                      <Edit2 className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </div>
              
              {/* Quick Actions */}
              <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={() => setSelectedPattern(item)} 
                  className="h-6 w-6 p-0 hover:bg-blue-100"
                  title="View details"
                >
                  <Info className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onRemovePattern(item.id)}
                  className="h-6 w-6 p-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                  title="Delete pattern"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
            
            {/* Primary Actions - Compact Layout */}
            <div className="grid grid-cols-2 gap-1 mt-2">
              <Button
                size="sm"
                variant={item.ukrainianNotation ? "secondary" : "outline"}
                onClick={() => generateUkrainianNotation(item)}
                disabled={generatingNotation === item.id}
                className="h-7 text-xs border-blue-200 hover:bg-blue-50 min-w-0"
                title={item.ukrainianNotation ? "Regenerate Ukrainian notation" : "Generate Ukrainian notation"}
              >
                {generatingNotation === item.id ? (
                  <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Settings className="w-3 h-3 mr-1 text-blue-600 flex-shrink-0" />
                )}
                <span className="truncate">{item.ukrainianNotation ? "Notation" : "Add Notation"}</span>
              </Button>
              
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAiNamingPattern(item)}
                disabled={aiNamingInProgress === item.id}
                className="h-7 text-xs border-purple-200 hover:bg-purple-50 min-w-0"
                title="Get AI suggested name"
              >
                {aiNamingInProgress === item.id ? (
                  <div className="w-3 h-3 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3 mr-1 text-purple-600 flex-shrink-0" />
                )}
                <span className="truncate">AI Name</span>
              </Button>
            </div>
            
            {/* Secondary Actions - Icon Only */}
            <div className="flex items-center justify-center gap-1 mt-2 pt-2 border-t border-gray-100">
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => setEditingMetadata(item)} 
                className="h-7 w-7 p-0 hover:bg-gray-100 flex-shrink-0"
                title="Edit metadata & tags"
              >
                <Edit2 className="w-3 h-3 text-gray-600" />
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => generatePatternSheetForItem(item)} 
                className="h-7 w-7 p-0 hover:bg-gray-100 flex-shrink-0"
                title="Generate pattern sheet"
              >
                <Image className="w-3 h-3 text-gray-600" />
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => exportPattern(item)} 
                className="h-7 w-7 p-0 hover:bg-gray-100 flex-shrink-0"
                title="Export CSV"
              >
                <Download className="w-3 h-3 text-gray-600" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Color Pills */}
            {patternColors.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-muted-foreground mr-1">Colors:</span>
                {patternColors.map((color, index) => (
                  <div
                    key={index}
                    className={`w-4 h-4 rounded-full shadow-sm ring-1 ${
                      color === "#FFFFFF" ? "ring-gray-400" : "ring-gray-300"
                    }`}
                    style={{ 
                      backgroundColor: color,
                      ...(color === "#FFFFFF" && { 
                        backgroundImage: "linear-gradient(45deg, #ddd 25%, transparent 25%), linear-gradient(-45deg, #ddd 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ddd 75%), linear-gradient(-45deg, transparent 75%, #ddd 75%)",
                        backgroundSize: "6px 6px",
                        backgroundPosition: "0 0, 0 3px, 3px -3px, -3px 0px"
                      })
                    }}
                    title={selectedPalette.colors.find(c => c.hex === color)?.name || color}
                  />
                ))}
              </div>
            )}
            
            {/* Pattern Previews */}
            <div className="space-y-2">
              {/* Basic Pattern */}
              <div>
                <div className="text-xs text-muted-foreground mb-1">Basic Pattern:</div>
                <div className="border border-border rounded p-2 bg-background">
                  <div
                    className="grid gap-0 mx-auto"
                    style={{
                      gridTemplateColumns: `repeat(${item.width}, 6px)`,
                      gridTemplateRows: `repeat(${item.height}, 6px)`,
                      maxWidth: "120px",
                      maxHeight: "120px",
                      justifyContent: "center",
                    }}
                  >
                    {item.pattern.flat().map((symbol, index) => {
                      const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                      return (
                        <div
                          key={index}
                          className="border-0"
                          style={{
                            backgroundColor: color?.hex || "#FFFFFF",
                            width: "6px",
                            height: "6px",
                          }}
                          title={`${color?.name || "Unknown"} (${symbol})`}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>
              
              {/* Tiled Pattern (only show if different from basic) */}
              {(tiledData.width !== item.width || tiledData.height !== item.height) && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">
                    Tiled Preview ({tiledData.width}×{tiledData.height}):
                  </div>
                  <div className="border border-border rounded p-2 bg-background">
                    <div
                      className="grid gap-0 mx-auto"
                      style={{
                        gridTemplateColumns: `repeat(${tiledData.width}, 4px)`,
                        gridTemplateRows: `repeat(${tiledData.height}, 4px)`,
                        maxWidth: "120px",
                        maxHeight: "120px",
                        justifyContent: "center",
                      }}
                    >
                      {tiledData.pattern.flat().map((symbol, index) => {
                        const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                        return (
                          <div
                            key={index}
                            className="border-0"
                            style={{
                              backgroundColor: color?.hex || "#FFFFFF",
                              width: "4px",
                              height: "4px",
                            }}
                            title={`${color?.name || "Unknown"} (${symbol})`}
                          />
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Size:</span>
                <span>
                  {item.width}×{item.height}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Created:</span>
                <span>{item.createdAt.toLocaleDateString()}</span>
              </div>
              {patternSourceInfo[item.id] && (
                <>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Source:</span>
                    <div className="flex items-center gap-1">
                      <FileImage className="w-3 h-3" />
                      <span className="truncate max-w-20" title={patternSourceInfo[item.id].pageName}>
                        {patternSourceInfo[item.id].pageName}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Group:</span>
                    <Badge variant="outline" className="text-xs h-4">
                      #{patternSourceInfo[item.id].groupId}
                    </Badge>
                  </div>
                </>
              )}
              {/* Check for duplicate patterns */}
              {(() => {
                const duplicates = patternLibrary.filter(p => 
                  p.id !== item.id && 
                  p.width === item.width && 
                  p.height === item.height &&
                  JSON.stringify(p.pattern) === JSON.stringify(item.pattern)
                )
                return duplicates.length > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-orange-500">Duplicate:</span>
                    <div className="flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-orange-500" />
                      <span className="text-orange-500">{duplicates.length} similar</span>
                    </div>
                  </div>
                ) : null
              })()}
              {item.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {item.tags.slice(0, 3).map((tag, index) => (
                    <Badge key={index} variant="secondary" className="text-xs px-1 py-0">
                      {tag}
                    </Badge>
                  ))}
                  {item.tags.length > 3 && (
                    <Badge variant="secondary" className="text-xs px-1 py-0">
                      +{item.tags.length - 3}
                    </Badge>
                  )}
                </div>
              )}
              {/* Ukrainian Notation Status */}
              {item.ukrainianNotation && (
                <div className="flex items-center gap-1 mt-2">
                  <Settings className="w-3 h-3 text-blue-500" />
                  <Badge variant="outline" className="text-xs border-blue-200 text-blue-700">
                    {item.ukrainianNotation.crystallographic.symmetryGroup}
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    {item.ukrainianNotation.semantic.primaryMotif}
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        )
      })}
    </div>
  )

  const TableView = ({ patterns }: { patterns: PatternLibraryItem[] }) => (
    <div className="border border-border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">
              <input
                type="checkbox"
                checked={selectedPatterns.size > 0 && patterns.every(p => selectedPatterns.has(p.id))}
                onChange={(e) => e.target.checked ? handleSelectAll(patterns) : handleDeselectAll()}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
            </TableHead>
            <TableHead>Previews</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Colors</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Source</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Tags</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {patterns.map((item) => {
            const patternColors = getPatternColors(item.pattern, true) // Include white for display
            const tiledData = createTiledPattern(item.pattern, 50)
            
            return (
            <TableRow key={item.id}>
              <TableCell>
                <input
                  type="checkbox"
                  checked={selectedPatterns.has(item.id)}
                  onChange={(e) => handleSelectPattern(item.id, e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
              </TableCell>
              <TableCell>
                <div className="flex gap-2 items-center">
                  {/* Basic Pattern Preview */}
                  <div className="border border-border rounded p-1 bg-background">
                    <div
                      className="grid gap-0"
                      style={{
                        gridTemplateColumns: `repeat(${item.width}, 3px)`,
                        gridTemplateRows: `repeat(${item.height}, 3px)`,
                        width: "fit-content",
                        height: "fit-content",
                        maxWidth: "48px",
                        maxHeight: "48px",
                      }}
                    >
                      {item.pattern.flat().map((symbol, index) => {
                        const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                        return (
                          <div
                            key={index}
                            style={{
                              backgroundColor: color?.hex || "#FFFFFF",
                              width: "3px",
                              height: "3px",
                            }}
                            title={`${color?.name || "Unknown"} (${symbol})`}
                          />
                        )
                      })}
                    </div>
                  </div>
                  
                  {/* Tiled Pattern Preview (if different) */}
                  {(tiledData.width !== item.width || tiledData.height !== item.height) && (
                    <div className="border border-border rounded p-1 bg-background">
                      <div
                        className="grid gap-0"
                        style={{
                          gridTemplateColumns: `repeat(${tiledData.width}, 2px)`,
                          gridTemplateRows: `repeat(${tiledData.height}, 2px)`,
                          width: "fit-content",
                          height: "fit-content",
                          maxWidth: "48px",
                          maxHeight: "48px",
                        }}
                      >
                        {tiledData.pattern.flat().map((symbol, index) => {
                          const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                          return (
                            <div
                              key={index}
                              style={{
                                backgroundColor: color?.hex || "#FFFFFF",
                                width: "2px",
                                height: "2px",
                              }}
                              title={`${color?.name || "Unknown"} (${symbol})`}
                            />
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell className="font-medium">
                <div className="group">
                  {editingPatternId === item.id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="h-7 text-sm border-border"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEditingName()
                          if (e.key === 'Escape') cancelEditingName()
                        }}
                        autoFocus
                      />
                      <Button size="sm" variant="ghost" onClick={saveEditingName} className="h-6 w-6 p-0">
                        <Check className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={cancelEditingName} className="h-6 w-6 p-0">
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <span title={item.alternativeNames?.length ? `Alternative names: ${item.alternativeNames.join(', ')}` : item.name}>
                        {item.name}
                      </span>
                      {item.aiGenerated && (
                        <Sparkles className="w-3 h-3 text-purple-500" title="AI-generated name" />
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => startEditingName(item.id, item.name)}
                        className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Edit2 className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setAiNamingPattern(item)}
                        disabled={aiNamingInProgress === item.id}
                        className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Get AI suggested name"
                      >
                        {aiNamingInProgress === item.id ? (
                          <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {/* Color Pills */}
                <div className="flex items-center gap-1 flex-wrap">
                  {patternColors.map((color, index) => (
                    <div
                      key={index}
                      className={`w-3 h-3 rounded-full shadow-sm ring-1 ${
                        color === "#FFFFFF" ? "ring-gray-400" : "ring-gray-300"
                      }`}
                      style={{ 
                        backgroundColor: color,
                        ...(color === "#FFFFFF" && { 
                          backgroundImage: "linear-gradient(45deg, #ddd 25%, transparent 25%), linear-gradient(-45deg, #ddd 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ddd 75%), linear-gradient(-45deg, transparent 75%, #ddd 75%)",
                          backgroundSize: "4px 4px",
                          backgroundPosition: "0 0, 0 2px, 2px -2px, -2px 0px"
                        })
                      }}
                      title={selectedPalette.colors.find(c => c.hex === color)?.name || color}
                    />
                  ))}
                </div>
              </TableCell>
              <TableCell>
                {item.width}×{item.height}
              </TableCell>
              <TableCell>
                {patternSourceInfo[item.id] ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1 text-xs">
                      <FileImage className="w-3 h-3" />
                      <span className="truncate max-w-32" title={patternSourceInfo[item.id].pageName}>
                        {patternSourceInfo[item.id].pageName}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs h-4">
                      Group #{patternSourceInfo[item.id].groupId}
                    </Badge>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-xs">Unknown</span>
                )}
              </TableCell>
              <TableCell>{item.createdAt.toLocaleDateString()}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {item.tags.slice(0, 2).map((tag, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                  {item.tags.length > 2 && (
                    <Badge variant="secondary" className="text-xs">
                      +{item.tags.length - 2}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setSelectedPattern(item)} 
                    className="h-7 w-7 p-0"
                    title="View details"
                  >
                    <Info className="w-3 h-3" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setEditingMetadata(item)} 
                    className="h-7 w-7 p-0"
                    title="Edit metadata"
                  >
                    <Settings className="w-3 h-3" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => generatePatternSheetForItem(item)} 
                    className="h-7 w-7 p-0"
                    title="Generate pattern sheet"
                  >
                    <Image className="w-3 h-3" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => exportPattern(item)} className="h-7 w-7 p-0">
                    <Download className="w-3 h-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRemovePattern(item.id)}
                    className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Library className="w-5 h-5" />
            Pattern Library ({totalPatterns})
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search patterns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 w-48"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const hasFilters = searchTerm || groupBy !== 'none' || sortField !== 'created' || sortDirection !== 'desc'
                if (hasFilters && filteredAndSortedPatterns.length < patternLibrary.length) {
                  const exportFiltered = confirm(
                    `Export filtered patterns (${filteredAndSortedPatterns.length})?\n\n` +
                    `OK = Export filtered patterns only\n` +
                    `Cancel = Export all patterns (${patternLibrary.length})`
                  )
                  exportLibraryToJSON(exportFiltered)
                } else {
                  exportLibraryToJSON(false)
                }
              }}
              title="Export library to JSON"
            >
              <FileJson className="w-4 h-4 mr-1" />
              Export
            </Button>
            <div className="flex border border-border rounded">
              <Button
                size="sm"
                variant={viewMode === "cards" ? "default" : "ghost"}
                onClick={() => setViewMode("cards")}
                className="rounded-r-none"
              >
                <Grid className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant={viewMode === "table" ? "default" : "ghost"}
                onClick={() => setViewMode("table")}
                className="rounded-l-none"
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardTitle>
        
        {/* Controls Row */}
        <div className="flex flex-wrap items-center gap-4 mt-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <Select value={sortField} onValueChange={(value: SortField) => setSortField(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="created">Created Date</SelectItem>
                <SelectItem value="size">Total Size</SelectItem>
                <SelectItem value="height">Height</SelectItem>
                <SelectItem value="width">Width</SelectItem>
                <SelectItem value="colors">Color Count</SelectItem>
                <SelectItem value="complexity">Complexity</SelectItem>
                <SelectItem value="page">Source Page</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
              className="px-2"
            >
              {sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
            </Button>
          </div>
          
          <Separator orientation="vertical" className="h-6" />
          
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Group by:</span>
            <Select value={groupBy} onValueChange={(value: GroupBy) => setGroupBy(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="size">Size Category</SelectItem>
                <SelectItem value="colors">Color Count</SelectItem>
                <SelectItem value="complexity">Complexity</SelectItem>
                <SelectItem value="height">Height</SelectItem>
                <SelectItem value="width">Width</SelectItem>
                <SelectItem value="page">Source Page</SelectItem>
                <SelectItem value="symmetry">Symmetry Group</SelectItem>
                <SelectItem value="motif">Primary Motif</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex-1" />
          
          <div className="text-sm text-muted-foreground">
            {filteredAndSortedPatterns.length} of {totalPatterns} patterns
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
          >
            <Settings className="w-3 h-3 mr-1" />
            Ukrainian Filters
          </Button>
        </div>
        
        {/* Bulk Edit Controls */}
        {selectedPatterns.size > 0 && (
          <div className="mt-4 p-4 border border-orange-200 rounded-lg bg-orange-50/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-orange-800">
                    {selectedPatterns.size} pattern{selectedPatterns.size !== 1 ? 's' : ''} selected
                  </span>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={handleDeselectAll}
                    className="text-orange-600 hover:text-orange-700"
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setBulkEditType('notation'); setShowBulkEdit(true) }}
                  disabled={bulkProcessing}
                  className="border-orange-300 text-orange-700 hover:bg-orange-100"
                >
                  <Settings className="w-3 h-3 mr-1" />
                  Generate Notation
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setBulkEditType('names'); setShowBulkEdit(true) }}
                  disabled={bulkProcessing}
                  className="border-orange-300 text-orange-700 hover:bg-orange-100"
                >
                  <Sparkles className="w-3 h-3 mr-1" />
                  Generate Names
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setBulkEditType('tags'); setShowBulkEdit(true) }}
                  disabled={bulkProcessing}
                  className="border-orange-300 text-orange-700 hover:bg-orange-100"
                >
                  <Tag className="w-3 h-3 mr-1" />
                  Auto-Tag
                </Button>
              </div>
            </div>
          </div>
        )}
        
        {/* Advanced Ukrainian Notation Filters */}
        {showAdvancedFilters && (
          <div className="mt-4 p-4 border border-blue-200 rounded-lg bg-blue-50/50">
            <div className="flex items-center gap-2 mb-3">
              <Settings className="w-4 h-4 text-blue-600" />
              <h4 className="font-medium text-blue-800">Ukrainian Embroidery Notation Filters</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-blue-700 block mb-1">
                  Symmetry Group
                </label>
                <Select value={symmetryGroupFilter} onValueChange={setSymmetryGroupFilter}>
                  <SelectTrigger className="w-full border-blue-200 focus:border-blue-400">
                    <SelectValue placeholder="All symmetry groups" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All symmetry groups</SelectItem>
                    <SelectItem value="p1">p1 - No symmetry</SelectItem>
                    <SelectItem value="p2">p2 - 180° rotation</SelectItem>
                    <SelectItem value="pm">pm - Mirror reflection</SelectItem>
                    <SelectItem value="p2mm">p2mm - 180° + mirrors</SelectItem>
                    <SelectItem value="p4">p4 - 90° rotation</SelectItem>
                    <SelectItem value="p4mm">p4mm - 90° + mirrors</SelectItem>
                    <SelectItem value="p6">p6 - 60° rotation</SelectItem>
                    <SelectItem value="p6mm">p6mm - 60° + mirrors</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <label className="text-sm font-medium text-blue-700 block mb-1">
                  Region
                </label>
                <Select value={regionFilter} onValueChange={setRegionFilter}>
                  <SelectTrigger className="w-full border-blue-200 focus:border-blue-400">
                    <SelectValue placeholder="All regions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All regions</SelectItem>
                    <SelectItem value="Poltava">Poltava</SelectItem>
                    <SelectItem value="Hutsul">Hutsul</SelectItem>
                    <SelectItem value="Kyiv">Kyiv</SelectItem>
                    <SelectItem value="Chernihiv">Chernihiv</SelectItem>
                    <SelectItem value="Volyn">Volyn</SelectItem>
                    <SelectItem value="Podillia">Podillia</SelectItem>
                    <SelectItem value="Bukovyna">Bukovyna</SelectItem>
                    <SelectItem value="Zakarpattia">Zakarpattia</SelectItem>
                    <SelectItem value="Slobozhanshchyna">Slobozhanshchyna</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <label className="text-sm font-medium text-blue-700 block mb-1">
                  Primary Motif
                </label>
                <Select value={motifFilter} onValueChange={setMotifFilter}>
                  <SelectTrigger className="w-full border-blue-200 focus:border-blue-400">
                    <SelectValue placeholder="All motifs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All motifs</SelectItem>
                    <SelectItem value="Tree_of_Life">Tree of Life</SelectItem>
                    <SelectItem value="Cross">Cross</SelectItem>
                    <SelectItem value="Diamond">Diamond</SelectItem>
                    <SelectItem value="Kalyna">Kalyna</SelectItem>
                    <SelectItem value="Star">Star</SelectItem>
                    <SelectItem value="Geometric">Geometric</SelectItem>
                    <SelectItem value="Bird">Bird</SelectItem>
                    <SelectItem value="Roses">Roses</SelectItem>
                    <SelectItem value="Oak_leaves">Oak Leaves</SelectItem>
                    <SelectItem value="Wheat_ears">Wheat Ears</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* Additional Pattern Filters */}
            <div className="mt-4 pt-4 border-t border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <Tag className="w-4 h-4 text-green-600" />
                <h5 className="font-medium text-green-800">Pattern Properties</h5>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium text-green-700 block mb-1">
                    Color Count
                  </label>
                  <Select value={colorCountFilter} onValueChange={setColorCountFilter}>
                    <SelectTrigger className="w-full border-green-200 focus:border-green-400">
                      <SelectValue placeholder="All color counts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All color counts</SelectItem>
                      <SelectItem value="1">1 color</SelectItem>
                      <SelectItem value="2">2 colors</SelectItem>
                      <SelectItem value="3">3 colors</SelectItem>
                      <SelectItem value="4">4+ colors</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-green-700 block mb-1">
                    Pattern Size
                  </label>
                  <Select value={sizeFilter} onValueChange={setSizeFilter}>
                    <SelectTrigger className="w-full border-green-200 focus:border-green-400">
                      <SelectValue placeholder="All sizes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All sizes</SelectItem>
                      <SelectItem value="small">Small (≤25 cells)</SelectItem>
                      <SelectItem value="medium">Medium (26-100 cells)</SelectItem>
                      <SelectItem value="large">Large (&gt;100 cells)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-green-700 block mb-1">
                    Shape
                  </label>
                  <Select value={shapeFilter} onValueChange={setShapeFilter}>
                    <SelectTrigger className="w-full border-green-200 focus:border-green-400">
                      <SelectValue placeholder="All shapes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All shapes</SelectItem>
                      <SelectItem value="square">Square-ish</SelectItem>
                      <SelectItem value="horizontal">Horizontal</SelectItem>
                      <SelectItem value="vertical">Vertical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between mt-4">
              <div className="text-xs text-blue-600">
                {patternLibrary.filter(p => p.ukrainianNotation).length} patterns have Ukrainian notation
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSymmetryGroupFilter("all")
                  setRegionFilter("all")
                  setMotifFilter("all")
                  setColorCountFilter("all")
                  setSizeFilter("all")
                  setShapeFilter("all")
                }}
                className="border-blue-200 hover:border-blue-400 text-blue-700 hover:text-blue-800"
              >
                Clear All Filters
              </Button>
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {filteredAndSortedPatterns.length > 0 ? (
          <div className="space-y-6">
            {groupedPatterns.map((group, index) => (
              <div key={group.key} className={index > 0 ? "pt-6 border-t border-border" : ""}>
                {group.title && (
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    {group.title}
                    <Badge variant="secondary" className="text-xs">
                      {group.patterns.length}
                    </Badge>
                  </h3>
                )}
                {viewMode === "cards" ? (
                  <GridView patterns={group.patterns} />
                ) : (
                  <TableView patterns={group.patterns} />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              {searchTerm
                ? `No patterns found matching "${searchTerm}"`
                : "No patterns in library yet. Detect and save patterns to build your library."}
            </p>
          </div>
        )}
      </CardContent>
      
      {/* Pattern Detail Modal */}
      <PatternDetailModal
        pattern={selectedPattern}
        isOpen={!!selectedPattern}
        onClose={() => setSelectedPattern(null)}
        palette={selectedPalette}
        onExportPattern={exportPattern}
        onGeneratePatternSheet={generatePatternSheetForItem}
        onEditMetadata={(pattern) => {
          setEditingMetadata(pattern)
          setSelectedPattern(null)
        }}
        onRegenerateNotation={regenerateNotation}
      />

      {/* AI Name Selection Dialog */}
      <AiNameSelectionDialog
        isOpen={!!aiSuggestions}
        onClose={handleCloseNameDialog}
        suggestions={aiSuggestions}
        currentName={currentPatternForNaming?.name || ''}
        onSelectName={handleNameSelection}
      />

      {/* Enhanced AI Naming Modal */}
      <AiNamingModal
        isOpen={!!aiNamingPattern}
        onClose={() => setAiNamingPattern(null)}
        pattern={aiNamingPattern ? {
          id: aiNamingPattern.id,
          name: aiNamingPattern.name,
          width: aiNamingPattern.width,
          height: aiNamingPattern.height,
          pattern: aiNamingPattern.pattern
        } : null}
        onApplyName={handleApplyAiName}
        onGenerateNames={handleAiNamingResult}
        onGeneratePreview={handleGeneratePreview}
      />

      {/* Bulk Edit Modal */}
      <Dialog open={showBulkEdit} onOpenChange={setShowBulkEdit}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Bulk {bulkEditType === 'notation' ? 'Generate Notation' : 
                     bulkEditType === 'names' ? 'Generate Names' : 'Auto-Tag'}
            </DialogTitle>
            <DialogDescription>
              {bulkEditType === 'notation' && 
                `Generate Ukrainian embroidery notation for ${selectedPatterns.size} selected patterns. This will analyze pattern symmetry, motifs, and create comprehensive notation data.`
              }
              {bulkEditType === 'names' && 
                `Generate AI-suggested names for ${selectedPatterns.size} selected patterns. This will create descriptive names based on pattern characteristics and cultural context.`
              }
              {bulkEditType === 'tags' && 
                `Automatically assign tags to ${selectedPatterns.size} selected patterns based on size, colors, complexity, and Ukrainian notation (if available).`
              }
            </DialogDescription>
          </DialogHeader>
          
          {bulkEditType === 'tags' && (
            <div className="my-4 p-3 bg-gray-50 rounded border">
              <h4 className="font-medium text-sm mb-2">Auto-assigned tag categories:</h4>
              <div className="text-xs text-gray-600 space-y-1">
                <div><strong>Size:</strong> small, medium, large</div>
                <div><strong>Colors:</strong> monochrome, two-color, multicolor</div>
                <div><strong>Complexity:</strong> simple, moderate, complex</div>
                <div><strong>Shape:</strong> square, wide, tall, rectangular</div>
                <div><strong>Notation:</strong> symmetry-*, motif-*, region-*, meaning-*</div>
              </div>
            </div>
          )}
          
          <DialogFooter className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowBulkEdit(false)}
              disabled={bulkProcessing}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => handleBulkGenerate(bulkEditType)}
              disabled={bulkProcessing}
              className="min-w-24"
            >
              {bulkProcessing ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Processing...
                </div>
              ) : (
                `${bulkEditType === 'notation' ? 'Generate' : 
                   bulkEditType === 'names' ? 'Generate' : 'Apply'} 
                 ${bulkEditType === 'tags' ? 'Tags' : 
                   bulkEditType === 'names' ? 'Names' : 'Notation'}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pattern Metadata Editor */}
      <PatternMetadataEditor
        isOpen={!!editingMetadata}
        onClose={() => setEditingMetadata(null)}
        pattern={editingMetadata}
        onSave={handleSaveMetadata}
        onOpenAiNaming={() => {
          if (editingMetadata) {
            setAiNamingPattern(editingMetadata)
            setEditingMetadata(null)
          }
        }}
      />
    </Card>
  )
}
