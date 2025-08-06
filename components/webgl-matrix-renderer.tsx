"use client"

import { useRef, useEffect, useCallback, useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { AlertTriangle } from "lucide-react"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface WebGLMatrixRendererProps {
  matrix: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
  className?: string
  onTransformChange?: (transform: { zoom: number; panX: number; panY: number }) => void
}

// Vertex shader for rendering grid cells
const VERTEX_SHADER = `
  attribute vec2 a_position;
  attribute vec3 a_color;
  uniform vec2 u_resolution;
  uniform vec2 u_translation;
  uniform float u_scale;
  varying vec3 v_color;
  
  void main() {
    vec2 position = (a_position * u_scale + u_translation) / u_resolution * 2.0 - 1.0;
    gl_Position = vec4(position * vec2(1, -1), 0, 1);
    v_color = a_color;
  }
`

// Fragment shader for coloring cells
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec3 v_color;
  
  void main() {
    gl_FragColor = vec4(v_color, 1.0);
  }
`

export function WebGLMatrixRenderer({
  matrix,
  selectedPalette,
  showGridLines,
  className,
  onTransformChange
}: WebGLMatrixRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<WebGL2RenderingContext | null>(null)
  const programRef = useRef<WebGLProgram | null>(null)
  const buffersRef = useRef<{
    position: WebGLBuffer | null
    color: WebGLBuffer | null
    vertexCount: number
  }>({ position: null, color: null, vertexCount: 0 })
  
  const [isSupported, setIsSupported] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const [cellSize] = useState(4)

  // Notify parent of transform changes
  useEffect(() => {
    if (onTransformChange) {
      onTransformChange({ zoom, panX, panY })
    }
  }, [zoom, panX, panY, onTransformChange])

  // Convert hex to RGB
  const hexToRgb = useCallback((hex: string): [number, number, number] => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result
      ? [
          parseInt(result[1], 16) / 255,
          parseInt(result[2], 16) / 255,
          parseInt(result[3], 16) / 255
        ]
      : [1, 1, 1]
  }, [])

  // Create color map
  const colorMap = useMemo(() => {
    const map = new Map<string, [number, number, number]>()
    selectedPalette.colors.forEach(color => {
      map.set(color.symbol, hexToRgb(color.hex))
    })
    return map
  }, [selectedPalette, hexToRgb])

  // Initialize WebGL
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      desynchronized: true,
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    })

    if (!gl) {
      setIsSupported(false)
      return
    }

    glRef.current = gl

    // Create shaders
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    
    if (!vertexShader || !fragmentShader) {
      setIsSupported(false)
      return
    }

    // Create program
    const program = createProgram(gl, vertexShader, fragmentShader)
    if (!program) {
      setIsSupported(false)
      return
    }

    programRef.current = program

    // Set clear color
    gl.clearColor(1, 1, 1, 1)

    return () => {
      if (vertexShader) gl.deleteShader(vertexShader)
      if (fragmentShader) gl.deleteShader(fragmentShader)
      if (program) gl.deleteProgram(program)
    }
  }, [])

  // Create shader helper
  const createShader = (gl: WebGL2RenderingContext, type: number, source: string) => {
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

  // Create program helper
  const createProgram = (gl: WebGL2RenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader) => {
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

  // Update geometry buffers
  const updateBuffers = useCallback(() => {
    const gl = glRef.current
    const canvas = canvasRef.current
    if (!gl || !canvas || !matrix.length) return

    const positions: number[] = []
    const colors: number[] = []
    
    // Calculate square cell dimensions based on canvas size
    const matrixWidth = matrix[0]?.length || 0
    const matrixHeight = matrix.length
    
    // Use square cells - base the cell size on the smaller dimension to ensure square aspect ratio
    const availableWidth = canvas.clientWidth
    const availableHeight = canvas.clientHeight
    const cellSizeW = availableWidth / matrixWidth
    const cellSizeH = availableHeight / matrixHeight
    const cellSize = Math.min(cellSizeW, cellSizeH)
    
    const cellWidth = cellSize
    const cellHeight = cellSize
    
    matrix.forEach((row, rowIndex) => {
      row.forEach((symbol, colIndex) => {
        const color = colorMap.get(symbol) || [1, 1, 1]
        const x = colIndex * cellWidth
        const y = rowIndex * cellHeight
        
        // Create two triangles for each cell (quad)
        // Triangle 1
        positions.push(x, y)
        positions.push(x + cellWidth, y)
        positions.push(x, y + cellHeight)
        
        // Triangle 2
        positions.push(x + cellWidth, y)
        positions.push(x + cellWidth, y + cellHeight)
        positions.push(x, y + cellHeight)
        
        // Colors for each vertex
        for (let i = 0; i < 6; i++) {
          colors.push(...color)
        }
      })
    })

    // Create or update position buffer
    if (!buffersRef.current.position) {
      buffersRef.current.position = gl.createBuffer()
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffersRef.current.position)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW)

    // Create or update color buffer
    if (!buffersRef.current.color) {
      buffersRef.current.color = gl.createBuffer()
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffersRef.current.color)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW)

    buffersRef.current.vertexCount = positions.length / 2
  }, [matrix, colorMap])

  // Render function
  const render = useCallback(() => {
    const gl = glRef.current
    const program = programRef.current
    const canvas = canvasRef.current
    if (!gl || !program || !canvas) return

    // Resize canvas if needed
    const displayWidth = canvas.clientWidth
    const displayHeight = canvas.clientHeight
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth
      canvas.height = displayHeight
      gl.viewport(0, 0, displayWidth, displayHeight)
    }

    // Clear canvas
    gl.clear(gl.COLOR_BUFFER_BIT)

    // Use program
    gl.useProgram(program)

    // Set uniforms
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution')
    const translationLocation = gl.getUniformLocation(program, 'u_translation')
    const scaleLocation = gl.getUniformLocation(program, 'u_scale')
    
    gl.uniform2f(resolutionLocation, canvas.width, canvas.height)
    gl.uniform2f(translationLocation, panX, panY)
    gl.uniform1f(scaleLocation, zoom)

    // Set attributes
    const positionLocation = gl.getAttribLocation(program, 'a_position')
    const colorLocation = gl.getAttribLocation(program, 'a_color')

    // Bind position buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, buffersRef.current.position)
    gl.enableVertexAttribArray(positionLocation)
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)

    // Bind color buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, buffersRef.current.color)
    gl.enableVertexAttribArray(colorLocation)
    gl.vertexAttribPointer(colorLocation, 3, gl.FLOAT, false, 0, 0)

    // Draw
    gl.drawArrays(gl.TRIANGLES, 0, buffersRef.current.vertexCount)
  }, [panX, panY, zoom])

  // Update buffers when matrix changes or canvas resizes
  useEffect(() => {
    updateBuffers()
  }, [updateBuffers])
  
  // Also update when canvas size changes
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const resizeObserver = new ResizeObserver(() => {
      updateBuffers()
    })
    
    resizeObserver.observe(canvas)
    return () => resizeObserver.disconnect()
  }, [updateBuffers])

  // Render loop
  useEffect(() => {
    let animationId: number

    const animate = () => {
      render()
      animationId = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(animationId)
    }
  }, [render])

  // Mouse handlers
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX - panX, y: e.clientY - panY })
  }, [panX, panY])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    setPanX(e.clientX - dragStart.x)
    setPanY(e.clientY - dragStart.y)
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Add wheel event listener with passive: false
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      setZoom(prev => Math.max(0.1, Math.min(10, prev * delta)))
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [])

  if (!isSupported) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          WebGL is not supported in your browser. Please use a modern browser or enable WebGL.
        </AlertDescription>
      </Alert>
    )
  }

  // Calculate container size to maintain aspect ratio
  const matrixWidth = matrix[0]?.length || 1
  const matrixHeight = matrix.length || 1

  return (
    <div className={`relative w-full ${className || ''}`}>
      <div 
        className="relative border border-border rounded bg-muted/20 overflow-hidden"
        style={{
          width: '100%',
          aspectRatio: `${matrixWidth} / ${matrixHeight}`,
          maxHeight: '600px'
        }}
      >
        <canvas
          ref={canvasRef}
          className={`w-full h-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          style={{ touchAction: 'none' }}
        />
      </div>
      
      {/* Controls overlay */}
      <div className="absolute top-2 right-2 bg-background/90 backdrop-blur-sm rounded-lg px-3 py-2 text-xs text-muted-foreground border border-border/50">
        <div className="flex items-center gap-2">
          <span>Zoom: {Math.round(zoom * 100)}%</span>
          <span>•</span>
          <span>{matrixWidth}×{matrixHeight}</span>
          <span>•</span>
          <span>WebGL</span>
        </div>
      </div>
    </div>
  )
}