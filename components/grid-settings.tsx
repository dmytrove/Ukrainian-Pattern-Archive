"use client"

import type React from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Grid } from "lucide-react"

interface GridSettingsProps {
  gridSize: { width: number; height: number }
  setGridSize: React.Dispatch<React.SetStateAction<{ width: number; height: number }>>
  showGridLines: boolean
  setShowGridLines: (value: boolean) => void
}

export function GridSettings({ gridSize, setGridSize, showGridLines, setShowGridLines }: GridSettingsProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Grid className="w-5 h-5" />
          Grid Settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="width">Width (cells)</Label>
              <Input
                id="width"
                type="number"
                value={gridSize.width}
                onChange={(e) => setGridSize((prev) => ({ ...prev, width: Number.parseInt(e.target.value) || 100 }))}
                min="1"
                max="200"
                className="bg-background border-input"
              />
            </div>
            <div>
              <Label htmlFor="height">Height (cells)</Label>
              <Input
                id="height"
                type="number"
                value={gridSize.height}
                onChange={(e) => setGridSize((prev) => ({ ...prev, height: Number.parseInt(e.target.value) || 130 }))}
                min="1"
                max="200"
                className="bg-background border-input"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch id="grid-lines" checked={showGridLines} onCheckedChange={setShowGridLines} />
            <Label htmlFor="grid-lines">Show grid lines</Label>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
