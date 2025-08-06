"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Library, Trash2 } from "lucide-react"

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
}

interface PatternLibraryProps {
  patternLibrary: PatternLibraryItem[]
  selectedPalette: ColorPalette
  onRemovePattern: (id: string) => void
}

export function PatternLibrary({ patternLibrary, selectedPalette, onRemovePattern }: PatternLibraryProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Library className="w-5 h-5" />
          Pattern Library ({patternLibrary.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {patternLibrary.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {patternLibrary.map((item) => (
              <div key={item.id} className="border border-border rounded p-3 bg-muted/10">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium">{item.name}</h4>
                  <Button size="sm" variant="ghost" onClick={() => onRemovePattern(item.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <div className="border border-border rounded p-2 bg-background mb-2">
                  <div
                    className="grid gap-0 mx-auto"
                    style={{
                      gridTemplateColumns: `repeat(${item.width}, minmax(0, 1fr))`,
                      maxWidth: "120px",
                    }}
                  >
                    {item.pattern.flat().map((symbol, index) => {
                      const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                      return (
                        <div
                          key={index}
                          style={{
                            backgroundColor: color?.hex || "#FFFFFF",
                            minWidth: "6px",
                            minHeight: "6px",
                            width: "100%",
                            aspectRatio: "1",
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  <div>
                    {item.width}×{item.height}
                  </div>
                  <div>{item.createdAt.toLocaleDateString()}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              No patterns in library yet. Detect and save patterns to build your library.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
