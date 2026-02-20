#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const { exec } = require('child_process')
const util = require('util')
const execPromise = util.promisify(exec)

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
}

// Helper function to print colored text
function print(text, color = 'reset') {
  console.log(`${colors[color]}${text}${colors.reset}`)
}

// Get all keys from an object recursively
function getKeys(obj, prefix = '') {
  let keys = []

  for (const key in obj) {
    const fullKey = prefix ? `${prefix}.${key}` : key

    if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
      keys = keys.concat(getKeys(obj[key], fullKey))
    } else {
      keys.push(fullKey)
    }
  }

  return keys
}

// Main function to check translations
async function checkTranslations(options = {}) {
  const { skipReport = false } = options
  const langDir = path.join(__dirname, '..', 'lang')

  // Check if lang directory exists
  if (!fs.existsSync(langDir)) {
    print('Error: lang directory not found!', 'red')
    process.exit(1)
  }

  // Get all language files
  const langFiles = fs.readdirSync(langDir).filter((file) => file.endsWith('.json'))

  if (langFiles.length === 0) {
    print('No language files found!', 'red')
    process.exit(1)
  }

  // Check if en.json exists
  if (!langFiles.includes('en.json')) {
    print('Error: en.json not found! This is the reference file.', 'red')
    process.exit(1)
  }

  print('🌍 Translation Key Checker', 'cyan')
  print('========================\n', 'cyan')

  // Load en.json as reference
  const enPath = path.join(langDir, 'en.json')
  const enContent = JSON.parse(fs.readFileSync(enPath, 'utf8'))
  const enKeys = getKeys(enContent).sort()

  print(`📖 Reference: en.json (${enKeys.length} keys)`, 'blue')
  print('', 'reset')

  let hasErrors = false
  const results = []

  // Check each language file
  for (const file of langFiles) {
    if (file === 'en.json') continue

    const filePath = path.join(langDir, file)
    const content = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const keys = getKeys(content).sort()

    const missingKeys = enKeys.filter((key) => !keys.includes(key))
    const extraKeys = keys.filter((key) => !enKeys.includes(key))

    results.push({
      file,
      totalKeys: keys.length,
      missingKeys,
      extraKeys,
    })

    // Print results for this file
    print(`📄 ${file} (${keys.length} keys)`, 'yellow')

    if (missingKeys.length === 0 && extraKeys.length === 0) {
      print('  ✅ All keys match!', 'green')
    } else {
      hasErrors = true

      if (missingKeys.length > 0) {
        print(`  ❌ Missing ${missingKeys.length} keys:`, 'red')
        missingKeys.slice(0, 10).forEach((key) => {
          print(`     - ${key}`, 'gray')
        })
        if (missingKeys.length > 10) {
          print(`     ... and ${missingKeys.length - 10} more`, 'gray')
        }
      }

      if (extraKeys.length > 0) {
        print(`  ⚠️  Extra ${extraKeys.length} keys (not in en.json):`, 'yellow')
        extraKeys.slice(0, 10).forEach((key) => {
          print(`     - ${key}`, 'gray')
        })
        if (extraKeys.length > 10) {
          print(`     ... and ${extraKeys.length - 10} more`, 'gray')
        }
      }
    }

    print('', 'reset')
  }

  // Summary
  print('📊 Summary', 'cyan')
  print('==========', 'cyan')

  if (hasErrors) {
    print('❌ Some language files have missing or extra keys!', 'red')

    if (!skipReport) {
      // Generate detailed report
      const reportPath = path.join(__dirname, '..', 'translation-report.json')
      const report = {
        timestamp: new Date().toISOString(),
        reference: {
          file: 'en.json',
          totalKeys: enKeys.length,
        },
        languages: results,
      }

      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
      print(`\n📝 Detailed report saved to: ${path.relative(process.cwd(), reportPath)}`, 'blue')

      // Offer to generate fix script
      print('\n💡 To add missing keys with English values as placeholders:', 'yellow')
      print('   npm run translations:fix', 'gray')
    }

    process.exit(1)
  } else {
    print('✅ All language files have the same keys!', 'green')
    process.exit(0)
  }
}

// Fix translations command
async function fixTranslations() {
  const reportPath = path.join(__dirname, '..', 'translation-report.json')

  if (!fs.existsSync(reportPath)) {
    print('No translation report found. Run check first:', 'yellow')
    print('npm run translations:check', 'gray')
    process.exit(1)
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  const langDir = path.join(__dirname, '..', 'lang')
  const enContent = JSON.parse(fs.readFileSync(path.join(langDir, 'en.json'), 'utf8'))

  print('🔧 Fixing missing translation keys...', 'cyan')
  print('', 'reset')

  // Helper to get value from nested path
  function getValue(obj, path) {
    return path.split('.').reduce((curr, key) => curr?.[key], obj)
  }

  // Helper to set value in nested path
  function setValue(obj, path, value) {
    const keys = path.split('.')
    let current = obj

    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) {
        current[keys[i]] = {}
      }
      current = current[keys[i]]
    }

    current[keys[keys.length - 1]] = value
  }

  let totalFixed = 0

  for (const lang of report.languages) {
    if (lang.missingKeys.length === 0) continue

    const filePath = path.join(langDir, lang.file)
    const content = JSON.parse(fs.readFileSync(filePath, 'utf8'))

    print(`📝 Fixing ${lang.file}...`, 'yellow')

    for (const key of lang.missingKeys) {
      const enValue = getValue(enContent, key)
      setValue(content, key, `[TODO] ${enValue}`)
      totalFixed++
    }

    // Sort keys to match en.json structure
    const sortedContent = JSON.stringify(content, null, 2)
    fs.writeFileSync(filePath, sortedContent + '\n')

    print(`  ✅ Added ${lang.missingKeys.length} missing keys`, 'green')
  }

  print('', 'reset')
  print(`✨ Fixed ${totalFixed} missing keys total!`, 'green')
  print('', 'reset')
  print('⚠️  Note: Missing translations are prefixed with [TODO]', 'yellow')
  print('   Please update them with proper translations.', 'gray')

  // Clean up report
  fs.unlinkSync(reportPath)
}

// Parse command line arguments
const args = process.argv.slice(2)
const command = args[0]

// Check for help
if (args.includes('--help') || args.includes('-h')) {
  print('Translation Key Checker', 'cyan')
  print('======================\n', 'cyan')
  print('Usage: node check-translations.js [command] [options]\n')
  print('Commands:')
  print('  check    Check translation files (default)')
  print('  fix      Fix missing translations from report\n')
  print('Options:')
  print('  --no-report, -n    Skip creating translation-report.json')
  print('  --help, -h         Show this help message\n')
  print('Examples:')
  print('  node check-translations.js                # Check and create report')
  print('  node check-translations.js --no-report    # Check without report')
  print('  node check-translations.js fix            # Fix from existing report')
  process.exit(0)
}

// Parse options
const options = {
  skipReport: args.includes('--no-report') || args.includes('-n'),
}

// Run the appropriate command
if (command === 'fix') {
  fixTranslations().catch((err) => {
    print(`Error: ${err.message}`, 'red')
    process.exit(1)
  })
} else {
  checkTranslations(options).catch((err) => {
    print(`Error: ${err.message}`, 'red')
    process.exit(1)
  })
}
