"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { 
  Download, 
  FileImage, 
  Sparkles, 
  Calendar, 
  Ruler, 
  Hash, 
  Palette,
  Image,
  FileJson,
  Copy,
  ExternalLink,
  Edit3
} from "lucide-react"
import { PatternSheetGenerator } from "./pattern-sheet-generator"
import { UkrainianNotationDisplay } from "./ukrainian-notation-display"
import { getDatabase } from "@/lib/database"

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

interface PatternDetailModalProps {
  pattern: PatternLibraryItem | null
  isOpen: boolean
  onClose: () => void
  palette: ColorPalette
  onExportPattern: (pattern: PatternLibraryItem) => void
  onGeneratePatternSheet: (pattern: PatternLibraryItem) => void
  onEditMetadata?: (pattern: PatternLibraryItem) => void
  onRegenerateNotation?: (pattern: PatternLibraryItem) => void
}

export function PatternDetailModal({
  pattern,
  isOpen,
  onClose,
  palette,
  onExportPattern,
  onGeneratePatternSheet,
  onEditMetadata,
  onRegenerateNotation
}: PatternDetailModalProps) {
  const [sourceInfo, setSourceInfo] = useState<{
    pageId: string
    groupId: number
    scanTimestamp: string
    pageName?: string
  } | null>(null)
  const [colorStats, setColorStats] = useState<Record<string, number>>({})

  useEffect(() => {
    if (pattern) {
      // Load source information
      const db = getDatabase()
      const info = db.getPatternSourceInfo(pattern.id)
      if (info) {
        const page = db.getPage(info.pageId)
        setSourceInfo({
          ...info,
          pageName: page?.name || 'Unknown Page'
        })
      }

      // Calculate color statistics
      const stats: Record<string, number> = {}
      pattern.pattern.forEach(row => {
        row.forEach(symbol => {
          stats[symbol] = (stats[symbol] || 0) + 1
        })
      })
      setColorStats(stats)
    }
  }, [pattern])

  if (!pattern) return null

  const totalCells = pattern.width * pattern.height
  const colorPercentages = Object.entries(colorStats).map(([symbol, count]) => {
    const color = palette.colors.find(c => c.symbol === symbol)
    return {
      symbol,
      name: color?.name || 'Unknown',
      hex: color?.hex || '#FFFFFF',
      count,
      percentage: ((count / totalCells) * 100).toFixed(1)
    }
  }).sort((a, b) => b.count - a.count)

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const exportAsJSON = () => {
    const exportData = {
      id: pattern.id,
      name: pattern.name,
      width: pattern.width,
      height: pattern.height,
      pattern: pattern.pattern,
      tags: pattern.tags,
      createdAt: pattern.createdAt.toISOString(),
      alternativeNames: pattern.alternativeNames || [],
      aiGenerated: pattern.aiGenerated || false,
      sourceInfo: sourceInfo,
      colorStatistics: colorPercentages
    }
    
    const jsonContent = JSON.stringify(exportData, null, 2)
    const blob = new Blob([jsonContent], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${pattern.name}-details.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="flex items-center gap-2 text-2xl">
                {pattern.name}
                {pattern.aiGenerated && (
                  <Sparkles className="w-5 h-5 text-purple-500" title="AI-generated name" />
                )}
              </DialogTitle>
              <DialogDescription>
                Detailed information about this embroidery pattern
              </DialogDescription>
            </div>
            {onEditMetadata && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditMetadata(pattern)}
                className="flex items-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                Edit Metadata
              </Button>
            )}
          </div>
        </DialogHeader>

        <Tabs defaultValue="overview" className="mt-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
            <TabsTrigger value="notation">Notation</TabsTrigger>
            <TabsTrigger value="export">Export</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Basic Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Ruler className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Dimensions:</span>
                    <span className="font-medium">{pattern.width} × {pattern.height} cells</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Hash className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Total cells:</span>
                    <span className="font-medium">{totalCells}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Created:</span>
                    <span className="font-medium">{pattern.createdAt.toLocaleString()}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Palette className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Colors used:</span>
                    <span className="font-medium">{Object.keys(colorStats).length}</span>
                  </div>
                  {sourceInfo && (
                    <>
                      <div className="flex items-center gap-2 text-sm">
                        <FileImage className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Source:</span>
                        <span className="font-medium truncate" title={sourceInfo.pageName}>
                          {sourceInfo.pageName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Hash className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Group ID:</span>
                        <Badge variant="outline">{sourceInfo.groupId}</Badge>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* Alternative Names */}
            {pattern.alternativeNames && pattern.alternativeNames.length > 0 && (
              <>
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold">Alternative Names</h3>
                  <div className="flex flex-wrap gap-2">
                    {pattern.alternativeNames.map((name, index) => (
                      <Badge key={index} variant="secondary" className="text-sm py-1 px-3">
                        {name}
                      </Badge>
                    ))}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Tags */}
            {pattern.tags.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-semibold">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {pattern.tags.map((tag, index) => (
                    <Badge key={index} variant="outline" className="text-sm">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="preview" className="mt-6">
            <div className="space-y-6">
              {/* Large Pattern Preview */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold">Pattern Preview</h3>
                <div className="border border-border rounded-lg p-6 bg-background flex justify-center">
                  <div
                    className="grid gap-0"
                    style={{
                      gridTemplateColumns: `repeat(${pattern.width}, minmax(0, 1fr))`,
                      maxWidth: "400px",
                    }}
                  >
                    {pattern.pattern.flat().map((symbol, index) => {
                      const color = palette.colors.find((c) => c.symbol === symbol)
                      return (
                        <div
                          key={index}
                          style={{
                            backgroundColor: color?.hex || "#FFFFFF",
                            aspectRatio: "1",
                            minWidth: "8px",
                            minHeight: "8px",
                          }}
                          title={`${color?.name || "Unknown"} (${symbol})`}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>

              <Separator />

              {/* Pattern Sheet */}
              <PatternSheetGenerator
                pattern={pattern.pattern}
                patternName={pattern.name}
                palette={palette}
                width={pattern.width}
                height={pattern.height}
              />
            </div>
          </TabsContent>

          <TabsContent value="statistics" className="mt-6">
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">Color Distribution</h3>
              
              {/* Color bars */}
              <div className="space-y-3">
                {colorPercentages.map(({ symbol, name, hex, count, percentage }) => (
                  <div key={symbol} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <div 
                          className="w-4 h-4 rounded border border-border" 
                          style={{ backgroundColor: hex }}
                        />
                        {name} ({symbol})
                      </span>
                      <span className="text-muted-foreground">
                        {count} cells ({percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${percentage}%`,
                          backgroundColor: hex
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <Separator />

              {/* Pattern Characteristics */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold">Pattern Characteristics</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Aspect Ratio:</span>
                      <span className="font-medium">
                        {(pattern.width / pattern.height).toFixed(2)}:1
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Complexity:</span>
                      <span className="font-medium">
                        {Object.keys(colorStats).length > 3 ? 'High' : 
                         Object.keys(colorStats).length > 2 ? 'Medium' : 'Low'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Pattern Type:</span>
                      <span className="font-medium">
                        {pattern.width === pattern.height ? 'Square' : 
                         pattern.width > pattern.height ? 'Horizontal' : 'Vertical'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Size Category:</span>
                      <span className="font-medium">
                        {totalCells > 1000 ? 'Large' : 
                         totalCells > 500 ? 'Medium' : 'Small'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="notation" className="mt-6">
            <UkrainianNotationDisplay 
              pattern={pattern}
              onRegenerateNotation={onRegenerateNotation ? () => onRegenerateNotation(pattern) : undefined}
            />
          </TabsContent>

          <TabsContent value="export" className="mt-6">
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">Export Options</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <Button
                  variant="outline"
                  className="justify-start"
                  onClick={() => onExportPattern(pattern)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export as CSV
                </Button>
                
                <Button
                  variant="outline"
                  className="justify-start"
                  onClick={exportAsJSON}
                >
                  <FileJson className="w-4 h-4 mr-2" />
                  Export as JSON
                </Button>
                
                <Button
                  variant="outline"
                  className="justify-start"
                  onClick={() => onGeneratePatternSheet(pattern)}
                >
                  <Image className="w-4 h-4 mr-2" />
                  Generate Pattern Sheet
                </Button>
                
                <Button
                  variant="outline"
                  className="justify-start"
                  onClick={() => copyToClipboard(pattern.name)}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Pattern Name
                </Button>
              </div>

              <Separator />

              {/* Pattern Data */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold">Pattern Data</h3>
                <div className="bg-muted rounded-lg p-4">
                  <pre className="text-xs overflow-auto max-h-48">
                    {pattern.pattern.map(row => row.join(' ')).join('\n')}
                  </pre>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}