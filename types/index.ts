export interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

export interface DetectedPattern {
  width: number
  height: number
  pattern: string[][]
  confidence: number
  repetitions: { horizontal: number; vertical: number }
}

export interface PatternLibraryItem {
  id: string
  name: string
  pattern: string[][]
  width: number
  height: number
  tags: string[]
  createdAt: Date
  alternativeNames?: string[]
  aiGenerated?: boolean
  // Ukrainian Embroidery Notation
  ukrainianNotation?: {
    notationId: string // UA-POL-001-p4mm format
    crystallographic: {
      symmetryGroup: string
      unitCell: { a: number; b: number; gamma: number }
      symmetryElements: {
        rotations: number[]
        reflections: boolean
        glideReflections: boolean
        translations: boolean
      }
    }
    topological: {
      bettiNumbers: { B0: number; B1: number; B2: number }
      eulerCharacteristic: number
      genus: number
    }
    graph: {
      nodes: number
      edges: number
      properties: {
        density: number
        clustering: number
        centrality: Array<{
          motifId: string
          betweennessCentrality: number
          degreeCentrality: number
          eigenvectorCentrality: number
        }>
      }
    }
    semantic: {
      primaryMotif: string
      meanings: string[]
      relationships: {
        implies: string[]
        combines: string[]
        evolves: string[]
      }
    }
    cultural: {
      region: string
      period: { century: number; period: string; year?: number }
      master: { known: boolean; name?: string; school?: string; lineage?: string }
      context: {
        occasion: string[]
        garment: string[]
        social: string[]
      }
      authenticity: {
        verified: boolean
        source: string
        documentation: string[]
      }
    }
  }
}

export interface DetectedGroup {
  id: number
  cells: { row: number; col: number; symbol: string }[]
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number }
  width: number
  height: number
  minimalPattern?: DetectedPattern
  isEditing?: boolean
  customBounds?: { minRow: number; maxRow: number; minCol: number; maxCol: number }
}

export interface PatternRegion {
  id: string
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number }
  name: string
  isSelected: boolean
  color: string
  minHeight?: number
  maxHeight?: number
  conversion?: RegionConversion
}

export interface BookInfo {
  id: string
  title: string
  author?: string
  publisher?: string
  publishedYear?: number
  isbn?: string
  description?: string
  coverImage?: string
  totalPages?: number
  url?: string
  createdAt: Date
  lastModified: Date
}

export interface PageInfo {
  id: string
  name: string
  filename: string
  image?: HTMLImageElement
  url?: string
  dimensions?: { width: number; height: number }
  matrix: string[][]
  regions: PatternRegion[]
  detectedHeight?: { min: number; max: number }
  isScanned?: boolean
  scanTimestamp?: Date
  lastModified?: Date
  detectedGroupsCount?: number
  bookId?: string // Link to BookInfo
  pageNumber?: number // Page number within the book
}

export interface RegionEditMode {
  isActive: boolean
  selectedRegion: string | null
  dragStart: { x: number; y: number } | null
  resizeHandle: string | null // 'nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'
}

export interface CanvasState {
  zoom: number
  panX: number
  panY: number
  isDragging: boolean
  dragStart: { x: number; y: number } | null
}

export interface RegionConversion {
  fromAutoDetected: boolean
  originalGroupId?: number
}
