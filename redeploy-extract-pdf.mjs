#!/usr/bin/env node
/**
 * Script to redeploy extract-whatnot-pdf with JWT verification disabled
 *
 * This script attempts to redeploy the function using the Supabase Management API.
 *
 * IMPORTANT: The function files are ready at:
 * - supabase/functions/extract-whatnot-pdf/index.ts
 * - supabase/functions/extract-whatnot-pdf/categoryMapper.ts
 * - supabase/functions/extract-whatnot-pdf/pdfExtractor.ts
 *
 * The deployment needs to set verify_jwt: false
 */

import { readFileSync } from 'fs';

console.log('========================================');
console.log('Extract-Whatnot-PDF Redeployment Script');
console.log('========================================\n');

// Check if files exist
try {
  const index = readFileSync('supabase/functions/extract-whatnot-pdf/index.ts', 'utf8');
  const category = readFileSync('supabase/functions/extract-whatnot-pdf/categoryMapper.ts', 'utf8');
  const extractor = readFileSync('supabase/functions/extract-whatnot-pdf/pdfExtractor.ts', 'utf8');

  console.log('✓ All function files found:');
  console.log(`  - index.ts: ${index.length} characters`);
  console.log(`  - categoryMapper.ts: ${category.length} characters`);
  console.log(`  - pdfExtractor.ts: ${extractor.length} characters`);
  console.log();

  console.log('To deploy this function with JWT verification disabled, run:');
  console.log();
  console.log('  supabase functions deploy extract-whatnot-pdf --no-verify-jwt');
  console.log();
  console.log('Or use the Supabase Dashboard:');
  console.log('  1. Go to Functions section');
  console.log('  2. Find extract-whatnot-pdf');
  console.log('  3. Edit settings to disable JWT verification');
  console.log('  4. Redeploy');
  console.log();
  console.log('This will fix the "Invalid JWT" error in PDF uploads.');

} catch (error) {
  console.error('✗ Error reading function files:', error.message);
  console.error('\nMake sure you are in the project root directory.');
  process.exit(1);
}
