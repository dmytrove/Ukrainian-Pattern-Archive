"use client"

import { useState } from "react"
import { PatternLibraryItem } from "@/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Atom, 
  Network, 
  Shapes, 
  Heart, 
  MapPin, 
  Copy, 
  Download, 
  Info,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  Star
} from "lucide-react"

interface UkrainianNotationDisplayProps {
  pattern: PatternLibraryItem
  onRegenerateNotation?: () => void
  compact?: boolean
}

export function UkrainianNotationDisplay({ 
  pattern, 
  onRegenerateNotation, 
  compact = false 
}: UkrainianNotationDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(!compact)
  const [copiedSection, setCopiedSection] = useState<string | null>(null)

  const notation = pattern.ukrainianNotation

  if (!notation) {
    return (
      <Card className="border-orange-200 bg-orange-50">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-orange-600" />
              <span className="text-sm text-orange-700">
                No Ukrainian embroidery notation available
              </span>
            </div>
            {onRegenerateNotation && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRegenerateNotation}
                className="border-orange-300 text-orange-700 hover:bg-orange-100"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Generate Notation
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  const copyToClipboard = (text: string, section: string) => {
    navigator.clipboard.writeText(text)
    setCopiedSection(section)
    setTimeout(() => setCopiedSection(null), 2000)
  }

  const exportNotation = () => {
    const exportData = {
      id: notation.notationId,
      pattern: pattern.name,
      notation: notation
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${pattern.name}-notation.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const ComplexityIndicator = ({ value, max = 5 }: { value: number; max?: number }) => (
    <div className="flex items-center gap-1">
      {Array.from({ length: max }, (_, i) => (
        <Star
          key={i}
          className={`w-3 h-3 ${
            i < Math.ceil(value) 
              ? 'text-yellow-500 fill-yellow-500' 
              : 'text-gray-300'
          }`}
        />
      ))}
      <span className="text-xs text-muted-foreground ml-1">
        {value.toFixed(1)}
      </span>
    </div>
  )

  if (compact && !isExpanded) {
    return (
      <Card className="border-blue-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Atom className="w-4 h-4 text-blue-500" />
              Ukrainian Notation
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(true)}
            >
              <Eye className="w-3 h-3" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">ID:</span>
            <Badge variant="outline" className="font-mono text-xs">
              {notation.notationId}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Symmetry:</span>
            <Badge variant="secondary">{notation.crystallographic.symmetryGroup}</Badge>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Motif:</span>
            <span className="font-medium">{notation.semantic.primaryMotif}</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-blue-200">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Atom className="w-5 h-5 text-blue-500" />
            Ukrainian Embroidery Notation
          </div>
          <div className="flex items-center gap-2">
            {compact && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(false)}
              >
                <EyeOff className="w-3 h-3" />
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={exportNotation}
            >
              <Download className="w-3 h-3 mr-1" />
              Export
            </Button>
            {onRegenerateNotation && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRegenerateNotation}
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Regenerate
              </Button>
            )}
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="crystallographic">Crystal</TabsTrigger>
            <TabsTrigger value="topology">Topology</TabsTrigger>
            <TabsTrigger value="semantic">Meaning</TabsTrigger>
            <TabsTrigger value="cultural">Culture</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            {/* Pattern ID */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Pattern ID:</span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono">
                  {notation.notationId}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(notation.notationId, 'id')}
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
            </div>

            <Separator />

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Symmetry:</span>
                  <Badge variant="secondary">{notation.crystallographic.symmetryGroup}</Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Region:</span>
                  <span className="font-medium">{notation.cultural.region}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Motif:</span>
                  <span className="font-medium">{notation.semantic.primaryMotif}</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Period:</span>
                  <span className="font-medium">
                    {notation.cultural.period.century}th c. ({notation.cultural.period.period})
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Complexity:</span>
                  <ComplexityIndicator 
                    value={(notation.graph.edges / notation.graph.nodes + notation.topological.bettiNumbers.B1 + notation.semantic.meanings.length) / 3} 
                  />
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Verified:</span>
                  <Badge variant={notation.cultural.authenticity.verified ? "default" : "secondary"}>
                    {notation.cultural.authenticity.verified ? "Yes" : "No"}
                  </Badge>
                </div>
              </div>
            </div>

            <Separator />

            {/* Meanings */}
            <div className="space-y-2">
              <span className="text-sm font-medium">Cultural Meanings:</span>
              <div className="flex flex-wrap gap-1">
                {notation.semantic.meanings.map((meaning, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {meaning}
                  </Badge>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="crystallographic" className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <Atom className="w-4 h-4" />
              <h3 className="font-medium">Crystallographic Analysis</h3>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-sm text-muted-foreground">Symmetry Group:</span>
                  <div className="font-mono text-lg font-bold text-blue-600">
                    {notation.crystallographic.symmetryGroup}
                  </div>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Unit Cell:</span>
                  <div className="text-sm space-y-1">
                    <div>a = {notation.crystallographic.unitCell.a}mm</div>
                    <div>b = {notation.crystallographic.unitCell.b}mm</div>
                    <div>γ = {notation.crystallographic.unitCell.gamma}°</div>
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <span className="text-sm font-medium">Symmetry Elements:</span>
                <div className="mt-2 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Rotations:</span>
                    <span>{notation.crystallographic.symmetryElements.rotations.join('°, ')}°</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Reflections:</span>
                    <Badge variant={notation.crystallographic.symmetryElements.reflections ? "default" : "secondary"}>
                      {notation.crystallographic.symmetryElements.reflections ? "Yes" : "No"}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Glide Reflections:</span>
                    <Badge variant={notation.crystallographic.symmetryElements.glideReflections ? "default" : "secondary"}>
                      {notation.crystallographic.symmetryElements.glideReflections ? "Yes" : "No"}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="topology" className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <Network className="w-4 h-4" />
              <h3 className="font-medium">Topological Properties</h3>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-sm font-medium">Betti Numbers:</span>
                <div className="mt-2 grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {notation.topological.bettiNumbers.B0}
                    </div>
                    <div className="text-xs text-muted-foreground">B₀ (Components)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {notation.topological.bettiNumbers.B1}
                    </div>
                    <div className="text-xs text-muted-foreground">B₁ (Holes)</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {notation.topological.bettiNumbers.B2}
                    </div>
                    <div className="text-xs text-muted-foreground">B₂ (Voids)</div>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Euler Characteristic:</span>
                  <span className="font-bold">{notation.topological.eulerCharacteristic}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Genus:</span>
                  <span className="font-bold">{notation.topological.genus}</span>
                </div>
              </div>

              <div className="bg-muted rounded p-3">
                <div className="text-xs text-muted-foreground mb-1">Formula:</div>
                <div className="font-mono text-sm">
                  χ = B₀ - B₁ + B₂ = {notation.topological.bettiNumbers.B0} - {notation.topological.bettiNumbers.B1} + {notation.topological.bettiNumbers.B2} = {notation.topological.eulerCharacteristic}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="semantic" className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <Heart className="w-4 h-4" />
              <h3 className="font-medium">Cultural Meaning & Symbolism</h3>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-sm font-medium">Primary Motif:</span>
                <div className="mt-1">
                  <Badge variant="default" className="px-3 py-1">
                    {notation.semantic.primaryMotif}
                  </Badge>
                </div>
              </div>

              <div>
                <span className="text-sm font-medium">Cultural Meanings:</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {notation.semantic.meanings.map((meaning, index) => (
                    <Badge key={index} variant="outline">
                      {meaning}
                    </Badge>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium flex items-center gap-1">
                    <ArrowRight className="w-3 h-3" />
                    Symbolic Implications:
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.semantic.relationships.implies.map((implication, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {implication}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-sm font-medium">Often Combined With:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.semantic.relationships.combines.map((combo, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {combo}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-sm font-medium">Historical Evolution:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.semantic.relationships.evolves.map((evolution, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {evolution}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="cultural" className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4" />
              <h3 className="font-medium">Cultural Context</h3>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-sm font-medium">Region:</span>
                  <div className="mt-1">
                    <Badge variant="default">{notation.cultural.region}</Badge>
                  </div>
                </div>
                <div>
                  <span className="text-sm font-medium">Period:</span>
                  <div className="mt-1 text-sm">
                    {notation.cultural.period.century}th century ({notation.cultural.period.period})
                    {notation.cultural.period.year && ` - ${notation.cultural.period.year}`}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-sm font-medium">Master Information:</span>
                <div className="mt-1 text-sm">
                  {notation.cultural.master.known ? (
                    <div>
                      {notation.cultural.master.name && <div>Name: {notation.cultural.master.name}</div>}
                      {notation.cultural.master.school && <div>School: {notation.cultural.master.school}</div>}
                      {notation.cultural.master.lineage && <div>Lineage: {notation.cultural.master.lineage}</div>}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Unknown master</span>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium">Occasions:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.cultural.context.occasion.map((occasion, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {occasion}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-sm font-medium">Garments:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.cultural.context.garment.map((garment, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {garment}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-sm font-medium">Social Context:</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {notation.cultural.context.social.map((social, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {social}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <span className="text-sm font-medium">Authenticity:</span>
                <div className="mt-2 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Verified:</span>
                    <Badge variant={notation.cultural.authenticity.verified ? "default" : "secondary"}>
                      {notation.cultural.authenticity.verified ? "Yes" : "No"}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Source:</span>
                    <span className="text-right">{notation.cultural.authenticity.source}</span>
                  </div>
                  {notation.cultural.authenticity.documentation.length > 0 && (
                    <div>
                      <span className="text-xs text-muted-foreground">Documentation:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {notation.cultural.authenticity.documentation.map((doc, index) => (
                          <Badge key={index} variant="secondary" className="text-xs">
                            {doc}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}