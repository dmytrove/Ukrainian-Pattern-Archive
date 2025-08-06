"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Edit, Plus, Check, X, Grid, List, ArrowUp, ArrowDown, FileImage, Hash, Search } from "lucide-react"
import type { DetectedGroup, ColorPalette } from "@/types"
import { getDatabase } from "@/lib/database"
import { WebGLMatrixRenderer } from "./webgl-matrix-renderer"

type SortField = 'id' | 'height' | 'width' | 'confidence'
type SortDirection = 'asc' | 'desc'
type GroupBy = 'none' | 'height' | 'width'
type ViewMode = 'cards' | 'table'

interface PatternEditorEnhancedProps {
  detectedGroups: DetectedGroup[]
  selectedPalette: ColorPalette
  showGridLines: boolean
  onEditPattern: (groupId: number, pattern: string[][]) => void
  onAddToLibrary: (pattern: string[][], name: string, tags?: string[], sourceGroupId?: number) => void
  currentPageId?: string
  matrix?: string[][]
}

interface PatternCardProps {
  group: DetectedGroup
  selectedPalette: ColorPalette
  showGridLines: boolean
  isSelected: boolean
  onSelectionChange: (groupId: number, selected: boolean) => void
  onEditPattern: (groupId: number, pattern: string[][]) => void
  onAddToLibrary: (pattern: string[][], name: string, tags?: string[], sourceGroupId?: number) => void
  pageName?: string
  patternHash?: string
  isInLibrary?: boolean
  patternColors?: string[]
}

// Function to generate pattern hash (same as in database.ts)
function generatePatternHash(pattern: string[][]): string {
  const patternString = pattern.map(row => row.join('')).join('')
  
  let hash = 0
  for (let i = 0; i < patternString.length; i++) {
    const char = patternString.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  
  const hashHex = Math.abs(hash).toString(16).padStart(8, '0')
  const width = pattern[0]?.length || 0
  const height = pattern.length
  
  return `${hashHex}_${width}x${height}`
}

// Function to get unique colors from a pattern
function getPatternColors(pattern: string[][]): string[] {
  const uniqueSymbols = new Set<string>()
  pattern.forEach(row => {
    row.forEach(symbol => {
      uniqueSymbols.add(symbol)
    })
  })
  return Array.from(uniqueSymbols)
}

function PatternCard({ group, selectedPalette, showGridLines, isSelected, onSelectionChange, onEditPattern, onAddToLibrary, pageName, patternHash, isInLibrary, patternColors }: PatternCardProps) {
  return (
    <Card className={`bg-card border-border transition-colors ${isSelected ? 'ring-2 ring-primary' : ''}`}>
      <CardHeader className="pb-3">
        <CardTitle className="flex justify-between items-center text-base">
          <div className="flex items-center gap-2">
            <Checkbox
              checked={isSelected}
              onCheckedChange={(checked) => onSelectionChange(group.id, !!checked)}
            />
            <span>Group {group.id}</span>
          </div>
          <div className="flex gap-1">
            <Badge variant="secondary" className="text-xs">
              {(group.customBounds || group.bounds).maxCol - (group.customBounds || group.bounds).minCol + 1}×
              {(group.customBounds || group.bounds).maxRow - (group.customBounds || group.bounds).minRow + 1}
            </Badge>
            {group.minimalPattern && (
              <Badge variant="outline" className="text-xs">
                {Math.round(group.minimalPattern.confidence * 100)}%
              </Badge>
            )}
            {isInLibrary && (
              <Badge variant="default" className="text-xs bg-green-600 hover:bg-green-700">
                LIB
              </Badge>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Group Pattern Preview */}
        <div>
          <h4 className="text-sm font-medium mb-2">Full Pattern</h4>
          <div className="border border-border rounded p-2 bg-background overflow-auto">
            <PatternGrid
              cells={group.cells}
              bounds={group.customBounds || group.bounds}
              selectedPalette={selectedPalette}
              showGridLines={showGridLines}
              maxSize={200}
            />
          </div>
        </div>

        {/* Generated Pattern from Minimal */}
        {group.minimalPattern && group.minimalPattern.repetitions && (
          <div>
            <h4 className="text-sm font-medium mb-2">Generated Pattern ({group.minimalPattern.repetitions.horizontal}×{group.minimalPattern.repetitions.vertical} repeats)</h4>
            <div className="border border-border rounded p-2 bg-background overflow-auto">
              <GeneratedPatternGrid
                minimalPattern={group.minimalPattern.pattern}
                repetitions={group.minimalPattern.repetitions}
                selectedPalette={selectedPalette}
                showGridLines={showGridLines}
                maxSize={200}
              />
            </div>
          </div>
        )}

        {/* Minimal Pattern */}
        {group.minimalPattern && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-sm font-medium">Minimal Pattern</h4>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onEditPattern(group.id, group.minimalPattern!.pattern)}
                  className="h-7 px-2"
                >
                  <Edit className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAddToLibrary(group.minimalPattern!.pattern, `Pattern ${group.id}`, [], group.id)}
                  className="h-7 px-2"
                  disabled={isInLibrary}
                  title={isInLibrary ? "Pattern already in library" : "Add to library"}
                >
                  <Plus className={`w-3 h-3 ${isInLibrary ? 'text-muted-foreground' : ''}`} />
                </Button>
              </div>
            </div>
            <div className="border border-border rounded p-2 bg-background">
              <MinimalPatternGrid
                pattern={group.minimalPattern.pattern}
                selectedPalette={selectedPalette}
                showGridLines={showGridLines}
                maxSize={120}
              />
              <div className="text-xs text-muted-foreground space-y-1 mt-2">
                <div className="flex justify-between">
                  <span>Size:</span>
                  <span>
                    {group.minimalPattern.width}×{group.minimalPattern.height}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Confidence:</span>
                  <span>{Math.round(group.minimalPattern.confidence * 100)}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Repeats:</span>
                  <span>
                    {group.minimalPattern.repetitions.horizontal}×{group.minimalPattern.repetitions.vertical}
                  </span>
                </div>
                {patternHash && (
                  <div className="flex justify-between">
                    <span>Hash:</span>
                    <span className="font-mono text-xs truncate max-w-20" title={patternHash}>
                      {patternHash.split('_')[0]}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        
        {/* Source Information */}
        {pageName && (
          <div className="pt-2 border-t border-border">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Source Page:</span>
              <div className="flex items-center gap-1">
                <FileImage className="w-3 h-3" />
                <span className="truncate max-w-24" title={pageName}>
                  {pageName}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function PatternGrid({ cells, bounds, selectedPalette, showGridLines, maxSize }: {
  cells: Array<{ row: number; col: number; symbol: string }>
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number }
  selectedPalette: ColorPalette
  showGridLines: boolean
  maxSize: number
}) {
  const width = bounds.maxCol - bounds.minCol + 1
  const height = bounds.maxRow - bounds.minRow + 1
  const cellSize = Math.min(maxSize / Math.max(width, height), 8)
  
  return (
    <div 
      className="grid gap-0 mx-auto"
      style={{
        gridTemplateColumns: `repeat(${width}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${height}, ${cellSize}px)`,
        width: `${width * cellSize}px`,
        height: `${height * cellSize}px`,
      }}
    >
      {Array.from({ length: height }, (_, row) =>
        Array.from({ length: width }, (_, col) => {
          const actualRow = bounds.minRow + row
          const actualCol = bounds.minCol + col
          const cell = cells.find((c) => c.row === actualRow && c.col === actualCol)
          const symbol = cell ? cell.symbol : "W"
          const color = selectedPalette.colors.find((c) => c.symbol === symbol)

          return (
            <div
              key={`${row}-${col}`}
              className={showGridLines ? "border-[0.5px] border-border/30" : ""}
              style={{
                backgroundColor: color?.hex || "#FFFFFF",
                width: `${cellSize}px`,
                height: `${cellSize}px`,
              }}
              title={`${color?.name || "Unknown"} (${symbol})`}
            />
          )
        })
      ).flat()}
    </div>
  )
}

function GeneratedPatternGrid({ minimalPattern, repetitions, selectedPalette, showGridLines, maxSize }: {
  minimalPattern: string[][]
  repetitions: { horizontal: number; vertical: number }
  selectedPalette: ColorPalette
  showGridLines: boolean
  maxSize: number
}) {
  const patternWidth = minimalPattern[0]?.length || 0
  const patternHeight = minimalPattern.length
  const totalWidth = patternWidth * repetitions.horizontal
  const totalHeight = patternHeight * repetitions.vertical
  const cellSize = Math.min(maxSize / Math.max(totalWidth, totalHeight), 8)
  
  // Generate the repeated pattern
  const generatedPattern: string[][] = []
  for (let row = 0; row < totalHeight; row++) {
    const patternRow: string[] = []
    for (let col = 0; col < totalWidth; col++) {
      const patternRowIndex = row % patternHeight
      const patternColIndex = col % patternWidth
      patternRow.push(minimalPattern[patternRowIndex][patternColIndex])
    }
    generatedPattern.push(patternRow)
  }
  
  return (
    <div 
      className="grid gap-0 mx-auto mb-2"
      style={{
        gridTemplateColumns: `repeat(${totalWidth}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${totalHeight}, ${cellSize}px)`,
        width: `${totalWidth * cellSize}px`,
        height: `${totalHeight * cellSize}px`,
      }}
    >
      {generatedPattern.flat().map((symbol, index) => {
        const color = selectedPalette.colors.find((c) => c.symbol === symbol)
        return (
          <div
            key={index}
            className={showGridLines ? "border-[0.5px] border-border/30" : ""}
            style={{
              backgroundColor: color?.hex || "#FFFFFF",
              width: `${cellSize}px`,
              height: `${cellSize}px`,
            }}
            title={`${color?.name || "Unknown"} (${symbol}) - Row ${Math.floor(index / totalWidth) + 1}, Col ${(index % totalWidth) + 1}`}
          />
        )
      })}
    </div>
  )
}

function MinimalPatternGrid({ pattern, selectedPalette, showGridLines, maxSize }: {
  pattern: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
  maxSize: number
}) {
  const width = pattern[0]?.length || 0
  const height = pattern.length
  const cellSize = Math.min(maxSize / Math.max(width, height), 12)
  
  return (
    <div 
      className="grid gap-0 mx-auto mb-2"
      style={{
        gridTemplateColumns: `repeat(${width}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${height}, ${cellSize}px)`,
        width: `${width * cellSize}px`,
        height: `${height * cellSize}px`,
      }}
    >
      {pattern.flat().map((symbol, index) => {
        const color = selectedPalette.colors.find((c) => c.symbol === symbol)
        return (
          <div
            key={index}
            className={showGridLines ? "border-[0.5px] border-border/30" : ""}
            style={{
              backgroundColor: color?.hex || "#FFFFFF",
              width: `${cellSize}px`,
              height: `${cellSize}px`,
            }}
            title={`${color?.name || "Unknown"} (${symbol})`}
          />
        )
      })}
    </div>
  )
}

export function PatternEditorEnhanced({
  detectedGroups,
  selectedPalette,
  showGridLines,
  onEditPattern,
  onAddToLibrary,
  currentPageId,
  matrix = [],
}: PatternEditorEnhancedProps) {
  const [selectedGroups, setSelectedGroups] = useState<Set<number>>(new Set())
  const [selectAll, setSelectAll] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [viewMode, setViewMode] = useState<ViewMode>("cards")
  const [sortField, setSortField] = useState<SortField>('id')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [groupBy, setGroupBy] = useState<GroupBy>('none')
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'in_library' | 'not_in_library'>('all')
  const [pageName, setPageName] = useState<string>('')
  const [libraryPatternHashes, setLibraryPatternHashes] = useState<Set<string>>(new Set())

  // Load page information
  useEffect(() => {
    if (currentPageId) {
      const db = getDatabase()
      const page = db.getPage(currentPageId)
      setPageName(page?.name || '')
    }
  }, [currentPageId])

  // Load library pattern hashes to check for duplicates
  useEffect(() => {
    const db = getDatabase()
    const patterns = db.getPatterns()
    const hashes = new Set(patterns.map(p => p.patternHash || generatePatternHash(p.pattern)))
    setLibraryPatternHashes(hashes)
  }, [])

  // Filtering and sorting logic
  const filteredAndSortedGroups = detectedGroups
    .filter((group) => {
      // Search filter
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase()
        const searchMatch = (
          `group ${group.id}`.includes(searchLower) ||
          pageName.toLowerCase().includes(searchLower) ||
          (group.minimalPattern && group.minimalPattern.confidence.toString().includes(searchLower))
        )
        if (!searchMatch) return false
      }
      
      // Library status filter
      if (libraryFilter !== 'all' && group.minimalPattern) {
        const patternHash = generatePatternHash(group.minimalPattern.pattern)
        const isInLibrary = libraryPatternHashes.has(patternHash)
        
        if (libraryFilter === 'in_library' && !isInLibrary) return false
        if (libraryFilter === 'not_in_library' && isInLibrary) return false
      }
      
      return true
    })
    .sort((a, b) => {
      let comparison = 0
      
      switch (sortField) {
        case 'id':
          comparison = a.id - b.id
          break
        case 'height':
          const heightA = (a.customBounds || a.bounds).maxRow - (a.customBounds || a.bounds).minRow + 1
          const heightB = (b.customBounds || b.bounds).maxRow - (b.customBounds || b.bounds).minRow + 1
          comparison = heightA - heightB
          break
        case 'width':
          const widthA = (a.customBounds || a.bounds).maxCol - (a.customBounds || a.bounds).minCol + 1
          const widthB = (b.customBounds || b.bounds).maxCol - (b.customBounds || b.bounds).minCol + 1
          comparison = widthA - widthB
          break
        case 'confidence':
          const confA = a.minimalPattern?.confidence || 0
          const confB = b.minimalPattern?.confidence || 0
          comparison = confA - confB
          break
      }
      
      return sortDirection === 'asc' ? comparison : -comparison
    })

  // Grouping logic
  const groupedPatterns = groupBy === 'none' 
    ? [{ key: 'all', title: '', patterns: filteredAndSortedGroups }]
    : Object.entries(
        filteredAndSortedGroups.reduce((groups, pattern) => {
          let groupKey = ''
          let groupTitle = ''
          
          switch (groupBy) {
            case 'height':
              const height = (pattern.customBounds || pattern.bounds).maxRow - (pattern.customBounds || pattern.bounds).minRow + 1
              groupKey = `height-${height}`
              groupTitle = `Height: ${height}`
              break
            case 'width':
              const width = (pattern.customBounds || pattern.bounds).maxCol - (pattern.customBounds || pattern.bounds).minCol + 1
              groupKey = `width-${width}`
              groupTitle = `Width: ${width}`
              break
          }
          
          if (!groups[groupKey]) {
            groups[groupKey] = []
          }
          groups[groupKey].push(pattern)
          return groups
        }, {} as Record<string, DetectedGroup[]>)
      ).map(([key, patterns]) => ({
        key,
        title: key.split('-').slice(1).join('-'),
        patterns
      }))

  if (detectedGroups.length === 0) {
    return (
      <div className="bg-card border-border rounded-lg">
        <div className="p-8 text-center">
          <p className="text-muted-foreground">No patterns detected. Please scan an image first.</p>
        </div>
      </div>
    )
  }

  const handleGroupSelectionChange = (groupId: number, selected: boolean) => {
    const newSelection = new Set(selectedGroups)
    if (selected) {
      newSelection.add(groupId)
    } else {
      newSelection.delete(groupId)
    }
    setSelectedGroups(newSelection)
    setSelectAll(newSelection.size === detectedGroups.length)
  }

  const handleSelectAllChange = (checked: boolean) => {
    if (checked) {
      setSelectedGroups(new Set(detectedGroups.map(g => g.id)))
    } else {
      setSelectedGroups(new Set())
    }
    setSelectAll(checked)
  }

  const addSelectedToLibrary = () => {
    const selectedPatterns = detectedGroups
      .filter(group => {
        if (!selectedGroups.has(group.id) || !group.minimalPattern) return false
        const patternHash = generatePatternHash(group.minimalPattern.pattern)
        return !libraryPatternHashes.has(patternHash) // Only include patterns not already in library
      })
      .map(group => ({ pattern: group.minimalPattern!.pattern, name: `Pattern ${group.id}`, groupId: group.id }))
    
    selectedPatterns.forEach(({ pattern, name, groupId }) => {
      onAddToLibrary(pattern, name, [], groupId)
    })
    
    // Update library hashes after adding
    const newHashes = new Set(libraryPatternHashes)
    selectedPatterns.forEach(({ pattern }) => {
      const hash = generatePatternHash(pattern)
      newHashes.add(hash)
    })
    setLibraryPatternHashes(newHashes)
    
    // Clear selection after adding
    setSelectedGroups(new Set())
    setSelectAll(false)
  }

  const hasSelectedPatternsWithMinimal = detectedGroups
    .filter(group => selectedGroups.has(group.id))
    .some(group => group.minimalPattern)
    
  const selectedPatternsNotInLibrary = detectedGroups
    .filter(group => {
      if (!selectedGroups.has(group.id) || !group.minimalPattern) return false
      const patternHash = generatePatternHash(group.minimalPattern.pattern)
      return !libraryPatternHashes.has(patternHash)
    }).length

  // Table view component
  const TableView = ({ patterns }: { patterns: DetectedGroup[] }) => (
    <div className="border border-border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">Select</TableHead>
            <TableHead>Group</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Confidence</TableHead>
            <TableHead>Hash</TableHead>
            <TableHead>Source</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {patterns.map((group) => {
            const width = (group.customBounds || group.bounds).maxCol - (group.customBounds || group.bounds).minCol + 1
            const height = (group.customBounds || group.bounds).maxRow - (group.customBounds || group.bounds).minRow + 1
            const patternHash = group.minimalPattern ? generatePatternHash(group.minimalPattern.pattern) : ''
            const isInLibrary = patternHash ? libraryPatternHashes.has(patternHash) : false
            
            return (
              <TableRow key={group.id}>
                <TableCell>
                  <Checkbox
                    checked={selectedGroups.has(group.id)}
                    onCheckedChange={(checked) => handleGroupSelectionChange(group.id, !!checked)}
                  />
                </TableCell>
                <TableCell className="font-medium">Group {group.id}</TableCell>
                <TableCell>{width}×{height}</TableCell>
                <TableCell>
                  {group.minimalPattern ? (
                    <Badge variant="outline" className="text-xs">
                      {Math.round(group.minimalPattern.confidence * 100)}%
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-xs">N/A</span>
                  )}
                </TableCell>
                <TableCell>
                  {patternHash ? (
                    <span className="font-mono text-xs" title={patternHash}>
                      {patternHash.split('_')[0]}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">N/A</span>
                  )}
                </TableCell>
                <TableCell>
                  {pageName ? (
                    <div className="flex items-center gap-1">
                      <FileImage className="w-3 h-3" />
                      <span className="text-xs truncate max-w-24" title={pageName}>
                        {pageName}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">Unknown</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {group.minimalPattern && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onEditPattern(group.id, group.minimalPattern!.pattern)}
                          className="h-7 w-7 p-0"
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onAddToLibrary(group.minimalPattern!.pattern, `Pattern ${group.id}`, [], group.id)}
                          className="h-7 w-7 p-0"
                          disabled={isInLibrary}
                          title={isInLibrary ? "Pattern already in library" : "Add to library"}
                        >
                          <Plus className={`w-3 h-3 ${isInLibrary ? 'text-muted-foreground' : ''}`} />
                        </Button>
                      </>
                    )}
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
    <div className="space-y-6">
      {/* Full Pattern Display */}
      {matrix.length > 0 ? (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="w-5 h-5" />
              Full Pattern Matrix
              <Badge variant="secondary" className="text-xs">
                {matrix[0]?.length || 0} × {matrix.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-w-full overflow-auto">
              <WebGLMatrixRenderer
                matrix={matrix}
                selectedPalette={selectedPalette}
                showGridLines={showGridLines}
                className="w-full"
              />
            </div>
            <div className="mt-3 text-xs text-muted-foreground text-center">
              Complete pattern from scanned page - individual patterns detected below
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-muted/20 border-dashed border-muted-foreground/20">
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground">
              <FileImage className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No pattern matrix available</p>
              <p className="text-xs mt-1">Scan a page first to view the full pattern matrix</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Header with Controls */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <div className="flex items-center gap-2">
              <span>Pattern Editor ({filteredAndSortedGroups.length})</span>
              {pageName && (
                <Badge variant="outline" className="text-xs">
                  {pageName}
                </Badge>
              )}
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
                  <SelectItem value="id">Group ID</SelectItem>
                  <SelectItem value="height">Height</SelectItem>
                  <SelectItem value="width">Width</SelectItem>
                  <SelectItem value="confidence">Confidence</SelectItem>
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
                  <SelectItem value="height">Height</SelectItem>
                  <SelectItem value="width">Width</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Separator orientation="vertical" className="h-6" />
            
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Library:</span>
              <Select value={libraryFilter} onValueChange={(value: 'all' | 'in_library' | 'not_in_library') => setLibraryFilter(value)}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Patterns</SelectItem>
                  <SelectItem value="in_library">In Library</SelectItem>
                  <SelectItem value="not_in_library">Not in Library</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex-1" />
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={selectAll}
                  onCheckedChange={handleSelectAllChange}
                />
                <span className="text-sm">Select All ({detectedGroups.length})</span>
              </div>
              <div className="text-sm text-muted-foreground">
                {selectedGroups.size} selected
              </div>
            </div>
          </div>
        </CardHeader>
        
        {selectedGroups.size > 0 && (
          <CardContent className="pt-0">
            <div className="flex gap-2">
              <Button
                onClick={addSelectedToLibrary}
                disabled={selectedPatternsNotInLibrary === 0}
                className="flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Selected to Library ({selectedPatternsNotInLibrary}/{selectedGroups.size})
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedGroups(new Set())
                  setSelectAll(false)
                }}
                className="flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Clear Selection
              </Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Patterns Display */}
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
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {group.patterns.map((pattern) => {
                  const patternHash = pattern.minimalPattern ? generatePatternHash(pattern.minimalPattern.pattern) : ''
                  return (
                    <PatternCard
                      key={pattern.id}
                      group={pattern}
                      selectedPalette={selectedPalette}
                      showGridLines={showGridLines}
                      isSelected={selectedGroups.has(pattern.id)}
                      onSelectionChange={handleGroupSelectionChange}
                      onEditPattern={onEditPattern}
                      onAddToLibrary={onAddToLibrary}
                      pageName={pageName}
                      patternHash={patternHash}
                      isInLibrary={patternHash ? libraryPatternHashes.has(patternHash) : false}
                      patternColors={pattern.minimalPattern ? getPatternColors(pattern.minimalPattern.pattern) : []}
                    />
                  )
                })}
              </div>
            ) : (
              <TableView patterns={group.patterns} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}