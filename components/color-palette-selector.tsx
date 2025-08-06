"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Palette } from "lucide-react"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface ColorPaletteSelectorProps {
  selectedPalette: ColorPalette
  setSelectedPalette: (palette: ColorPalette) => void
  availablePalettes: ColorPalette[]
}

export function ColorPaletteSelector({
  selectedPalette,
  setSelectedPalette,
  availablePalettes,
}: ColorPaletteSelectorProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="w-5 h-5" />
          Color Palette
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <Select
            value={selectedPalette.name}
            onValueChange={(value) => {
              const palette = availablePalettes.find((p) => p.name === value)
              if (palette) setSelectedPalette(palette)
            }}
          >
            <SelectTrigger className="bg-background border-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border">
              {availablePalettes.map((palette) => (
                <SelectItem key={palette.name} value={palette.name}>
                  {palette.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="grid grid-cols-2 gap-2">
            {selectedPalette.colors.map((color, index) => (
              <div key={index} className="flex items-center gap-2 p-2 border border-border rounded bg-background">
                <div className="w-4 h-4 rounded border border-border" style={{ backgroundColor: color.hex }} />
                <span className="text-sm font-mono">{color.symbol}</span>
                <span className="text-sm">{color.name}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
