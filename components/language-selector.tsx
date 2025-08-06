"use client"

import { useRouter, usePathname } from 'next/navigation'
import { useLocale } from 'next-intl'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Globe } from "lucide-react"

const locales = [
  { code: 'uk', name: 'Українська', flag: '🇺🇦' },
  { code: 'en', name: 'English', flag: '🇬🇧' }
]

export function LanguageSelector() {
  const router = useRouter()
  const pathname = usePathname()
  const locale = useLocale()

  const handleLanguageChange = (newLocale: string) => {
    try {
      // More robust path handling
      let pathWithoutLocale = pathname
      
      // Check if current path starts with a locale
      const localePattern = /^\/?(uk|en)($|\/)/
      const match = pathname.match(localePattern)
      
      if (match) {
        // Remove the locale part
        pathWithoutLocale = pathname.replace(`/${match[1]}`, '') || '/'
      } else if (pathname === '/') {
        pathWithoutLocale = '/'
      }
      
      // Ensure path starts with /
      if (!pathWithoutLocale.startsWith('/')) {
        pathWithoutLocale = '/' + pathWithoutLocale
      }
      
      // Navigate to new locale path
      const newPath = `/${newLocale}${pathWithoutLocale === '/' ? '' : pathWithoutLocale}`
      console.log('Navigating from', pathname, 'to', newPath)
      
      // Use router.replace instead of push to avoid history issues
      router.replace(newPath)
      
      // Force a page refresh as fallback if routing doesn't work
      setTimeout(() => {
        if (window.location.pathname !== newPath) {
          console.log('Router navigation failed, forcing page refresh')
          window.location.href = newPath
        }
      }, 100)
      
    } catch (error) {
      console.error('Language switch error:', error)
      // Fallback: direct navigation
      window.location.href = `/${newLocale}`
    }
  }

  const currentLocale = locales.find(l => l.code === locale)

  return (
    <Select value={locale} onValueChange={handleLanguageChange}>
      <SelectTrigger className="w-[140px]">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" />
          <SelectValue>
            <span className="flex items-center gap-2">
              <span>{currentLocale?.flag}</span>
              <span className="hidden sm:inline">{currentLocale?.name}</span>
            </span>
          </SelectValue>
        </div>
      </SelectTrigger>
      <SelectContent>
        {locales.map((l) => (
          <SelectItem key={l.code} value={l.code}>
            <span className="flex items-center gap-2">
              <span>{l.flag}</span>
              <span>{l.name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}