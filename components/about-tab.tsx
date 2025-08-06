"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { FileImage, Palette, Network, Settings, MapPin, ScanLine, Library, Info } from "lucide-react"

export function AboutTab() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold mb-2">Image to Color Matrix Converter</h1>
        <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
          Convert grid-based pattern images into color matrices with intelligent pattern detection, 
          Ukrainian embroidery notation, and comprehensive library management
        </p>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Badge variant="secondary">Pattern Recognition</Badge>
          <Badge variant="secondary">Ukrainian Notation</Badge>
          <Badge variant="secondary">Knowledge Graph</Badge>
          <Badge variant="secondary">AI-Powered</Badge>
        </div>
      </div>

      <Separator />

      {/* Features Overview */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="w-5 h-5 text-blue-600" />
              Multi-Page Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Upload and manage multiple pattern images. Extract patterns from PDFs or individual images 
              with intelligent page detection and organization.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanLine className="w-5 h-5 text-green-600" />
              Pattern Scanner
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Advanced pattern detection with customizable grid settings, color palette mapping, 
              and automatic pattern boundary detection using computer vision.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-orange-600" />
              Region Editor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Define specific regions within images for targeted pattern extraction. 
              Perfect for isolating individual motifs from complex designs.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-purple-600" />
              Pattern Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Intelligent pattern analysis with minimal pattern detection, repetition analysis, 
              and automatic extraction of reusable pattern units.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Library className="w-5 h-5 text-indigo-600" />
              Pattern Library
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Comprehensive pattern library with advanced filtering, Ukrainian embroidery notation, 
              AI-powered naming, and bulk operations for efficient management.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Network className="w-5 h-5 text-teal-600" />
              Knowledge Graph
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Interactive visualization of pattern relationships by motifs, regions, symmetry groups, 
              and color usage. Discover connections in your pattern collection.
            </p>
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Ukrainian Embroidery Notation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-600" />
            Ukrainian Embroidery Notation System
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            This application implements a comprehensive Ukrainian embroidery notation system that combines 
            mathematical crystallography with cultural semantics to create a unique classification framework.
          </p>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold mb-2 text-blue-800">Mathematical Components</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• <strong>Crystallographic Data:</strong> 17 plane symmetry groups (wallpaper groups)</li>
                <li>• <strong>Topological Analysis:</strong> Betti numbers, Euler characteristics, genus</li>
                <li>• <strong>Graph Theory:</strong> Pattern connectivity, centrality measures</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-2 text-green-800">Cultural Components</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• <strong>Semantic Data:</strong> Traditional motifs and their meanings</li>
                <li>• <strong>Regional Classification:</strong> 9 Ukrainian cultural regions</li>
                <li>• <strong>Historical Context:</strong> Period, authenticity, and documentation</li>
              </ul>
            </div>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold mb-2 text-blue-800">Pattern ID Format</h4>
            <p className="text-sm text-blue-700 font-mono">UA-[REGION]-[SEQUENCE]-[SYMMETRY]</p>
            <p className="text-xs text-blue-600 mt-1">
              Example: UA-POL-001-p4mm (Ukraine, Poltava region, sequence 001, 4-fold mirror symmetry)
            </p>
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* Technical Specifications */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Supported Formats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div><strong>Input:</strong> PNG, JPG, JPEG, PDF (multi-page)</div>
              <div><strong>Export:</strong> CSV, JSON, Pattern Sheets (PNG)</div>
              <div><strong>Color Palettes:</strong> Basic (4-color), Knitting (6-color), Custom</div>
              <div><strong>Pattern Formats:</strong> Symbol matrices, Color hex codes</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Advanced Features</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div><strong>AI Integration:</strong> OpenAI-powered pattern naming and analysis</div>
              <div><strong>Bulk Operations:</strong> Mass notation generation, auto-tagging</div>
              <div><strong>Performance:</strong> Web Workers for non-blocking processing</div>
              <div><strong>Storage:</strong> Local IndexedDB with export/import capabilities</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Workflow Guide */}
      <Card>
        <CardHeader>
          <CardTitle>Typical Workflow</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</div>
              <div>
                <h4 className="font-medium">Upload Images</h4>
                <p className="text-sm text-muted-foreground">Add pattern images to the Pages tab, supporting both individual files and multi-page PDFs.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-green-100 text-green-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</div>
              <div>
                <h4 className="font-medium">Configure Scanner</h4>
                <p className="text-sm text-muted-foreground">Set grid dimensions, select color palette, and adjust pattern detection threshold in the Scanner tab.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">3</div>
              <div>
                <h4 className="font-medium">Define Regions (Optional)</h4>
                <p className="text-sm text-muted-foreground">Use the Regions tab to mark specific areas for pattern extraction if working with complex images.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">4</div>
              <div>
                <h4 className="font-medium">Extract Patterns</h4>
                <p className="text-sm text-muted-foreground">Review detected patterns in the Patterns tab, edit if needed, and add to your library.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">5</div>
              <div>
                <h4 className="font-medium">Manage Library</h4>
                <p className="text-sm text-muted-foreground">Organize patterns with Ukrainian notation, AI naming, tags, and explore relationships in the Knowledge Graph.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="text-center text-sm text-muted-foreground pt-6">
        <p>Built for preserving and analyzing Ukrainian embroidery heritage through modern technology.</p>
        <p className="mt-2">© 2024 Vyshivanka Pattern Processor</p>
      </div>
    </div>
  )
}