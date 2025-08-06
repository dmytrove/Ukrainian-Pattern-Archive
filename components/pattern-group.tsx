"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Edit, Plus } from "lucide-react"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface DetectedPattern {
  width: number
  height: number
  pattern: string[][]
  confidence: number
  repetitions: { horizontal: number; vertical: number }
}

interface DetectedGroup {
  id: number
  cells: { row: number; col: number; symbol: string }[]
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number }
  width: number
  height: number
  minimalPattern?: DetectedPattern
  isEditing?: boolean
  customBounds?: { minRow: number; maxRow: number; minCol: number; maxCol: number }
}

interface PatternGroupProps {
  group: DetectedGroup
  selectedPalette: ColorPalette
  showGridLines: boolean
  onToggleEdit: (groupId: number) => void
  onUpdateBounds: (groupId: number, bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number }) => void
  onEditPattern: (groupId: number, pattern: string[][]) => void
  onAddToLibrary: (pattern: string[][], name: string) => void
}

export function PatternGroup({
  group,
  selectedPalette,
  showGridLines,
  onToggleEdit,
  onUpdateBounds,
  onEditPattern,
  onAddToLibrary,
}: PatternGroupProps) {
  const [patternName, setPatternName] = useState("")

  const bounds = group.customBounds || group.bounds
  const width = bounds.maxCol - bounds.minCol + 1
  const height = bounds.maxRow - bounds.minRow + 1

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex justify-between items-center">
          <span>Group {group.id}</span>
          <div className="flex gap-2">
            <Badge variant="secondary">
              {width}×{height}
            </Badge>
            <Button size="sm" variant="outline" onClick={() => onToggleEdit(group.id)}>
              <Edit className="w-4 h-4" />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {group.isEditing && (
            <div className="border border-border rounded p-3 bg-muted/10">
              <h4 className="font-medium mb-2">Edit Group Bounds</h4>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <Label>Min Row</Label>
                  <Input
                    type="number"
                    value={bounds.minRow}
                    onChange={(e) => {
                      onUpdateBounds(group.id, {
                        ...bounds,
                        minRow: Number.parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-background border-input"
                  />
                </div>
                <div>
                  <Label>Max Row</Label>
                  <Input
                    type="number"
                    value={bounds.maxRow}
                    onChange={(e) => {
                      onUpdateBounds(group.id, {
                        ...bounds,
                        maxRow: Number.parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-background border-input"
                  />
                </div>
                <div>
                  <Label>Min Col</Label>
                  <Input
                    type="number"
                    value={bounds.minCol}
                    onChange={(e) => {
                      onUpdateBounds(group.id, {
                        ...bounds,
                        minCol: Number.parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-background border-input"
                  />
                </div>
                <div>
                  <Label>Max Col</Label>
                  <Input
                    type="number"
                    value={bounds.maxCol}
                    onChange={(e) => {
                      onUpdateBounds(group.id, {
                        ...bounds,
                        maxCol: Number.parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-background border-input"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Group Pattern */}
          <div>
            <h4 className="font-medium mb-2">Group Pattern</h4>
            <div className="border border-border rounded p-2 bg-background overflow-auto">
              <div
                className="grid gap-0 mx-auto"
                style={{
                  gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
                  maxWidth: "400px",
                }}
              >
                {Array.from({ length: height }, (_, row) =>
                  Array.from({ length: width }, (_, col) => {
                    const actualRow = bounds.minRow + row
                    const actualCol = bounds.minCol + col
                    const cell = group.cells.find((c) => c.row === actualRow && c.col === actualCol)
                    const symbol = cell ? cell.symbol : "W"
                    const color = selectedPalette.colors.find((c) => c.symbol === symbol)

                    return (
                      <div
                        key={`${row}-${col}`}
                        className={showGridLines ? "border-[0.5px] border-border/30" : ""}
                        style={{
                          backgroundColor: color?.hex || "#FFFFFF",
                          minWidth: "4px",
                          minHeight: "4px",
                          width: "100%",
                          aspectRatio: "1",
                        }}
                      />
                    )
                  }),
                ).flat()}
              </div>
            </div>
          </div>

          {/* Minimal Pattern */}
          {group.minimalPattern && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-medium">Minimal Pattern</h4>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditPattern(group.id, group.minimalPattern!.pattern)}
                  >
                    <Edit className="w-4 h-4" />
                    Edit Pattern
                  </Button>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline">
                        <Plus className="w-4 h-4" />
                        Add to Library
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Pattern to Library</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label>Pattern Name</Label>
                          <Input
                            placeholder="Enter pattern name"
                            value={patternName}
                            onChange={(e) => setPatternName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && patternName.trim()) {
                                onAddToLibrary(group.minimalPattern!.pattern, patternName.trim())
                                setPatternName("")
                                // Close dialog
                                const closeButton = document.querySelector("[data-dialog-close]") as HTMLButtonElement
                                closeButton?.click()
                              }
                            }}
                          />
                        </div>
                        <Button
                          onClick={() => {
                            if (patternName.trim()) {
                              onAddToLibrary(group.minimalPattern!.pattern, patternName.trim())
                              setPatternName("")
                            }
                          }}
                          disabled={!patternName.trim()}
                          className="w-full"
                        >
                          Add to Library
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
              <div className="border border-border rounded p-2 bg-background">
                <div
                  className="grid gap-0 mx-auto"
                  style={{
                    gridTemplateColumns: `repeat(${group.minimalPattern.width}, minmax(0, 1fr))`,
                    maxWidth: "200px",
                  }}
                >
                  {group.minimalPattern.pattern.flat().map((symbol, index) => {
                    const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                    return (
                      <div
                        key={index}
                        className={showGridLines ? "border-[0.5px] border-border/30" : ""}
                        style={{
                          backgroundColor: color?.hex || "#FFFFFF",
                          minWidth: "8px",
                          minHeight: "8px",
                          width: "100%",
                          aspectRatio: "1",
                        }}
                      />
                    )
                  })}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  <div>
                    {group.minimalPattern.width}×{group.minimalPattern.height}
                  </div>
                  <div>{Math.round(group.minimalPattern.confidence * 100)}% confidence</div>
                  <div>Repeats: {group.minimalPattern.repetitions.horizontal}×</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
