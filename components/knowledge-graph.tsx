"use client"

import React, { useEffect, useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ZoomIn, ZoomOut, RotateCcw, Filter, Network, Palette, Settings, MapPin } from 'lucide-react'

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
  ukrainianNotation?: {
    notationId: string
    crystallographic: {
      symmetryGroup: string
    }
    semantic: {
      primaryMotif: string
      meanings: string[]
    }
    cultural: {
      region: string
    }
  }
}

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface GraphNode {
  id: string
  label: string
  type: 'pattern' | 'motif' | 'region' | 'symmetry' | 'meaning' | 'color'
  value: number
  color: string
  data?: any
}

interface GraphEdge {
  from: string
  to: string
  value: number
  title?: string
}

interface KnowledgeGraphProps {
  patternLibrary: PatternLibraryItem[]
  selectedPalette: ColorPalette
}

export function KnowledgeGraph({ patternLibrary, selectedPalette }: KnowledgeGraphProps) {
  const networkRef = useRef<HTMLDivElement>(null)
  const [network, setNetwork] = useState<any>(null)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [graphType, setGraphType] = useState<'all' | 'motifs' | 'regions' | 'symmetry' | 'colors'>('all')
  const [showLegend, setShowLegend] = useState(true)
  const [stats, setStats] = useState({
    totalPatterns: 0,
    withNotation: 0,
    uniqueMotifs: 0,
    uniqueRegions: 0,
    uniqueSymmetryGroups: 0
  })

  // Helper function to get pattern colors
  const getPatternColors = (pattern: string[][]): string[] => {
    const uniqueSymbols = [...new Set(pattern.flat())]
    return uniqueSymbols
      .map(symbol => selectedPalette.colors.find(c => c.symbol === symbol)?.hex)
      .filter(Boolean) as string[]
  }

  // Helper function to create pattern preview canvas - maintains full height
  const createPatternPreview = (pattern: string[][], maxWidth: number = 40): string => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''

    const originalWidth = pattern[0]?.length || 1
    const originalHeight = pattern.length

    let displayPattern = pattern
    let displayWidth = originalWidth
    let displayHeight = originalHeight

    // Scale width if too wide, but maintain full height
    if (originalWidth > maxWidth) {
      displayWidth = maxWidth
      
      // Downsample width only
      displayPattern = []
      for (let y = 0; y < originalHeight; y++) {
        const row: string[] = []
        for (let x = 0; x < displayWidth; x++) {
          const sourceX = Math.floor((x / displayWidth) * originalWidth)
          row.push(pattern[y]?.[sourceX] || 'W')
        }
        displayPattern.push(row)
      }
    }

    const cellSize = 6 // Smaller cells to fit more patterns
    canvas.width = displayWidth * cellSize
    canvas.height = displayHeight * cellSize

    // Draw pattern with transparency for white/background
    displayPattern.forEach((row, y) => {
      row.forEach((symbol, x) => {
        const color = selectedPalette.colors.find(c => c.symbol === symbol)
        const hex = color?.hex || '#FFFFFF'
        
        // Set transparency for white/background cells
        if (hex === '#FFFFFF' || symbol === 'W') {
          ctx.globalAlpha = 0.4
        } else {
          ctx.globalAlpha = 1.0
        }
        
        ctx.fillStyle = hex
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize)
        
        // Add subtle border for white cells to make them visible on dark background
        if (hex === '#FFFFFF' || symbol === 'W') {
          ctx.globalAlpha = 0.7
          ctx.strokeStyle = '#888888'
          ctx.lineWidth = 0.3
          ctx.strokeRect(x * cellSize, y * cellSize, cellSize, cellSize)
        }
      })
    })

    return canvas.toDataURL('image/png')
  }

  // Helper function to create tiled pattern preview
  const createTiledPreview = (pattern: string[][], iterations: number = 3): string => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''

    const originalWidth = pattern[0]?.length || 1
    const originalHeight = pattern.length
    const cellSize = 4

    // Create tiled pattern
    const tiledWidth = originalWidth * iterations
    const tiledHeight = originalHeight
    
    canvas.width = tiledWidth * cellSize
    canvas.height = tiledHeight * cellSize

    // Draw tiled pattern
    for (let tileX = 0; tileX < iterations; tileX++) {
      for (let y = 0; y < originalHeight; y++) {
        for (let x = 0; x < originalWidth; x++) {
          const symbol = pattern[y][x]
          const color = selectedPalette.colors.find(c => c.symbol === symbol)
          const hex = color?.hex || '#FFFFFF'
          
          const drawX = (tileX * originalWidth + x) * cellSize
          const drawY = y * cellSize
          
          // Set transparency for white/background cells
          if (hex === '#FFFFFF' || symbol === 'W') {
            ctx.globalAlpha = 0.4
          } else {
            ctx.globalAlpha = 1.0
          }
          
          ctx.fillStyle = hex
          ctx.fillRect(drawX, drawY, cellSize, cellSize)
          
          // Add subtle border for white cells
          if (hex === '#FFFFFF' || symbol === 'W') {
            ctx.globalAlpha = 0.6
            ctx.strokeStyle = '#888888'
            ctx.lineWidth = 0.2
            ctx.strokeRect(drawX, drawY, cellSize, cellSize)
          }
        }
      }
    }

    return canvas.toDataURL('image/png')
  }

  // Generate graph data based on current filter
  const generateGraphData = () => {
    const nodes: GraphNode[] = []
    const edges: GraphEdge[] = []
    const nodeMap = new Map<string, GraphNode>()

    // Add pattern nodes with preview images
    patternLibrary.forEach(pattern => {
      const previewImage = createPatternPreview(pattern.pattern, 40)
      const tiledPreview = createTiledPreview(pattern.pattern, 3)
      
      // Create tooltip with pattern information
      const colorCount = getPatternColors(pattern.pattern).length
      const totalCells = pattern.width * pattern.height
      const tooltip = `${pattern.name}\nSize: ${pattern.width} × ${pattern.height} (${totalCells} cells)\nColors: ${colorCount}\nTags: ${pattern.tags.join(', ') || 'None'}${pattern.ukrainianNotation ? `\nMotif: ${pattern.ukrainianNotation.semantic.primaryMotif}\nRegion: ${pattern.ukrainianNotation.cultural.region}\nSymmetry: ${pattern.ukrainianNotation.crystallographic.symmetryGroup}` : ''}`
      
      const patternNode: any = {
        id: `pattern_${pattern.id}`,
        label: pattern.name,
        shape: 'image',
        image: previewImage,
        size: Math.min(40, Math.max(20, pattern.height * 0.8)), // Size based on height
        borderWidth: 2,
        color: {
          border: '#60A5FA',
          background: '#1E293B'
        },
        font: {
          size: 8,
          color: '#E2E8F0'
        },
        title: tooltip,
        data: { ...pattern, previewImage, tiledPreview, type: 'pattern' }
      }
      nodes.push(patternNode)
      nodeMap.set(patternNode.id, patternNode)
    })

    // Generate connections based on graph type
    if (graphType === 'all' || graphType === 'motifs') {
      // Group patterns by motifs
      const motifGroups = new Map<string, PatternLibraryItem[]>()
      patternLibrary.forEach(pattern => {
        if (pattern.ukrainianNotation) {
          const motif = pattern.ukrainianNotation.semantic.primaryMotif
          if (!motifGroups.has(motif)) {
            motifGroups.set(motif, [])
          }
          motifGroups.get(motif)!.push(pattern)
        }
      })

      // Add motif nodes and connections
      motifGroups.forEach((patterns, motif) => {
        if (patterns.length > 1) {
          const meanings = patterns[0]?.ukrainianNotation?.semantic.meanings || []
          const tooltip = `${motif.replace('_', ' ')} Motif\nPatterns: ${patterns.length}\nMeanings: ${meanings.join(', ') || 'Traditional'}\nPatterns: ${patterns.map(p => p.name).join(', ')}`
          
          const motifNode: any = {
            id: `motif_${motif}`,
            label: motif.replace('_', ' '),
            shape: 'dot',
            size: Math.min(35, 15 + patterns.length * 2),
            color: {
              background: '#10B981',
              border: '#047857'
            },
            font: {
              size: 10,
              color: '#ffffff'
            },
            title: tooltip,
            data: { patterns, count: patterns.length, type: 'motif' }
          }
          nodes.push(motifNode)
          nodeMap.set(motifNode.id, motifNode)

          // Connect patterns to motif
          patterns.forEach(pattern => {
            edges.push({
              from: `pattern_${pattern.id}`,
              to: motifNode.id,
              value: 2,
              title: 'Has motif'
            })
          })
        }
      })
    }

    if (graphType === 'all' || graphType === 'regions') {
      // Group patterns by regions
      const regionGroups = new Map<string, PatternLibraryItem[]>()
      patternLibrary.forEach(pattern => {
        if (pattern.ukrainianNotation) {
          const region = pattern.ukrainianNotation.cultural.region
          if (!regionGroups.has(region)) {
            regionGroups.set(region, [])
          }
          regionGroups.get(region)!.push(pattern)
        }
      })

      // Add region nodes and connections
      regionGroups.forEach((patterns, region) => {
        if (patterns.length > 1) {
          const tooltip = `${region} Region\nPatterns: ${patterns.length}\nTraditional Ukrainian embroidery region\nPatterns: ${patterns.map(p => p.name).join(', ')}`
          
          const regionNode: any = {
            id: `region_${region}`,
            label: region,
            shape: 'diamond',
            size: Math.min(30, 12 + patterns.length * 2),
            color: {
              background: '#F59E0B',
              border: '#D97706'
            },
            font: {
              size: 9,
              color: '#ffffff'
            },
            title: tooltip,
            data: { patterns, count: patterns.length, type: 'region' }
          }
          nodes.push(regionNode)
          nodeMap.set(regionNode.id, regionNode)

          // Connect patterns to region
          patterns.forEach(pattern => {
            edges.push({
              from: `pattern_${pattern.id}`,
              to: regionNode.id,
              value: 1,
              title: 'From region'
            })
          })
        }
      })
    }

    if (graphType === 'all' || graphType === 'symmetry') {
      // Group patterns by symmetry groups
      const symmetryGroups = new Map<string, PatternLibraryItem[]>()
      patternLibrary.forEach(pattern => {
        if (pattern.ukrainianNotation) {
          const symmetry = pattern.ukrainianNotation.crystallographic.symmetryGroup
          if (!symmetryGroups.has(symmetry)) {
            symmetryGroups.set(symmetry, [])
          }
          symmetryGroups.get(symmetry)!.push(pattern)
        }
      })

      // Add symmetry nodes and connections
      symmetryGroups.forEach((patterns, symmetry) => {
        if (patterns.length > 1) {
          const symmetryDescriptions: Record<string, string> = {
            'p1': 'No symmetry (only translation)',
            'p2': '180° rotation only',
            'pm': 'Mirror reflection only',
            'p2mm': '180° rotation and perpendicular mirrors',
            'p4': '90° rotation (4-fold)',
            'p4mm': '90° rotation with mirrors',
            'p6': '60° rotation (6-fold)',
            'p6mm': '60° rotation with mirrors'
          }
          
          const tooltip = `${symmetry} Symmetry Group\nPatterns: ${patterns.length}\nDescription: ${symmetryDescriptions[symmetry] || 'Crystallographic symmetry'}\nPatterns: ${patterns.map(p => p.name).join(', ')}`
          
          const symmetryNode: any = {
            id: `symmetry_${symmetry}`,
            label: symmetry,
            shape: 'square',
            size: Math.min(25, 10 + patterns.length * 2),
            color: {
              background: '#8B5CF6',
              border: '#7C3AED'
            },
            font: {
              size: 9,
              color: '#ffffff'
            },
            title: tooltip,
            data: { patterns, count: patterns.length, type: 'symmetry' }
          }
          nodes.push(symmetryNode)
          nodeMap.set(symmetryNode.id, symmetryNode)

          // Connect patterns to symmetry
          patterns.forEach(pattern => {
            edges.push({
              from: `pattern_${pattern.id}`,
              to: symmetryNode.id,
              value: 1,
              title: 'Has symmetry'
            })
          })
        }
      })
    }

    if (graphType === 'all' || graphType === 'colors') {
      // Group patterns by dominant colors
      const colorGroups = new Map<string, PatternLibraryItem[]>()
      patternLibrary.forEach(pattern => {
        const colors = getPatternColors(pattern.pattern)
        const dominantColor = colors.filter(c => c !== '#FFFFFF')[0] // Exclude white
        if (dominantColor) {
          if (!colorGroups.has(dominantColor)) {
            colorGroups.set(dominantColor, [])
          }
          colorGroups.get(dominantColor)!.push(pattern)
        }
      })

      // Add color nodes and connections
      colorGroups.forEach((patterns, color) => {
        if (patterns.length > 2) { // Only show if 3+ patterns share the color
          const colorName = selectedPalette.colors.find(c => c.hex === color)?.name || color
          const tooltip = `${colorName} Color\nPatterns: ${patterns.length}\nHex: ${color}\nUsed as dominant color in patterns:\n${patterns.map(p => p.name).join(', ')}`
          
          const colorNode: any = {
            id: `color_${color}`,
            label: colorName,
            shape: 'circle',
            size: Math.min(20, 8 + patterns.length * 1.5),
            color: {
              background: color,
              border: '#6B7280'
            },
            font: {
              size: 8,
              color: color === '#FFFF00' || color === '#FFFFFF' ? '#1F2937' : '#F9FAFB'
            },
            title: tooltip,
            data: { patterns, count: patterns.length, hex: color, type: 'color' }
          }
          nodes.push(colorNode)
          nodeMap.set(colorNode.id, colorNode)

          // Connect patterns to color
          patterns.forEach(pattern => {
            edges.push({
              from: `pattern_${pattern.id}`,
              to: colorNode.id,
              value: 1,
              title: 'Uses color'
            })
          })
        }
      })
    }

    return { nodes, edges }
  }

  // Initialize network
  useEffect(() => {
    if (!networkRef.current || !window.vis) return

    const { nodes, edges } = generateGraphData()
    
    const data = {
      nodes: new window.vis.DataSet(nodes),
      edges: new window.vis.DataSet(edges)
    }

    const options = {
      nodes: {
        scaling: {
          min: 15,
          max: 40
        },
        font: {
          size: 10,
          face: 'Tahoma',
          color: '#333333'
        },
        chosen: {
          node: (values: any, id: string) => {
            values.size = values.size * 1.2
          }
        }
      },
      edges: {
        width: 1.5,
        color: { 
          color: '#64748B',
          highlight: '#60A5FA',
          hover: '#60A5FA'
        },
        smooth: {
          type: 'continuous',
          roundness: 0.3
        }
      },
      physics: {
        stabilization: { iterations: 200 },
        barnesHut: {
          gravitationalConstant: -12000,
          springConstant: 0.001,
          springLength: 120,
          avoidOverlap: 0.2
        }
      },
      interaction: {
        hover: true,
        selectConnectedEdges: false,
        tooltipDelay: 200
      }
    }

    const net = new window.vis.Network(networkRef.current, data, options)
    
    // Handle node selection
    net.on('selectNode', (params: any) => {
      if (params.nodes.length > 0) {
        const nodeId = params.nodes[0]
        const node = nodes.find((n: any) => n.id === nodeId)
        if (node) {
          // Convert to GraphNode format for display
          const displayNode: GraphNode = {
            id: node.id,
            label: node.label,
            type: node.data?.type || 'unknown',
            value: node.size || 10,
            color: typeof node.color === 'object' ? node.color.background : node.color,
            data: node.data
          }
          setSelectedNode(displayNode)
        }
      }
    })

    net.on('deselectNode', () => {
      setSelectedNode(null)
    })

    setNetwork(net)

    return () => {
      if (net) {
        net.destroy()
      }
    }
  }, [patternLibrary, graphType, selectedPalette])

  // Update stats
  useEffect(() => {
    const withNotation = patternLibrary.filter(p => p.ukrainianNotation)
    const motifs = new Set(withNotation.map(p => p.ukrainianNotation!.semantic.primaryMotif))
    const regions = new Set(withNotation.map(p => p.ukrainianNotation!.cultural.region))
    const symmetryGroups = new Set(withNotation.map(p => p.ukrainianNotation!.crystallographic.symmetryGroup))

    setStats({
      totalPatterns: patternLibrary.length,
      withNotation: withNotation.length,
      uniqueMotifs: motifs.size,
      uniqueRegions: regions.size,
      uniqueSymmetryGroups: symmetryGroups.size
    })
  }, [patternLibrary])

  // Load vis.js library
  useEffect(() => {
    if (typeof window !== 'undefined' && !window.vis) {
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/vis-network/standalone/umd/vis-network.min.js'
      script.async = true
      document.head.appendChild(script)
    }
  }, [])

  const zoomIn = () => {
    if (network) {
      const scale = network.getScale() * 1.2
      network.moveTo({ scale })
    }
  }

  const zoomOut = () => {
    if (network) {
      const scale = network.getScale() * 0.8
      network.moveTo({ scale })
    }
  }

  const resetView = () => {
    if (network) {
      network.fit()
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="w-5 h-5" />
            Pattern Knowledge Graph
          </CardTitle>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">View:</span>
              <Select value={graphType} onValueChange={(value: any) => setGraphType(value)}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Connections</SelectItem>
                  <SelectItem value="motifs">By Motifs</SelectItem>
                  <SelectItem value="regions">By Regions</SelectItem>
                  <SelectItem value="symmetry">By Symmetry</SelectItem>
                  <SelectItem value="colors">By Colors</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={zoomIn}>
                <ZoomIn className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={zoomOut}>
                <ZoomOut className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={resetView}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowLegend(!showLegend)}
            >
              {showLegend ? 'Hide' : 'Show'} Legend
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Main Graph */}
        <div className="lg:col-span-3">
          <Card>
            <CardContent className="p-0">
              <div 
                ref={networkRef} 
                className="w-full h-[600px] border border-slate-600 rounded-lg"
                style={{ background: '#1E293B' }}
              />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Library Statistics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Total Patterns:</span>
                <Badge variant="secondary">{stats.totalPatterns}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>With Notation:</span>
                <Badge variant="secondary">{stats.withNotation}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>Unique Motifs:</span>
                <Badge variant="secondary">{stats.uniqueMotifs}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>Regions:</span>
                <Badge variant="secondary">{stats.uniqueRegions}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>Symmetry Groups:</span>
                <Badge variant="secondary">{stats.uniqueSymmetryGroups}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Legend */}
          {showLegend && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Legend</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border border-blue-500 bg-white flex items-center justify-center text-xs">📷</div>
                  <span className="text-sm">Patterns (with preview)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-green-600"></div>
                  <span className="text-sm">Motifs (circles)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-amber-500 transform rotate-45"></div>
                  <span className="text-sm">Regions (diamonds)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-purple-500"></div>
                  <span className="text-sm">Symmetry (squares)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-gray-400 border border-gray-600"></div>
                  <span className="text-sm">Colors (circles)</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Selected Node Info */}
          {selectedNode && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Selected Node</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <Badge variant="secondary" className="mb-2">
                    {selectedNode.type}
                  </Badge>
                  <h4 className="font-medium">{selectedNode.label}</h4>
                </div>
                
                {selectedNode.data?.count && (
                  <div className="text-sm text-muted-foreground">
                    Connected to {selectedNode.data.count} patterns
                  </div>
                )}

                {selectedNode.data?.type === 'pattern' && selectedNode.data && (
                  <div className="space-y-3 text-sm">
                    {selectedNode.data.previewImage && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">Pattern Preview</div>
                        <div className="flex justify-center p-2 bg-slate-100 rounded border">
                          <img 
                            src={selectedNode.data.previewImage} 
                            alt="Pattern preview"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        </div>
                      </div>
                    )}
                    
                    {selectedNode.data.tiledPreview && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">Tiled Preview (3x)</div>
                        <div className="flex justify-center p-2 bg-slate-100 rounded border">
                          <img 
                            src={selectedNode.data.tiledPreview} 
                            alt="Tiled pattern preview"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        </div>
                      </div>
                    )}
                    
                    <div className="pt-2 border-t">
                      <div>Size: {selectedNode.data.width} × {selectedNode.data.height}</div>
                      <div>Colors: {getPatternColors(selectedNode.data.pattern).length}</div>
                      <div>Tags: {selectedNode.data.tags?.length || 0}</div>
                      {selectedNode.data.ukrainianNotation && (
                        <div className="space-y-1 mt-2">
                          <div className="text-xs font-medium text-muted-foreground">Ukrainian Notation</div>
                          <div>Motif: {selectedNode.data.ukrainianNotation.semantic.primaryMotif}</div>
                          <div>Region: {selectedNode.data.ukrainianNotation.cultural.region}</div>
                          <div>Symmetry: {selectedNode.data.ukrainianNotation.crystallographic.symmetryGroup}</div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}