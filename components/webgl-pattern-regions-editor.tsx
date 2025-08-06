"use client"

import type React from "react"
import { useState, useRef, useCallback, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Edit3,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Import,
  ChevronUp,
  ChevronDown,
} from "lucide-react"
import type { PatternRegion, RegionEditMode, CanvasState, DetectedGroup } from "@/types"

interface PatternRegionsEditorProps {
  image: HTMLImageElement | null
  matrix: string[][]
  regions: PatternRegion[]
  gridSize: { width: number; height: number }
  onRegionsChange: (regions: PatternRegion[]) => void
  showGridLines: boolean
  detectedGroups?: DetectedGroup[]
}

const REGION_COLORS = [
  "#FF6B6B",
  "#4ECDC4",
  "#45B7D1",
  "#96CEB4",
  "#FFEAA7",
  "#DDA0DD",
  "#98D8C8",
  "#F7DC6F",
  "#BB8FCE",
  "#85C1E9",
]

// WebGL2 shaders
const VERTEX_SHADER = `#version 300 es
  in vec2 a_position;
  in vec2 a_texCoord;
  
  uniform mat3 u_matrix;
  
  out vec2 v_texCoord;
  
  void main() {
    vec2 position = (u_matrix * vec3(a_position, 1)).xy;
    gl_Position = vec4(position, 0, 1);
    v_texCoord = a_texCoord;
  }
`

const FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  in vec2 v_texCoord;
  
  uniform sampler2D u_image;
  uniform float u_alpha;
  
  out vec4 outColor;
  
  void main() {
    outColor = texture(u_image, v_texCoord);
    outColor.a *= u_alpha;
  }
`

const GRID_VERTEX_SHADER = `#version 300 es
  in vec2 a_position;
  uniform mat3 u_matrix;
  
  void main() {
    vec2 position = (u_matrix * vec3(a_position, 1)).xy;
    gl_Position = vec4(position, 0, 1);
  }
`

const GRID_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  uniform vec4 u_color;
  
  out vec4 outColor;
  
  void main() {
    outColor = u_color;
  }
`

const REGION_VERTEX_SHADER = `#version 300 es
  in vec2 a_position;
  uniform mat3 u_matrix;
  
  void main() {
    vec2 position = (u_matrix * vec3(a_position, 1)).xy;
    gl_Position = vec4(position, 0, 1);
  }
`

const REGION_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  uniform vec4 u_color;
  uniform float u_alpha;
  
  out vec4 outColor;
  
  void main() {
    outColor = u_color;
    outColor.a *= u_alpha;
  }
`

function createShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  
  return shader
}

function createProgram(gl: WebGL2RenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  
  return program
}

function createTransformMatrix(
  width: number,
  height: number,
  zoom: number,
  panX: number,
  panY: number
): Float32Array {
  // Create a 3x3 transformation matrix
  const matrix = new Float32Array(9)
  
  // Scale and translate
  const scaleX = 2 / width * zoom
  const scaleY = -2 / height * zoom
  const translateX = -1 + (panX * 2 / width)
  const translateY = 1 + (panY * 2 / height)
  
  // Column-major order for WebGL
  matrix[0] = scaleX; matrix[3] = 0; matrix[6] = translateX;
  matrix[1] = 0; matrix[4] = scaleY; matrix[7] = translateY;
  matrix[2] = 0; matrix[5] = 0; matrix[8] = 1;
  
  return matrix
}

export function WebGLPatternRegionsEditor({
  image,
  matrix,
  regions,
  gridSize,
  onRegionsChange,
  showGridLines,
  detectedGroups = [],
}: PatternRegionsEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<WebGL2RenderingContext | null>(null)
  const programsRef = useRef<{
    image: WebGLProgram | null
    grid: WebGLProgram | null
    region: WebGLProgram | null
  }>({ image: null, grid: null, region: null })
  const textureRef = useRef<WebGLTexture | null>(null)

  const [canvasState, setCanvasState] = useState<CanvasState>({
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStart: null,
  })

  const [editMode, setEditMode] = useState<RegionEditMode>({
    isActive: false,
    selectedRegion: null,
    dragStart: null,
    resizeHandle: null,
  })

  const [newRegionName, setNewRegionName] = useState("")
  const [focusedRegionIndex, setFocusedRegionIndex] = useState(0)

  // Initialize WebGL2
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: true,
      desynchronized: true,
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    })

    if (!gl) {
      console.error('WebGL2 not supported')
      return
    }

    glRef.current = gl

    // Create shaders and programs
    const imageVS = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const imageFS = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    const gridVS = createShader(gl, gl.VERTEX_SHADER, GRID_VERTEX_SHADER)
    const gridFS = createShader(gl, gl.FRAGMENT_SHADER, GRID_FRAGMENT_SHADER)
    const regionVS = createShader(gl, gl.VERTEX_SHADER, REGION_VERTEX_SHADER)
    const regionFS = createShader(gl, gl.FRAGMENT_SHADER, REGION_FRAGMENT_SHADER)

    if (imageVS && imageFS && gridVS && gridFS && regionVS && regionFS) {
      const imageProgram = createProgram(gl, imageVS, imageFS)
      const gridProgram = createProgram(gl, gridVS, gridFS)
      const regionProgram = createProgram(gl, regionVS, regionFS)

      if (imageProgram && gridProgram && regionProgram) {
        programsRef.current = {
          image: imageProgram,
          grid: gridProgram,
          region: regionProgram
        }
      }
    }

    // Enable blending for transparency
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

    return () => {
      if (programsRef.current.image) gl.deleteProgram(programsRef.current.image)
      if (programsRef.current.grid) gl.deleteProgram(programsRef.current.grid)
      if (programsRef.current.region) gl.deleteProgram(programsRef.current.region)
      if (textureRef.current) gl.deleteTexture(textureRef.current)
    }
  }, [])

  // Load image texture
  useEffect(() => {
    const gl = glRef.current
    if (!gl || !image) return

    // Delete old texture if exists
    if (textureRef.current) {
      gl.deleteTexture(textureRef.current)
    }

    // Create and load new texture
    const texture = gl.createTexture()
    if (!texture) return

    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)

    textureRef.current = texture
  }, [image])

  // Transform screen coordinates to canvas coordinates
  const screenToCanvas = useCallback(
    (screenX: number, screenY: number) => {
      const canvas = canvasRef.current
      if (!canvas) return { x: 0, y: 0 }

      const rect = canvas.getBoundingClientRect()
      const x = (screenX - rect.left - canvasState.panX) / canvasState.zoom
      const y = (screenY - rect.top - canvasState.panY) / canvasState.zoom
      return { x, y }
    },
    [canvasState],
  )

  // Transform canvas coordinates to grid coordinates
  const canvasToGrid = useCallback(
    (canvasX: number, canvasY: number) => {
      const canvas = canvasRef.current
      if (!canvas || !image) return { row: 0, col: 0 }

      const cellWidth = canvas.width / canvasState.zoom / gridSize.width
      const cellHeight = canvas.height / canvasState.zoom / gridSize.height

      const col = Math.floor(canvasX / cellWidth)
      const row = Math.floor(canvasY / cellHeight)

      return {
        row: Math.max(0, Math.min(gridSize.height - 1, row)),
        col: Math.max(0, Math.min(gridSize.width - 1, col)),
      }
    },
    [canvasState.zoom, gridSize, image],
  )

  const render = useCallback(() => {
    const canvas = canvasRef.current
    const gl = glRef.current
    const programs = programsRef.current
    
    if (!canvas || !gl || !programs.image || !programs.grid || !programs.region || !image) return

    // Set canvas size
    const baseWidth = 800
    const baseHeight = (image.height / image.width) * baseWidth
    canvas.width = baseWidth
    canvas.height = baseHeight

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0.1, 0.1, 0.1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)

    const transformMatrix = createTransformMatrix(
      canvas.width,
      canvas.height,
      canvasState.zoom,
      canvasState.panX,
      canvasState.panY
    )

    // Draw image
    if (textureRef.current) {
      gl.useProgram(programs.image)
      
      // Set up position buffer
      const positionBuffer = gl.createBuffer()
      if (!positionBuffer) return
      
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
      const positions = new Float32Array([
        0, 0,
        canvas.width / canvasState.zoom, 0,
        0, canvas.height / canvasState.zoom,
        canvas.width / canvasState.zoom, canvas.height / canvasState.zoom,
      ])
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)
      
      const positionLoc = gl.getAttribLocation(programs.image, 'a_position')
      if (positionLoc >= 0) {
        gl.enableVertexAttribArray(positionLoc)
        gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0)
      }
      
      // Set up texture coordinates
      const texCoordBuffer = gl.createBuffer()
      if (!texCoordBuffer) {
        gl.deleteBuffer(positionBuffer)
        return
      }
      
      gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer)
      const texCoords = new Float32Array([
        0, 0,
        1, 0,
        0, 1,
        1, 1,
      ])
      gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW)
      
      const texCoordLoc = gl.getAttribLocation(programs.image, 'a_texCoord')
      if (texCoordLoc >= 0) {
        gl.enableVertexAttribArray(texCoordLoc)
        gl.vertexAttribPointer(texCoordLoc, 2, gl.FLOAT, false, 0, 0)
      }
      
      // Set uniforms
      const matrixLoc = gl.getUniformLocation(programs.image, 'u_matrix')
      if (matrixLoc) {
        gl.uniformMatrix3fv(matrixLoc, false, transformMatrix)
      }
      
      const alphaLoc = gl.getUniformLocation(programs.image, 'u_alpha')
      if (alphaLoc) {
        gl.uniform1f(alphaLoc, 1.0)
      }
      
      gl.bindTexture(gl.TEXTURE_2D, textureRef.current)
      
      // Only draw if all attributes are valid
      if (positionLoc >= 0 && texCoordLoc >= 0) {
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      
      gl.deleteBuffer(positionBuffer)
      gl.deleteBuffer(texCoordBuffer)
    }

    // Draw grid if enabled
    if (showGridLines) {
      gl.useProgram(programs.grid)
      
      const cellWidth = canvas.width / canvasState.zoom / gridSize.width
      const cellHeight = canvas.height / canvasState.zoom / gridSize.height
      
      const gridLines: number[] = []
      
      // Vertical lines
      for (let i = 0; i <= gridSize.width; i++) {
        const x = i * cellWidth
        gridLines.push(x, 0, x, canvas.height / canvasState.zoom)
      }
      
      // Horizontal lines
      for (let i = 0; i <= gridSize.height; i++) {
        const y = i * cellHeight
        gridLines.push(0, y, canvas.width / canvasState.zoom, y)
      }
      
      const lineBuffer = gl.createBuffer()
      if (!lineBuffer) return
      
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gridLines), gl.STATIC_DRAW)
      
      const positionLoc = gl.getAttribLocation(programs.grid, 'a_position')
      if (positionLoc >= 0) {
        gl.enableVertexAttribArray(positionLoc)
        gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0)
      }
      
      const matrixLoc = gl.getUniformLocation(programs.grid, 'u_matrix')
      if (matrixLoc) {
        gl.uniformMatrix3fv(matrixLoc, false, transformMatrix)
      }
      
      const colorLoc = gl.getUniformLocation(programs.grid, 'u_color')
      if (colorLoc) {
        gl.uniform4f(colorLoc, 1, 1, 1, 0.3)
      }
      
      if (positionLoc >= 0 && gridLines.length > 0) {
        gl.drawArrays(gl.LINES, 0, gridLines.length / 2)
      }
      
      gl.deleteBuffer(lineBuffer)
    }

    // Draw regions
    gl.useProgram(programs.region)
    
    const cellWidth = canvas.width / canvasState.zoom / gridSize.width
    const cellHeight = canvas.height / canvasState.zoom / gridSize.height
    
    regions.forEach((region, index) => {
      if (!region.isSelected) return
      
      const x = region.bounds.minCol * cellWidth
      const y = region.bounds.minRow * cellHeight
      const width = (region.bounds.maxCol - region.bounds.minCol + 1) * cellWidth
      const height = (region.bounds.maxRow - region.bounds.minRow + 1) * cellHeight
      
      const isFocused = index === focusedRegionIndex
      const isSelected = editMode.selectedRegion === region.id
      
      // Parse color
      const color = region.color
      const r = parseInt(color.slice(1, 3), 16) / 255
      const g = parseInt(color.slice(3, 5), 16) / 255
      const b = parseInt(color.slice(5, 7), 16) / 255
      
      // Draw filled region
      const fillVertices = new Float32Array([
        x, y,
        x + width, y,
        x, y + height,
        x + width, y + height,
      ])
      
      const fillBuffer = gl.createBuffer()
      if (!fillBuffer) return
      
      gl.bindBuffer(gl.ARRAY_BUFFER, fillBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, fillVertices, gl.STATIC_DRAW)
      
      const positionLoc = gl.getAttribLocation(programs.region, 'a_position')
      if (positionLoc >= 0) {
        gl.enableVertexAttribArray(positionLoc)
        gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0)
      }
      
      const matrixLoc = gl.getUniformLocation(programs.region, 'u_matrix')
      if (matrixLoc) {
        gl.uniformMatrix3fv(matrixLoc, false, transformMatrix)
      }
      
      const colorLoc = gl.getUniformLocation(programs.region, 'u_color')
      if (colorLoc) {
        gl.uniform4f(colorLoc, r, g, b, 1.0)
      }
      
      const alphaLoc = gl.getUniformLocation(programs.region, 'u_alpha')
      if (alphaLoc) {
        gl.uniform1f(alphaLoc, isFocused ? 0.4 : 0.2)
      }
      
      if (positionLoc >= 0) {
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      
      // Draw border
      const borderWidth = (isSelected ? 4 : isFocused ? 3 : 2) / canvasState.zoom
      const borderVertices = new Float32Array([
        x, y,
        x + width, y,
        x + width, y + height,
        x, y + height,
        x, y,
      ])
      
      const borderBuffer = gl.createBuffer()
      if (borderBuffer) {
        gl.bindBuffer(gl.ARRAY_BUFFER, borderBuffer)
        gl.bufferData(gl.ARRAY_BUFFER, borderVertices, gl.STATIC_DRAW)
        
        if (positionLoc >= 0) {
          gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0)
        }
        
        if (alphaLoc) {
          gl.uniform1f(alphaLoc, 1.0)
        }
        
        gl.lineWidth(borderWidth)
        
        if (positionLoc >= 0) {
          gl.drawArrays(gl.LINE_STRIP, 0, 5)
        }
        
        gl.deleteBuffer(borderBuffer)
      }
      
      gl.deleteBuffer(fillBuffer)
    })
  }, [image, regions, gridSize, showGridLines, canvasState, editMode.selectedRegion, focusedRegionIndex])

  useEffect(() => {
    render()
  }, [render])

  // Add wheel event listener with passive: false
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      
      const rect = canvas.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top

      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1
      const newZoom = Math.max(0.1, Math.min(5, canvasState.zoom * zoomFactor))

      // Zoom towards mouse position
      const zoomRatio = newZoom / canvasState.zoom
      const newPanX = mouseX - (mouseX - canvasState.panX) * zoomRatio
      const newPanY = mouseY - (mouseY - canvasState.panY) * zoomRatio

      setCanvasState((prev) => ({
        ...prev,
        zoom: newZoom,
        panX: newPanX,
        panY: newPanY,
      }))
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [canvasState.zoom, canvasState.panX, canvasState.panY])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editMode.isActive) return

      switch (e.key) {
        case "PageUp":
          e.preventDefault()
          setFocusedRegionIndex((prev) => Math.max(0, prev - 1))
          if (regions.length > 0) {
            setEditMode((prev) => ({
              ...prev,
              selectedRegion: regions[Math.max(0, focusedRegionIndex - 1)]?.id || null,
            }))
          }
          break
        case "PageDown":
          e.preventDefault()
          setFocusedRegionIndex((prev) => Math.min(regions.length - 1, prev + 1))
          if (regions.length > 0) {
            setEditMode((prev) => ({
              ...prev,
              selectedRegion: regions[Math.min(regions.length - 1, focusedRegionIndex + 1)]?.id || null,
            }))
          }
          break
        case "Escape":
          setEditMode((prev) => ({ ...prev, selectedRegion: null }))
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [editMode.isActive, regions, focusedRegionIndex])

  const getRegionAtPoint = (x: number, y: number): PatternRegion | null => {
    const { row, col } = canvasToGrid(x, y)

    for (const region of regions) {
      if (!region.isSelected) continue

      if (
        row >= region.bounds.minRow &&
        row <= region.bounds.maxRow &&
        col >= region.bounds.minCol &&
        col <= region.bounds.maxCol
      ) {
        return region
      }
    }
    return null
  }

  const getResizeHandle = (x: number, y: number, region: PatternRegion): string | null => {
    const canvas = canvasRef.current
    if (!canvas) return null

    const cellWidth = canvas.width / canvasState.zoom / gridSize.width
    const cellHeight = canvas.height / canvasState.zoom / gridSize.height
    const handleSize = 8 / canvasState.zoom

    const regionX = region.bounds.minCol * cellWidth
    const regionY = region.bounds.minRow * cellHeight
    const regionWidth = (region.bounds.maxCol - region.bounds.minCol + 1) * cellWidth
    const regionHeight = (region.bounds.maxRow - region.bounds.minRow + 1) * cellHeight

    const handles = [
      { x: regionX, y: regionY, handle: "nw" },
      { x: regionX + regionWidth, y: regionY, handle: "ne" },
      { x: regionX, y: regionY + regionHeight, handle: "sw" },
      { x: regionX + regionWidth, y: regionY + regionHeight, handle: "se" },
      { x: regionX + regionWidth / 2, y: regionY, handle: "n" },
      { x: regionX + regionWidth / 2, y: regionY + regionHeight, handle: "s" },
      { x: regionX, y: regionY + regionHeight / 2, handle: "w" },
      { x: regionX + regionWidth, y: regionY + regionHeight / 2, handle: "e" },
    ]

    for (const h of handles) {
      if (Math.abs(x - h.x) <= handleSize && Math.abs(y - h.y) <= handleSize) {
        return h.handle
      }
    }
    return null
  }

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    const { x, y } = screenToCanvas(e.clientX, e.clientY)

    if (editMode.isActive) {
      const selectedRegion = regions.find((r) => r.id === editMode.selectedRegion)
      if (selectedRegion) {
        const handle = getResizeHandle(x, y, selectedRegion)
        if (handle) {
          setEditMode((prev) => ({ ...prev, resizeHandle: handle, dragStart: { x, y } }))
          return
        }
      }

      const region = getRegionAtPoint(x, y)
      if (region) {
        const regionIndex = regions.findIndex((r) => r.id === region.id)
        setFocusedRegionIndex(regionIndex)
        setEditMode((prev) => ({ ...prev, selectedRegion: region.id, dragStart: { x, y } }))
      } else {
        setEditMode((prev) => ({ ...prev, selectedRegion: null }))
      }
    } else {
      // Pan mode
      setCanvasState((prev) => ({ ...prev, isDragging: true, dragStart: { x: e.clientX, y: e.clientY } }))
    }
  }

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (editMode.isActive && editMode.dragStart) {
      const { x, y } = screenToCanvas(e.clientX, e.clientY)
      const { row: currentRow, col: currentCol } = canvasToGrid(x, y)
      const { row: startRow, col: startCol } = canvasToGrid(editMode.dragStart.x, editMode.dragStart.y)

      const deltaRows = currentRow - startRow
      const deltaCols = currentCol - startCol

      if (editMode.selectedRegion && (deltaCols !== 0 || deltaRows !== 0)) {
        const updatedRegions = regions.map((region) => {
          if (region.id !== editMode.selectedRegion) return region

          const newBounds = { ...region.bounds }

          if (editMode.resizeHandle) {
            // Resize region
            switch (editMode.resizeHandle) {
              case "nw":
                newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
                newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
                break
              case "ne":
                newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
                newBounds.maxCol = Math.min(gridSize.width - 1, region.bounds.maxCol + deltaCols)
                break
              case "sw":
                newBounds.maxRow = Math.min(gridSize.height - 1, region.bounds.maxRow + deltaRows)
                newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
                break
              case "se":
                newBounds.maxRow = Math.min(gridSize.height - 1, region.bounds.maxRow + deltaRows)
                newBounds.maxCol = Math.min(gridSize.width - 1, region.bounds.maxCol + deltaCols)
                break
              case "n":
                newBounds.minRow = Math.max(0, region.bounds.minRow + deltaRows)
                break
              case "s":
                newBounds.maxRow = Math.min(gridSize.height - 1, region.bounds.maxRow + deltaRows)
                break
              case "w":
                newBounds.minCol = Math.max(0, region.bounds.minCol + deltaCols)
                break
              case "e":
                newBounds.maxCol = Math.min(gridSize.width - 1, region.bounds.maxCol + deltaCols)
                break
            }
          } else {
            // Move region
            const width = region.bounds.maxCol - region.bounds.minCol
            const height = region.bounds.maxRow - region.bounds.minRow

            newBounds.minCol = Math.max(0, Math.min(gridSize.width - 1 - width, region.bounds.minCol + deltaCols))
            newBounds.maxCol = newBounds.minCol + width
            newBounds.minRow = Math.max(0, Math.min(gridSize.height - 1 - height, region.bounds.minRow + deltaRows))
            newBounds.maxRow = newBounds.minRow + height
          }

          // Ensure bounds are valid
          if (newBounds.minRow <= newBounds.maxRow && newBounds.minCol <= newBounds.maxCol) {
            return { ...region, bounds: newBounds }
          }
          return region
        })

        onRegionsChange(updatedRegions)
        setEditMode((prev) => ({ ...prev, dragStart: { x, y } }))
      }
    } else if (canvasState.isDragging && canvasState.dragStart) {
      // Pan canvas
      const deltaX = e.clientX - canvasState.dragStart.x
      const deltaY = e.clientY - canvasState.dragStart.y

      setCanvasState((prev) => ({
        ...prev,
        panX: prev.panX + deltaX,
        panY: prev.panY + deltaY,
        dragStart: { x: e.clientX, y: e.clientY },
      }))
    }
  }

  const handleCanvasMouseUp = () => {
    setEditMode((prev) => ({ ...prev, dragStart: null, resizeHandle: null }))
    setCanvasState((prev) => ({ ...prev, isDragging: false, dragStart: null }))
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top

    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1
    const newZoom = Math.max(0.1, Math.min(5, canvasState.zoom * zoomFactor))

    // Zoom towards mouse position
    const zoomRatio = newZoom / canvasState.zoom
    const newPanX = mouseX - (mouseX - canvasState.panX) * zoomRatio
    const newPanY = mouseY - (mouseY - canvasState.panY) * zoomRatio

    setCanvasState((prev) => ({
      ...prev,
      zoom: newZoom,
      panX: newPanX,
      panY: newPanY,
    }))
  }

  const resetView = () => {
    setCanvasState({ zoom: 1, panX: 0, panY: 0, isDragging: false, dragStart: null })
  }

  const zoomIn = () => {
    setCanvasState((prev) => ({ ...prev, zoom: Math.min(5, prev.zoom * 1.2) }))
  }

  const zoomOut = () => {
    setCanvasState((prev) => ({ ...prev, zoom: Math.max(0.1, prev.zoom / 1.2) }))
  }

  const importAutoDetectedRegions = () => {
    const newRegions: PatternRegion[] = detectedGroups.map((group, index) => ({
      id: `auto-${group.id}`,
      name: `Auto Region ${group.id}`,
      bounds: group.customBounds || group.bounds,
      isSelected: true,
      color: REGION_COLORS[index % REGION_COLORS.length],
      conversion: {
        fromAutoDetected: true,
        originalGroupId: group.id,
      },
    }))

    onRegionsChange([...regions, ...newRegions])
  }

  const addNewRegion = () => {
    if (!newRegionName.trim()) return

    const newRegion: PatternRegion = {
      id: Date.now().toString(),
      name: newRegionName.trim(),
      bounds: {
        minRow: Math.floor(gridSize.height * 0.2),
        maxRow: Math.floor(gridSize.height * 0.8),
        minCol: Math.floor(gridSize.width * 0.2),
        maxCol: Math.floor(gridSize.width * 0.8),
      },
      isSelected: true,
      color: REGION_COLORS[regions.length % REGION_COLORS.length],
    }

    onRegionsChange([...regions, newRegion])
    setNewRegionName("")
    setFocusedRegionIndex(regions.length)
  }

  const deleteRegion = (regionId: string) => {
    const regionIndex = regions.findIndex((r) => r.id === regionId)
    onRegionsChange(regions.filter((r) => r.id !== regionId))

    if (editMode.selectedRegion === regionId) {
      setEditMode((prev) => ({ ...prev, selectedRegion: null }))
    }

    if (regionIndex === focusedRegionIndex && regions.length > 1) {
      setFocusedRegionIndex(Math.max(0, regionIndex - 1))
    }
  }

  const toggleRegionVisibility = (regionId: string) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, isSelected: !r.isSelected } : r)))
  }

  const updateRegionBounds = (regionId: string, bounds: PatternRegion["bounds"]) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, bounds } : r)))
  }

  const updateRegionHeightConstraints = (regionId: string, minHeight?: number, maxHeight?: number) => {
    onRegionsChange(regions.map((r) => (r.id === regionId ? { ...r, minHeight, maxHeight } : r)))
  }

  const navigateRegion = (direction: "up" | "down") => {
    if (regions.length === 0) return

    const newIndex =
      direction === "up" ? Math.max(0, focusedRegionIndex - 1) : Math.min(regions.length - 1, focusedRegionIndex + 1)

    setFocusedRegionIndex(newIndex)
    if (editMode.isActive) {
      setEditMode((prev) => ({ ...prev, selectedRegion: regions[newIndex]?.id || null }))
    }
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* Canvas */}
      <div className="lg:col-span-2">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex justify-between items-center">
              <span>Pattern Regions Editor (WebGL2)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={zoomOut}>
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={zoomIn}>
                  <ZoomIn className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={resetView}>
                  <RotateCcw className="w-4 h-4" />
                </Button>
                <Button
                  variant={editMode.isActive ? "default" : "outline"}
                  size="sm"
                  onClick={() => setEditMode((prev) => ({ ...prev, isActive: !prev.isActive }))}
                >
                  <Edit3 className="w-4 h-4 mr-2" />
                  {editMode.isActive ? "Exit Edit" : "Edit Regions"}
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div ref={containerRef} className="relative overflow-hidden border border-border rounded">
              <canvas
                ref={canvasRef}
                className={`max-w-full h-auto ${editMode.isActive ? "cursor-crosshair" : "cursor-grab"}`}
                style={{ maxHeight: "600px", touchAction: "none" }}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onWheel={handleWheel}
              />
            </div>
            <div className="flex justify-between items-center mt-2 text-xs text-muted-foreground">
              <div>
                Zoom: {Math.round(canvasState.zoom * 100)}% | Pan: ({Math.round(canvasState.panX)},{" "}
                {Math.round(canvasState.panY)})
              </div>
              <div>
                {editMode.isActive
                  ? "Edit Mode: Drag regions, use handles to resize"
                  : "Pan Mode: Drag to pan, scroll to zoom"}
              </div>
            </div>
            {editMode.isActive && regions.length > 0 && (
              <div className="mt-2 text-xs text-muted-foreground">
                Navigation: PageUp/PageDown to switch regions | Escape to deselect | Focused:{" "}
                {regions[focusedRegionIndex]?.name}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="space-y-4">
        {detectedGroups.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Import className="w-5 h-5" />
                Auto-Detected Regions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{detectedGroups.length} regions detected automatically</p>
                <Button onClick={importAutoDetectedRegions} className="w-full">
                  Import Auto-Detected Regions
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add Region
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <Label>Region Name</Label>
                <Input
                  value={newRegionName}
                  onChange={(e) => setNewRegionName(e.target.value)}
                  placeholder="Enter region name"
                  onKeyDown={(e) => e.key === "Enter" && addNewRegion()}
                />
              </div>
              <Button onClick={addNewRegion} disabled={!newRegionName.trim()} className="w-full">
                Add Region
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex justify-between items-center">
              <span>Regions ({regions.length})</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => navigateRegion("up")}>
                  <ChevronUp className="w-4 h-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => navigateRegion("down")}>
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {regions.map((region, index) => (
                <div
                  key={region.id}
                  className={`border rounded p-3 space-y-3 transition-colors ${
                    index === focusedRegionIndex ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded border" style={{ backgroundColor: region.color }} />
                      <span className="font-medium">{region.name}</span>
                      <Badge variant="secondary">
                        {region.bounds.maxCol - region.bounds.minCol + 1}×
                        {region.bounds.maxRow - region.bounds.minRow + 1}
                      </Badge>
                      {region.conversion?.fromAutoDetected && (
                        <Badge variant="outline" className="text-xs">
                          AUTO
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggleRegionVisibility(region.id)}>
                        {region.isSelected ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteRegion(region.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Bounds Controls */}
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <Label className="text-xs">Min Row</Label>
                      <Input
                        type="number"
                        value={region.bounds.minRow}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            minRow: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Row</Label>
                      <Input
                        type="number"
                        value={region.bounds.maxRow}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            maxRow: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Min Col</Label>
                      <Input
                        type="number"
                        value={region.bounds.minCol}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            minCol: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Col</Label>
                      <Input
                        type="number"
                        value={region.bounds.maxCol}
                        onChange={(e) =>
                          updateRegionBounds(region.id, {
                            ...region.bounds,
                            maxCol: Number.parseInt(e.target.value) || 0,
                          })
                        }
                        className="h-7"
                      />
                    </div>
                  </div>

                  {/* Height Constraints */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Min Height</Label>
                      <Input
                        type="number"
                        value={region.minHeight || ""}
                        onChange={(e) =>
                          updateRegionHeightConstraints(
                            region.id,
                            e.target.value ? Number.parseInt(e.target.value) : undefined,
                            region.maxHeight,
                          )
                        }
                        placeholder="Auto"
                        className="h-7"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Max Height</Label>
                      <Input
                        type="number"
                        value={region.maxHeight || ""}
                        onChange={(e) =>
                          updateRegionHeightConstraints(
                            region.id,
                            region.minHeight,
                            e.target.value ? Number.parseInt(e.target.value) : undefined,
                          )
                        }
                        placeholder="Auto"
                        className="h-7"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}