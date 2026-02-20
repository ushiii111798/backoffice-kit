#!/usr/bin/env node

const fs = require('fs')
const path = require('path')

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

// Get value from nested path
function getValue(obj, path) {
  return path.split('.').reduce((curr, key) => curr?.[key], obj)
}

// Set value in nested path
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

// Remove key from nested path
function removeKey(obj, path) {
  const keys = path.split('.')
  let current = obj

  for (let i = 0; i < keys.length - 1; i++) {
    if (!current[keys[i]]) return
    current = current[keys[i]]
  }

  delete current[keys[keys.length - 1]]

  // Clean up empty parent objects
  let parent = obj
  for (let i = 0; i < keys.length - 1; i++) {
    const nextParent = parent[keys[i]]
    if (Object.keys(nextParent).length === 0) {
      delete parent[keys[i]]
      break
    }
    parent = nextParent
  }
}

// Sort object keys alphabetically
function sortObject(obj) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return obj
  }

  const sorted = {}
  Object.keys(obj)
    .sort()
    .forEach((key) => {
      sorted[key] = sortObject(obj[key])
    })

  return sorted
}

// Main sync function
async function syncTranslations(options = {}) {
  const { removeExtra = false, addMissing = true, sort = true } = options
  const langDir = path.join(__dirname, '..', 'lang')

  print('🔄 Translation Synchronizer', 'cyan')
  print('==========================\n', 'cyan')

  // Load en.json as reference
  const enPath = path.join(langDir, 'en.json')
  const enContent = JSON.parse(fs.readFileSync(enPath, 'utf8'))
  const enKeys = getKeys(enContent).sort()

  print(`📖 Reference: en.json (${enKeys.length} keys)\n`, 'blue')

  // Get all language files
  const langFiles = fs
    .readdirSync(langDir)
    .filter((file) => file.endsWith('.json') && file !== 'en.json')

  let totalChanges = 0

  for (const file of langFiles) {
    const filePath = path.join(langDir, file)
    let content = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const originalKeys = getKeys(content)

    let changes = 0

    print(`📝 Processing ${file}...`, 'yellow')

    // Remove extra keys
    if (removeExtra) {
      const extraKeys = originalKeys.filter((key) => !enKeys.includes(key))
      if (extraKeys.length > 0) {
        print(`  🗑️  Removing ${extraKeys.length} extra keys`, 'red')
        extraKeys.forEach((key) => {
          removeKey(content, key)
          changes++
        })
      }
    }

    // Add missing keys
    if (addMissing) {
      const currentKeys = getKeys(content)
      const missingKeys = enKeys.filter((key) => !currentKeys.includes(key))
      if (missingKeys.length > 0) {
        print(`  ➕ Adding ${missingKeys.length} missing keys`, 'green')
        missingKeys.forEach((key) => {
          const enValue = getValue(enContent, key)
          setValue(content, key, `[TODO] ${enValue}`)
          changes++
        })
      }
    }

    // Sort keys
    if (sort) {
      content = sortObject(content)
      print(`  🔤 Sorted keys alphabetically`, 'blue')
    }

    if (changes > 0 || sort) {
      fs.writeFileSync(filePath, JSON.stringify(content, null, 2) + '\n')
      print(`  ✅ Saved with ${changes} changes\n`, 'green')
      totalChanges += changes
    } else {
      print(`  ✅ No changes needed\n`, 'green')
    }
  }

  print('📊 Summary', 'cyan')
  print('==========', 'cyan')
  print(`✨ Total changes: ${totalChanges}`, 'green')

  if (totalChanges > 0 && addMissing) {
    print('\n⚠️  Note: Added translations are prefixed with [TODO]', 'yellow')
    print('   Please update them with proper translations.', 'gray')
  }
}

// Parse command line arguments
const args = process.argv.slice(2)
const options = {
  removeExtra: args.includes('--remove-extra') || args.includes('-r'),
  addMissing: !args.includes('--no-add') && !args.includes('-n'),
  sort: !args.includes('--no-sort') && !args.includes('-s'),
}

if (args.includes('--help') || args.includes('-h')) {
  print('Translation Synchronizer', 'cyan')
  print('=======================\n', 'cyan')
  print('Usage: node sync-translations.js [options]\n')
  print('Options:')
  print('  --remove-extra, -r  Remove keys that exist in translation files but not in en.json')
  print('  --no-add, -n        Do not add missing keys')
  print('  --no-sort, -s       Do not sort keys alphabetically')
  print('  --help, -h          Show this help message\n')
  print('Examples:')
  print('  node sync-translations.js                  # Add missing keys and sort')
  print('  node sync-translations.js --remove-extra   # Add missing, remove extra, and sort')
  print('  node sync-translations.js -r -n           # Only remove extra keys')
  process.exit(0)
}

// Run sync
syncTranslations(options).catch((err) => {
  print(`Error: ${err.message}`, 'red')
  process.exit(1)
})
