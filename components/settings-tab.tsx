"use client"

import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Settings, Save, RotateCcw, Key, Brain } from "lucide-react"

const DEFAULT_AI_PROMPT = `You are an expert in Ukrainian folk art and traditional embroidery (vyshyvanka). Analyze this embroidery pattern and suggest meaningful Ukrainian names.

IMPORTANT: Respond ONLY with valid JSON, no additional text.

Context:
- Traditional Ukrainian embroidery pattern from historical sources
- Current name: "{currentName}"
- Dimensions: {dimensions}

Consider:
- Traditional pattern names (Берегиня, Дерево життя, Ружа, Зірка, Хрест, Калина, Соняшник, Віночок)
- Regional styles (Hutsul, Podillya, Poltava, Bukovyna, Volyn, Polissya)
- Visual motifs (geometric, floral, crosses, diamonds, stars, birds, trees)
- Symbolic meanings in Ukrainian culture
- DO NOT use generic terms like "Візерунок" or "Узор" as primary suggestions

Provide specific, culturally meaningful names based on the visual elements you see.

Respond with EXACTLY this JSON format:
{
  "primary": "Подільська зірка",
  "alternatives": [
    "Гуцульська ружа",
    "Карпатський хрест",
    "Берегиня-охоронниця",
    "Дерево роду"
  ]
}`

interface SettingsData {
  openaiApiKey?: string
  aiPromptTemplate?: string
  autoApplyAiNames?: boolean
  defaultExportFormat?: 'csv' | 'json'
  patternSheetCellWidth?: number
  enableAiNaming?: boolean
  patternConfidenceThreshold?: number
}

export function SettingsTab() {
  const t = useTranslations('settings')
  const [settings, setSettings] = useState<SettingsData>({
    aiPromptTemplate: DEFAULT_AI_PROMPT,
    autoApplyAiNames: true,
    defaultExportFormat: 'csv',
    patternSheetCellWidth: 110,
    enableAiNaming: true,
    patternConfidenceThreshold: 80
  })
  const [hasChanges, setHasChanges] = useState(false)

  // Load settings from localStorage
  useEffect(() => {
    const savedSettings = localStorage.getItem('vyshyvankaSettings')
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings)
        setSettings({
          ...settings,
          ...parsed
        })
      } catch (error) {
        console.error('Failed to load settings:', error)
      }
    }
  }, [])

  const updateSetting = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }))
    setHasChanges(true)
  }

  const saveSettings = () => {
    localStorage.setItem('vyshyvankaSettings', JSON.stringify(settings))
    setHasChanges(false)
    
    // If API key changed, update environment
    if (settings.openaiApiKey) {
      // Note: In a real app, this should be handled server-side
      console.log('API key updated (handle server-side in production)')
    }
  }

  const resetToDefaults = () => {
    setSettings({
      aiPromptTemplate: DEFAULT_AI_PROMPT,
      autoApplyAiNames: true,
      defaultExportFormat: 'csv',
      patternSheetCellWidth: 110,
      enableAiNaming: true,
      patternConfidenceThreshold: 80,
      openaiApiKey: settings.openaiApiKey // Keep API key
    })
    setHasChanges(true)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            {t('title')}
          </CardTitle>
          <CardDescription>
            {t('description')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* AI Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Brain className="w-4 h-4" />
              {t('ai.title')}
            </h3>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="enable-ai">{t('ai.enableLabel')}</Label>
                <Switch
                  id="enable-ai"
                  checked={settings.enableAiNaming}
                  onCheckedChange={(checked) => updateSetting('enableAiNaming', checked)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="auto-apply">{t('ai.autoApplyLabel')}</Label>
                <Switch
                  id="auto-apply"
                  checked={settings.autoApplyAiNames}
                  onCheckedChange={(checked) => updateSetting('autoApplyAiNames', checked)}
                  disabled={!settings.enableAiNaming}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                {t('ai.autoApplyDescription')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="api-key" className="flex items-center gap-2">
                <Key className="w-4 h-4" />
                {t('ai.apiKeyLabel')}
              </Label>
              <Input
                id="api-key"
                type="password"
                placeholder="sk-..."
                value={settings.openaiApiKey || ''}
                onChange={(e) => updateSetting('openaiApiKey', e.target.value)}
                disabled={!settings.enableAiNaming}
              />
              <p className="text-sm text-muted-foreground">
                {t('ai.apiKeyDescription')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="prompt-template">{t('ai.promptTemplateLabel')}</Label>
              <Textarea
                id="prompt-template"
                value={settings.aiPromptTemplate}
                onChange={(e) => updateSetting('aiPromptTemplate', e.target.value)}
                className="min-h-[300px] font-mono text-sm"
                disabled={!settings.enableAiNaming}
              />
              <p className="text-sm text-muted-foreground">
                {t('ai.promptTemplateDescription', { 
                  currentName: '{currentName}', 
                  dimensions: '{dimensions}' 
                })}
              </p>
            </div>
          </div>

          <Separator />

          {/* Export Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">{t('export.title')}</h3>
            
            <div className="space-y-2">
              <Label htmlFor="export-format">{t('export.formatLabel')}</Label>
              <select
                id="export-format"
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={settings.defaultExportFormat}
                onChange={(e) => updateSetting('defaultExportFormat', e.target.value as 'csv' | 'json')}
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cell-width">{t('export.cellWidthLabel')}</Label>
              <Input
                id="cell-width"
                type="number"
                min="50"
                max="200"
                value={settings.patternSheetCellWidth}
                onChange={(e) => updateSetting('patternSheetCellWidth', parseInt(e.target.value) || 110)}
              />
              <p className="text-sm text-muted-foreground">
                {t('export.cellWidthDescription')}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confidence-threshold">{t('export.confidenceThresholdLabel')}</Label>
              <Input
                id="confidence-threshold"
                type="number"
                min="50"
                max="100"
                value={settings.patternConfidenceThreshold}
                onChange={(e) => updateSetting('patternConfidenceThreshold', parseInt(e.target.value) || 80)}
              />
              <p className="text-sm text-muted-foreground">
                {t('export.confidenceThresholdDescription')}
              </p>
            </div>
          </div>

          <Separator />

          {/* Action Buttons */}
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={resetToDefaults}
              disabled={!hasChanges}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {t('actions.resetToDefaults')}
            </Button>
            <Button
              onClick={saveSettings}
              disabled={!hasChanges}
            >
              <Save className="w-4 h-4 mr-2" />
              {t('actions.saveSettings')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Export function to get current settings
export function getSettings(): SettingsData {
  const savedSettings = localStorage.getItem('vyshyvankaSettings')
  if (savedSettings) {
    try {
      return JSON.parse(savedSettings)
    } catch (error) {
      console.error('Failed to parse settings:', error)
    }
  }
  return {
    aiPromptTemplate: DEFAULT_AI_PROMPT,
    autoApplyAiNames: true,
    defaultExportFormat: 'csv',
    patternSheetCellWidth: 110,
    enableAiNaming: true,
    patternConfidenceThreshold: 80
  }
}