"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface MatrixPreviewProps {
  matrix: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
}

export function MatrixPreview({ matrix, selectedPalette, showGridLines }: MatrixPreviewProps) {
  if (matrix.length === 0) return null

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle>Matrix Preview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Matrix size: {matrix[0]?.length} × {matrix.length}
          </div>

          <div className="border border-border rounded p-2 bg-muted/20 overflow-auto max-h-96">
            <div
              className="grid gap-0 mx-auto"
              style={{
                gridTemplateColumns: `repeat(${matrix[0]?.length || 0}, minmax(0, 1fr))`,
                maxWidth: "100%",
                aspectRatio: `${matrix[0]?.length || 1} / ${matrix.length || 1}`,
              }}
            >
              {matrix.flat().map((symbol, index) => {
                const color = selectedPalette.colors.find((c) => c.symbol === symbol)
                return (
                  <div
                    key={index}
                    className={showGridLines ? "border-[0.5px] border-border/50" : ""}
                    style={{
                      backgroundColor: color?.hex || "#FFFFFF",
                      minWidth: "3px",
                      minHeight: "3px",
                      width: "100%",
                      aspectRatio: "1",
                    }}
                    title={`${color?.name || "Unknown"} (${symbol})`}
                  />
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
            {selectedPalette.colors.map((color, index) => (
              <div key={index} className="flex items-center gap-1 text-xs">
                <div className="w-3 h-3 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                <span className="font-mono">{color.symbol}</span>
                <span>{color.name}</span>
              </div>
            ))}
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
              Show Text Matrix
            </summary>
            <Textarea
              value={matrix.map((row) => row.join(" ")).join("\n")}
              readOnly
              className="font-mono text-xs h-32 resize-none mt-2 bg-background border-input"
            />
          </details>
        </div>
      </CardContent>
    </Card>
  )
}
